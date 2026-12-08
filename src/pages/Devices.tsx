import { get } from "../api";
import type { ComplianceDevice, Device, DeviceSummary, LinuxDevice } from "../types";
import { Badge, Empty, ErrorBox, Loading, Tile, timeAgo, useLoad } from "../ui";

interface Loaded {
  summary: DeviceSummary;
  devices: Device[];
  windows: Map<string, ComplianceDevice>;
  linux: Map<string, LinuxDevice>;
}

// optional keeps the device list on screen when the token may not read one of
// the patch views (reports.view / patch.deploy).
async function optional<T>(p: Promise<T>, fallback: T): Promise<T> {
  try {
    return await p;
  } catch {
    return fallback;
  }
}

async function load(): Promise<Loaded> {
  const [summary, list, compliance, linux] = await Promise.all([
    get<DeviceSummary>("/internal/devices/summary"),
    get<{ devices: Device[] | null }>("/internal/devices?limit=500"),
    optional(get<ComplianceDevice[] | null>("/internal/compliance?view=devices"), null),
    optional(get<{ devices: LinuxDevice[] | null }>("/internal/linux/updates"), { devices: null }),
  ]);
  return {
    summary,
    devices: list.devices ?? [],
    windows: new Map((compliance ?? []).map((c) => [c.device_id, c])),
    linux: new Map((linux.devices ?? []).map((l) => [l.device_id, l])),
  };
}

function Pending({ d, data }: { d: Device; data: Loaded }) {
  const l = data.linux.get(d.device_id);
  if (l) {
    return (
      <>
        {l.pending} pending{l.security > 0 && <span className="bad-text"> ({l.security} security)</span>}
        {l.reboot_pending && <span className="warn-text"> · reboot</span>}
      </>
    );
  }
  const w = data.windows.get(d.device_id);
  if (w) {
    return (
      <>
        {w.missing_count} missing{w.missing_critical > 0 && <span className="bad-text"> ({w.missing_critical} critical)</span>}
      </>
    );
  }
  return <span className="muted-text">no data</span>;
}

export function Devices() {
  const { data, error, loading } = useLoad(load, [], 15000);
  const s = data?.summary.states ?? {};
  return (
    <div>
      <h2>Devices</h2>
      <ErrorBox text={error} />
      {data && (
        <div className="tiles">
          <Tile label="Total" value={data.summary.total} />
          <Tile label="Online" value={s.online ?? 0} tone="good" />
          <Tile label="Offline" value={s.offline ?? 0} tone={s.offline ? "warn" : ""} />
          <Tile label="Stale" value={s.stale ?? 0} tone={s.stale ? "bad" : ""} />
          <Tile label="Retired" value={s.retired ?? 0} />
        </div>
      )}
      <Loading on={loading && !data} />
      {data && data.devices.length === 0 && <Empty>No device has enrolled yet.</Empty>}
      {data && data.devices.length > 0 && (
        <div className="card">
          <table>
            <thead>
              <tr>
                <th>Device</th>
                <th>OS</th>
                <th>State</th>
                <th>Patches</th>
                <th>Agent</th>
                <th>Last seen</th>
              </tr>
            </thead>
            <tbody>
              {data.devices.map((d) => (
                <tr key={d.device_id} className="clickable" onClick={() => (location.hash = "#/devices/" + encodeURIComponent(d.device_id))}>
                  <td>
                    <a href={"#/devices/" + encodeURIComponent(d.device_id)}>{d.hostname || d.device_id}</a>
                    <div className="sub">{d.device_id}</div>
                  </td>
                  <td>
                    {data.linux.get(d.device_id)?.os ?? d.os_family}
                    {d.os_build && <div className="sub">build {d.os_build}</div>}
                  </td>
                  <td>
                    <Badge value={d.state} />
                    {d.connected && <span className="dot" title="agent connected now" />}
                  </td>
                  <td>
                    <Pending d={d} data={data} />
                  </td>
                  <td>{d.agent_version ?? ""}</td>
                  <td title={d.last_seen_at}>{timeAgo(d.last_seen_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
