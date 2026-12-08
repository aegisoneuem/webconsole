import { useEffect, useRef, useState } from "react";
import { errorText, get, post } from "../../api";
import type { SoftwarePackage } from "../../types";
import { ErrorBox, useLoad } from "../../ui";

interface CatalogEntry {
  catalog_id: string;
  name: string;
  publisher?: string;
  latest_version?: string;
  license?: string;
  enabled: boolean;
}

interface ImportStatus {
  import_id: string;
  version: string;
  architecture: string;
  status: string; // queued | downloading | ready | failed
  last_error?: string;
  package_id?: string;
}

// mismatchHint explains the one failure an operator cannot fix by retrying.
// Some vendors (Google Chrome is one) publish every version at the same
// address; once they replace the file, the hash in the catalog entry is the
// old file's until the catalog source is updated. The server is right to
// store nothing.
function mismatchHint(reason?: string): string {
  if (!reason || !reason.includes("SHA-256 mismatch")) return "";
  return (
    "\n\nThe file at the vendor's address is not the one this catalog entry describes: the vendor has most likely published a newer version at the same address. " +
    "Nothing was stored. Importing again will not help until the catalog has the new version (it is checked daily); other applications are not affected."
  );
}

// CatalogImport turns a catalog application (winget-pkgs) into a package the
// server can deploy: the server downloads the vendor's installer and checks
// its hash. Applications already imported at their latest version are left
// out of the list; they are in the Package list above.
export function CatalogImport({ packages, onImported }: { packages: SoftwarePackage[]; onImported: (packageId: string) => void }) {
  const catalog = useLoad(() => get<CatalogEntry[] | null>("/internal/software/catalog"), []);
  const [pick, setPick] = useState("");
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const alive = useRef(true);
  useEffect(() => () => void (alive.current = false), []);

  const have = new Set(packages.map((p) => `${p.catalog_id ?? ""}|${p.version}`));
  const entries = (catalog.data ?? []).filter((e) => e.enabled && e.latest_version && !have.has(`${e.catalog_id}|${e.latest_version}`));
  const chosen = entries.find((e) => e.catalog_id === pick);

  async function run() {
    if (!chosen) return;
    setBusy(true);
    setError("");
    setNote(`Asking the server to download ${chosen.name} ${chosen.latest_version}…`);
    try {
      let st = await post<ImportStatus>(`/internal/software/catalog/${encodeURIComponent(chosen.catalog_id)}/import`, {});
      for (let i = 0; i < 150 && alive.current && st.status !== "ready" && st.status !== "failed"; i++) {
        setNote(`${chosen.name} ${st.version} (${st.architecture}): ${st.status}…`);
        await new Promise((r) => setTimeout(r, 2000));
        st = await get<ImportStatus>("/internal/software/catalog/imports/" + encodeURIComponent(st.import_id));
      }
      if (st.status === "ready" && st.package_id) {
        setNote(`${chosen.name} ${st.version} is ready to deploy.`);
        setPick("");
        onImported(st.package_id);
      } else if (st.status === "failed") {
        setNote("");
        setError(`Import failed: ${st.last_error ?? "no reason given"}` + mismatchHint(st.last_error));
      } else {
        setNote(`Still ${st.status}; it continues on the server. Reload the page later.`);
      }
    } catch (e) {
      setNote("");
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="catalog">
      <label>
        Add from the catalog
        <select value={pick} disabled={busy} onChange={(e) => setPick(e.target.value)}>
          <option value="">{catalog.data ? `choose an application (${entries.length})` : "loading…"}</option>
          {entries.map((e) => (
            <option key={e.catalog_id} value={e.catalog_id}>
              {e.name} {e.latest_version}
            </option>
          ))}
        </select>
      </label>
      {chosen && (
        <p className="muted-text">
          {chosen.publisher ? chosen.publisher + " · " : ""}licence: {chosen.license || "not stated"}. The server downloads the vendor's installer; check that the licence allows you to distribute it.
        </p>
      )}
      <div className="toolbar">
        <button disabled={!chosen || busy} onClick={() => void run()}>
          {busy ? "Importing…" : "Import"}
        </button>
        {note && <span className="muted-text">{note}</span>}
      </div>
      <ErrorBox text={catalog.error || error} />
    </div>
  );
}
