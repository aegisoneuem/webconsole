import { useState } from "react";
import { get } from "../../api";
import { useSend } from "../../send";
import type { SoftwarePackage } from "../../types";
import { ErrorBox, useLoad } from "../../ui";
import { CatalogImport } from "./CatalogImport";

// Actions sends one command to this device. Everything here changes the
// device or shows something to its user, so the disruptive ones ask first.
export function Actions({ id, linux, hostname }: { id: string; linux: boolean; hostname: string }) {
  const send = useSend();
  const act = (label: string, body: Record<string, unknown>) => send.command(label, id, "/internal/actions", { device_ids: [id], ...body });

  const [delay, setDelay] = useState(300);
  const [rebootMsg, setRebootMsg] = useState("This computer will restart for maintenance.");
  const [title, setTitle] = useState("Message from IT");
  const [text, setText] = useState("");
  const [kind, setKind] = useState("message");
  const [cmd, setCmd] = useState("");
  const [shell, setShell] = useState(linux ? "sh" : "powershell");
  const [timeout, setTimeoutS] = useState(60);
  const [pkg, setPkg] = useState("");

  const packages = useLoad(() => get<SoftwarePackage[] | null>("/internal/software/packages"), []);
  const usable = (packages.data ?? []).filter((p) => p.platform === (linux ? "linux" : "windows"));

  function software(action: "install" | "uninstall") {
    const p = usable.find((x) => x.package_id === pkg);
    if (!p) return;
    if (!confirm(`${action === "install" ? "Install" : "Uninstall"} ${p.name} ${p.version} on ${hostname}?`)) return;
    void send.deployment(`${action === "install" ? "Install" : "Uninstall"} ${p.name} ${p.version}`, id, "POST", "/internal/software/deploy", { package_id: p.package_id, action, device_ids: [id] });
  }

  return (
    <div className="actions">
      <div className="card">
        <h3>Refresh</h3>
        <p className="muted-text">Ask the agent to scan for patches, or to report its state again.</p>
        <div className="toolbar">
          <button onClick={() => void act("Patch scan", { action: "scan_now" })}>Scan for patches</button>
          <button onClick={() => void act("Report device state", { action: "report_device_state" })}>Report device state</button>
        </div>
      </div>

      <div className="card">
        <h3>Restart</h3>
        <label>
          Delay (seconds)
          <input type="number" min={0} max={86400} value={delay} onChange={(e) => setDelay(Number(e.target.value))} />
        </label>
        <label>
          Message shown to the user
          <input type="text" value={rebootMsg} maxLength={256} onChange={(e) => setRebootMsg(e.target.value)} />
        </label>
        <div className="toolbar">
          <button
            className="danger"
            onClick={() => {
              if (confirm(`Restart ${hostname} in ${delay} seconds?`)) void act(`Restart in ${delay}s`, { action: "reboot", delay_seconds: delay, message: rebootMsg });
            }}
          >
            Restart device
          </button>
          <button onClick={() => void act("Cancel restart", { action: "cancel_reboot" })}>Cancel a pending restart</button>
        </div>
      </div>

      <div className="card">
        <h3>Message to the user</h3>
        <label>
          Kind
          <select value={kind} onChange={(e) => setKind(e.target.value)}>
            <option value="message">window the user closes</option>
            <option value="info">tray balloon</option>
          </select>
        </label>
        <label>
          Title
          <input type="text" value={title} maxLength={128} onChange={(e) => setTitle(e.target.value)} />
        </label>
        <label>
          Text
          <textarea value={text} maxLength={2048} rows={3} onChange={(e) => setText(e.target.value)} />
        </label>
        <div className="toolbar">
          <button disabled={!title.trim() || !text.trim()} onClick={() => void act("Message: " + title, { action: "notify_user", notify: { kind, title, text } })}>
            Send message
          </button>
        </div>
      </div>

      <div className="card">
        <h3>Run a command</h3>
        <p className="muted-text">Runs as SYSTEM / root on the device and is recorded in the audit log.</p>
        <label>
          Shell
          <select value={shell} onChange={(e) => setShell(e.target.value)}>
            {linux ? (
              <>
                <option value="sh">sh</option>
                <option value="bash">bash</option>
              </>
            ) : (
              <>
                <option value="powershell">PowerShell</option>
                <option value="cmd">cmd</option>
                <option value="pwsh">pwsh</option>
              </>
            )}
          </select>
        </label>
        <label>
          Command
          <textarea value={cmd} rows={3} spellCheck={false} className="mono" onChange={(e) => setCmd(e.target.value)} />
        </label>
        <label>
          Timeout (seconds)
          <input type="number" min={1} max={3600} value={timeout} onChange={(e) => setTimeoutS(Number(e.target.value))} />
        </label>
        <div className="toolbar">
          <button
            disabled={!cmd.trim()}
            onClick={() => {
              if (confirm(`Run this on ${hostname}?\n\n${cmd}`)) void send.command("Run: " + cmd.slice(0, 60), id, "/internal/remote/run", { device_ids: [id], command: cmd, shell, timeout_seconds: timeout });
            }}
          >
            Run
          </button>
        </div>
      </div>

      <div className="card">
        <h3>Software</h3>
        <ErrorBox text={packages.error} />
        {usable.length === 0 && !packages.error && <p className="muted-text">No {linux ? "Linux" : "Windows"} package has been uploaded or imported yet.</p>}
        {usable.length > 0 && (
          <>
            <label>
              Package
              <select value={pkg} onChange={(e) => setPkg(e.target.value)}>
                <option value="">choose a package</option>
                {usable.map((p) => (
                  <option key={p.package_id} value={p.package_id}>
                    {p.name} {p.version} ({p.installer_type})
                  </option>
                ))}
              </select>
            </label>
            <div className="toolbar">
              <button disabled={!pkg} onClick={() => software("install")}>
                Install
              </button>
              <button disabled={!pkg} onClick={() => software("uninstall")}>
                Uninstall
              </button>
            </div>
          </>
        )}
        {!linux && (
          <CatalogImport
            packages={usable}
            onImported={(packageId) => {
              void packages.reload().then(() => setPkg(packageId));
            }}
          />
        )}
      </div>
    </div>
  );
}
