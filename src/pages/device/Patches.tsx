import { useState } from "react";
import { get } from "../../api";
import { useSend } from "../../send";
import type { LinuxUpdates, MissingPatches } from "../../types";
import { Badge, Empty, ErrorBox, Loading, localTime, timeAgo, useLoad } from "../../ui";

// Windows: the KBs the device is missing; one KB is installed at a time.
function WindowsPatches({ id }: { id: string }) {
  const { data, error, loading, reload } = useLoad(() => get<MissingPatches>("/internal/compliance?view=missing&device_id=" + encodeURIComponent(id)), [id], 30000);
  const send = useSend();
  const [reboot, setReboot] = useState("no_reboot");
  const missing = data?.missing ?? [];

  function install(kb: string, stage: boolean) {
    const what = stage ? "Download and stage" : "Install";
    if (!confirm(`${what} ${kb} on this device?` + (!stage && reboot !== "no_reboot" ? `\n\nReboot: ${reboot}.` : ""))) return;
    const q = `device_id=${encodeURIComponent(id)}&kb=${encodeURIComponent(kb)}&reboot=${reboot}` + (stage ? "&mode=stage" : "");
    void send
      .deployment(`${what} ${kb}`, id, "POST", "/internal/deploy?" + q, undefined)
      .then(reload);
  }

  return (
    <div className="card">
      <div className="toolbar">
        <h3>Missing patches</h3>
        <span className="muted-text">last scan {timeAgo(data?.last_scan_at)}</span>
        <span className="grow" />
        <label>
          After install{" "}
          <select value={reboot} onChange={(e) => setReboot(e.target.value)}>
            <option value="no_reboot">do not reboot</option>
            <option value="if_required">reboot if required</option>
            <option value="always">always reboot</option>
          </select>
        </label>
      </div>
      <ErrorBox text={error} />
      <Loading on={loading && !data} />
      {data && missing.length === 0 && <Empty>No patch is missing.</Empty>}
      {missing.length > 0 && (
        <table>
          <thead>
            <tr>
              <th>KB</th>
              <th>Title</th>
              <th>Severity</th>
              <th>State</th>
              <th>Missing since</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {missing.map((p) => (
              <tr key={p.kb}>
                <td className="nowrap">
                  {p.kb}
                  {p.has_kev && <Badge value="KEV" tone="bad" />}
                </td>
                <td>{p.title}</td>
                <td>
                  <Badge value={p.severity} />
                </td>
                <td>
                  <Badge value={p.state} />
                </td>
                <td title={localTime(p.missing_since)}>{timeAgo(p.missing_since)}</td>
                <td className="nowrap">
                  {p.deployable ? (
                    <>
                      <button onClick={() => install(p.kb, false)}>Install</button> <button onClick={() => install(p.kb, true)}>Stage</button>
                    </>
                  ) : (
                    <span className="muted-text" title={p.not_deployable_reason}>
                      not deployable: {p.not_deployable_reason}
                    </span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}

// Linux: the pending package updates; any selection can be simulated or installed.
function LinuxPatches({ id }: { id: string }) {
  const { data, error, loading, reload } = useLoad(() => get<LinuxUpdates>("/internal/linux/updates/" + encodeURIComponent(id)), [id], 30000);
  const send = useSend();
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [securityOnly, setSecurityOnly] = useState(false);
  // The server's default source is a distribution point. Where none is
  // registered every install would be refused, so the console then starts on
  // the device's own repositories and says why.
  const sources = useLoad(() => get<{ sources: { enabled: boolean }[] | null }>("/internal/linux/sources"), []);
  const hasDP = (sources.data?.sources ?? []).some((x) => x.enabled);
  const [chosen, setSource] = useState("");
  const source = chosen || (sources.data && !hasDP ? "system" : "dp");
  const all = data?.updates ?? [];
  const shown = securityOnly ? all.filter((u) => u.security) : all;

  function toggle(pkg: string) {
    const next = new Set(picked);
    if (next.has(pkg)) next.delete(pkg);
    else next.add(pkg);
    setPicked(next);
  }

  function deploy(label: string, body: Record<string, unknown>, ask: string) {
    if (ask && !confirm(ask)) return;
    void send
      .deployment(label, id, "POST", "/internal/linux/updates/deploy", { targets: { device_ids: [id] }, source, ...body })
      .then(reload);
  }

  function selected(simulate: boolean) {
    const packages = all.filter((u) => picked.has(u.package)).map((u) => `${u.package}=${u.available_version}`);
    const n = packages.length;
    deploy(
      `${simulate ? "Simulate" : "Install"} ${n} package${n === 1 ? "" : "s"}`,
      { mode: "packages", packages, execution_mode: simulate ? "simulate" : "install" },
      simulate ? "" : `Install ${n} package update${n === 1 ? "" : "s"} on this device?\n\n${packages.join("\n")}`,
    );
  }

  return (
    <div className="card">
      <div className="toolbar">
        <h3>Pending updates</h3>
        {data && (
          <span className="muted-text">
            {data.device.pending} pending, {data.device.security} security, reported {timeAgo(data.device.updates_reported_at)}
            {data.device.reboot_pending && " · reboot pending"}
          </span>
        )}
        <span className="grow" />
        <label>
          <input type="checkbox" checked={securityOnly} onChange={(e) => setSecurityOnly(e.target.checked)} /> security only
        </label>
        <label>
          Source{" "}
          <select value={source} onChange={(e) => setSource(e.target.value)}>
            <option value="dp" disabled={!!sources.data && !hasDP}>
              distribution point{sources.data && !hasDP ? " (none registered)" : ""}
            </option>
            <option value="system">the device's own repositories</option>
            <option value="auto">auto</option>
          </select>
        </label>
      </div>
      <div className="toolbar">
        <button disabled={picked.size === 0} onClick={() => selected(true)}>
          Simulate selected ({picked.size})
        </button>
        <button className="primary" disabled={picked.size === 0} onClick={() => selected(false)}>
          Install selected ({picked.size})
        </button>
        <span className="grow" />
        <button onClick={() => deploy("Simulate all security updates", { mode: "security", execution_mode: "simulate" }, "")}>Simulate all security</button>
        <button onClick={() => deploy("Install all security updates", { mode: "security" }, "Install every pending security update on this device?")}>Install all security</button>
      </div>
      <ErrorBox text={error} />
      <Loading on={loading && !data} />
      {data && shown.length === 0 && <Empty>No update is pending.</Empty>}
      {shown.length > 0 && (
        <table>
          <thead>
            <tr>
              <th></th>
              <th>Package</th>
              <th>Installed</th>
              <th>Available</th>
              <th>Repository</th>
            </tr>
          </thead>
          <tbody>
            {shown.map((u) => (
              <tr key={u.package} className="clickable" onClick={() => toggle(u.package)}>
                <td>
                  <input type="checkbox" checked={picked.has(u.package)} readOnly />
                </td>
                <td>
                  {u.package} {u.security && <Badge value="security" tone="bad" />}
                </td>
                <td>{u.installed_version}</td>
                <td>{u.available_version}</td>
                <td>{u.source}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}

export function Patches({ id, linux }: { id: string; linux: boolean }) {
  return linux ? <LinuxPatches id={id} /> : <WindowsPatches id={id} />;
}
