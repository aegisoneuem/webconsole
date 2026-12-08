import { useState } from "react";
import { useActivity } from "./activity";
import { errorText, get } from "./api";
import type { CommandResult, RecentCommand } from "./types";
import { Badge, ErrorBox, Loading, localTime, timeAgo, useLoad } from "./ui";

const LABELS: Record<string, string> = {
  scan_now: "Patch scan",
  report_device_state: "Report device state",
  reboot: "Restart",
  cancel_reboot: "Cancel restart",
  notify_user: "Message to the user",
  run_command: "Run a command",
  install_updates: "Linux updates",
  install_patch: "Install patch",
  stage_patch: "Stage patch",
  uninstall_patch: "Uninstall patch",
  software_deploy: "Software",
  file_operation: "File operation",
  collect_file: "Collect files",
  open_shell: "Remote shell",
  stop_agent: "Stop agent",
  audit_query: "Audit query",
};

const OPEN = new Set(["queued", "dispatched", "acknowledged", "in_progress", "running", "pending"]);

// outputText turns one command's result into the text shown under its row.
function outputText(c: CommandResult): string {
  const lines: string[] = [];
  const r = c.result ?? {};
  if (c.payload && Object.keys(c.payload).length > 0) lines.push("sent: " + JSON.stringify(c.payload));
  if (r.reason) lines.push("answer: " + r.reason);
  if (r.reboot_required) lines.push("reboot required");
  const sim = r.simulation;
  if (sim) {
    lines.push(`simulation: ${sim.passed ? "passed" : "FAILED"} - ${sim.summary ?? ""}`);
    if (sim.would_run) lines.push("would run: " + sim.would_run);
    for (const k of sim.checks ?? []) lines.push(`  ${k.passed ? "ok    " : "NOT ok"} ${k.name}: ${k.detail}`);
  }
  if (r.detail) {
    let detail = r.detail;
    try {
      const d = JSON.parse(r.detail) as Record<string, unknown>;
      if (d && typeof d === "object") {
        const out = [d.stdout, d.stderr].filter((x) => typeof x === "string" && x).join("\n");
        detail = out || JSON.stringify(d, null, 2);
      }
    } catch {
      // not JSON: shown as is
    }
    lines.push("", detail);
  }
  return lines.join("\n") || "(no details)";
}

// ActivityPanel lists the commands operators sent, newest first, straight
// from the server. device narrows it to one device.
export function ActivityPanel({ device }: { device?: string }) {
  const { refused, sentCount } = useActivity();
  const path = "/internal/actions?by=operator&limit=100" + (device ? "&device_id=" + encodeURIComponent(device) : "");
  const { data, error, loading } = useLoad(() => get<{ commands: RecentCommand[] | null }>(path), [path, sentCount], 4000);
  const [open, setOpen] = useState("");
  const [output, setOutput] = useState<Record<string, string>>({});

  const rows = data?.commands ?? [];
  const notSent = device ? refused.filter((r) => r.device === device) : refused;

  function toggle(id: string) {
    if (open === id) {
      setOpen("");
      return;
    }
    setOpen(id);
    get<CommandResult>("/internal/actions?command_id=" + encodeURIComponent(id))
      .then((c) => setOutput((cur) => ({ ...cur, [id]: outputText(c) })))
      .catch((e) => setOutput((cur) => ({ ...cur, [id]: errorText(e) })));
  }

  return (
    <div className="card">
      <h3>
        Activity {device ? "on this device" : ""} <span className="muted-text">commands operators sent, newest first</span>
      </h3>
      <ErrorBox text={error} />
      <Loading on={loading && !data} />
      {notSent.length > 0 && (
        <table>
          <tbody>
            {notSent.map((r) => (
              <tr key={r.key}>
                <td className="nowrap">{new Date(r.at).toLocaleTimeString()}</td>
                <td>{r.label}</td>
                <td>
                  <Badge value="refused" tone="bad" />
                </td>
                <td>{r.message}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {data && rows.length === 0 && notSent.length === 0 && <div className="muted-text">No command has been sent yet.</div>}
      {rows.length > 0 && (
        <table>
          <thead>
            <tr>
              <th>When</th>
              {!device && <th>Device</th>}
              <th>What</th>
              <th>By</th>
              <th>Status</th>
              <th>Answer</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((c) => (
              <tr key={c.command_id} className="clickable" onClick={() => toggle(c.command_id)}>
                <td className="nowrap" title={localTime(c.issued_at)}>
                  {timeAgo(c.issued_at)}
                </td>
                {!device && (
                  <td>
                    <a href={"#/devices/" + encodeURIComponent(c.device_id)} onClick={(e) => e.stopPropagation()}>
                      {c.hostname || c.device_id}
                    </a>
                  </td>
                )}
                <td>{LABELS[c.type] ?? c.type}</td>
                <td>{c.issued_by}</td>
                <td>
                  <Badge value={c.status} tone={OPEN.has(c.status) ? "warn" : undefined} />
                </td>
                <td>
                  {c.reason} <span className="link">{open === c.command_id ? "hide" : "details"}</span>
                  {open === c.command_id && <pre className="output">{output[c.command_id] ?? "Loading…"}</pre>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
