import { get } from "../../api";
import type { DeviceDetail, DeviceVulns, DexDevice, DexRow } from "../../types";
import { Badge, Empty, ErrorBox, Field, Loading, Tile, localTime, num, timeAgo, useLoad } from "../../ui";

export function Overview({ d }: { d: DeviceDetail }) {
  return (
    <>
      <div className="card">
        <h3>Device</h3>
        <div className="fields">
          <Field label="Device id">{d.device_id}</Field>
          <Field label="OS">
            {d.os_family}
            {d.os_build ? " build " + d.os_build : ""}
          </Field>
          <Field label="Agent version">{d.agent_version}</Field>
          <Field label="First seen">{localTime(d.first_seen_at)}</Field>
          <Field label="Last seen">{localTime(d.last_seen_at)}</Field>
          <Field label="Certificate expires">{localTime(d.certificate_expires_at)}</Field>
          <Field label="Last patch scan">
            {d.patch?.last_patch_scan_at ? `${timeAgo(d.patch.last_patch_scan_at)} (${d.patch.last_patch_scan_status ?? "?"})` : "never"}
          </Field>
          <Field label="Reboot pending">{d.patch?.pending_reboot ? "yes" : "no"}</Field>
        </div>
      </div>
      {(d.antivirus?.length ?? 0) > 0 && (
        <div className="card">
          <h3>Antivirus</h3>
          <table>
            <thead>
              <tr>
                <th>Product</th>
                <th>Enabled</th>
                <th>Up to date</th>
              </tr>
            </thead>
            <tbody>
              {d.antivirus!.map((a) => (
                <tr key={a.name}>
                  <td>{a.name}</td>
                  <td>{a.enabled ? "yes" : "no"}</td>
                  <td>{a.up_to_date ? "yes" : "no"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {(d.third_party_software?.length ?? 0) > 0 && (
        <div className="card">
          <h3>Catalog software</h3>
          <table>
            <thead>
              <tr>
                <th>Application</th>
                <th>Installed</th>
                <th>Catalog version</th>
                <th>State</th>
              </tr>
            </thead>
            <tbody>
              {d.third_party_software!.map((s) => (
                <tr key={s.name}>
                  <td>{s.name}</td>
                  <td>{s.installed_version}</td>
                  <td>{s.target_version}</td>
                  <td>
                    <Badge value={s.state} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}

export function Vulnerabilities({ id }: { id: string }) {
  const { data, error, loading } = useLoad(() => get<DeviceVulns>(`/internal/vulnerabilities/devices/${encodeURIComponent(id)}?limit=200`), [id], 60000);
  const findings = data?.findings ?? [];
  return (
    <>
      <ErrorBox text={error} />
      <Loading on={loading && !data} />
      {data && (
        <div className="tiles">
          <Tile label="Open" value={data.open} />
          <Tile label="Critical" value={data.critical} tone={data.critical ? "bad" : ""} />
          <Tile label="High" value={data.high} tone={data.high ? "bad" : ""} />
          <Tile label="Medium" value={data.medium} tone={data.medium ? "warn" : ""} />
          <Tile label="Low" value={data.low} />
          <Tile label="Known exploited" value={data.kev} tone={data.kev ? "bad" : ""} />
          <Tile label="Accepted" value={data.accepted} />
        </div>
      )}
      {data && findings.length === 0 && <Empty>No open finding.</Empty>}
      {findings.length > 0 && (
        <div className="card">
          <h3>
            Findings <span className="muted-text">riskiest first, {findings.length} of {data!.open + data!.accepted} shown</span>
          </h3>
          <table>
            <thead>
              <tr>
                <th>CVE</th>
                <th>Severity</th>
                <th>CVSS</th>
                <th>Risk</th>
                <th>Affects</th>
                <th>Fixed by</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {findings.map((f) => (
                <tr key={f.cve + f.affected_product}>
                  <td className="nowrap">
                    {f.cve} {f.kev && <Badge value="KEV" tone="bad" />}
                  </td>
                  <td>
                    <Badge value={f.severity} />
                  </td>
                  <td>{f.cvss ?? ""}</td>
                  <td>{f.risk_score ?? ""}</td>
                  <td>{f.affected_product}</td>
                  <td>{f.remediation_kb ?? ""}</td>
                  <td>{f.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}

function pct(row: DexRow | null | undefined, key: string): string {
  const v = row?.[key];
  return typeof v === "number" ? v.toFixed(1) + "%" : "not reported";
}

export function Dex({ id }: { id: string }) {
  const { data, error, loading } = useLoad(() => get<DexDevice>(`/internal/dex/devices/${encodeURIComponent(id)}?hours=6`), [id], 60000);
  const m = data?.latest;
  const h = data?.health;
  const rows = data?.metrics ?? [];
  return (
    <>
      <ErrorBox text={error} />
      <Loading on={loading && !data} />
      {data && !m && <Empty>No telemetry window in the last 24 hours.</Empty>}
      {m && (
        <div className="tiles">
          <Tile label="CPU (avg)" value={pct(m, "cpu_pct")} />
          <Tile label="CPU (max)" value={pct(m, "cpu_max_pct")} />
          <Tile label="RAM (avg)" value={pct(m, "ram_pct")} />
          <Tile label="Disk free" value={pct(m, "disk_free_pct_avg")} tone={typeof m.disk_free_pct_avg === "number" && m.disk_free_pct_avg < 10 ? "bad" : ""} />
          <Tile label="Disk latency" value={typeof m.disk_latency_ms_avg === "number" ? m.disk_latency_ms_avg.toFixed(1) + " ms" : "not reported"} />
          <Tile label="Network RTT" value={typeof m.net_rtt_ms_avg === "number" ? m.net_rtt_ms_avg.toFixed(1) + " ms" : "not reported"} />
        </div>
      )}
      {h && (
        <div className="card">
          <h3>
            Health <span className="muted-text">last {String(h.window_days ?? "?")} days</span>
          </h3>
          <div className="fields">
            <Field label="App crashes">{String(h.app_crashes ?? 0)}</Field>
            <Field label="App hangs">{String(h.app_hangs ?? 0)}</Field>
            <Field label="Bugchecks">{String(h.bugchecks ?? 0)}</Field>
            <Field label="Unexpected shutdowns">{String(h.unexpected_shutdowns ?? 0)}</Field>
            <Field label="Dirty power events">{String(h.dirty_power_events ?? 0)}</Field>
          </div>
        </div>
      )}
      {rows.length > 0 && (
        <div className="card">
          <h3>
            Telemetry windows <span className="muted-text">last 6 hours, newest first</span>
          </h3>
          <table>
            <thead>
              <tr>
                <th>Time</th>
                <th>CPU avg</th>
                <th>CPU max</th>
                <th>RAM avg</th>
                <th>Disk free</th>
                <th>Disk latency ms</th>
                <th>RTT ms</th>
                <th>Crashes</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={String(r.time)}>
                  <td className="nowrap">{new Date(String(r.time)).toLocaleTimeString()}</td>
                  <td>{num(r.cpu_pct)}</td>
                  <td>{num(r.cpu_max_pct)}</td>
                  <td>{num(r.ram_pct)}</td>
                  <td>{num(r.disk_free_pct_avg)}</td>
                  <td>{num(r.disk_latency_ms_avg)}</td>
                  <td>{num(r.net_rtt_ms_avg)}</td>
                  <td>{String(r.app_crash_count ?? "")}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
