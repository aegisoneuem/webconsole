import { useState } from "react";
import { get } from "../api";
import { ActivityPanel } from "../ActivityPanel";
import type { DeviceDetail } from "../types";
import { Badge, ErrorBox, Loading, timeAgo, useLoad } from "../ui";
import { Actions } from "./device/Actions";
import { Dex, Overview, Vulnerabilities } from "./device/Insight";
import { Patches } from "./device/Patches";

const TABS = ["Overview", "Patches", "Vulnerabilities", "Experience", "Actions"] as const;
type Tab = (typeof TABS)[number];

export function Device({ id }: { id: string }) {
  const { data, error, loading } = useLoad(() => get<DeviceDetail>("/internal/devices?id=" + encodeURIComponent(id)), [id], 15000);
  const [tab, setTab] = useState<Tab>("Overview");
  const linux = data?.os_family === "linux";

  return (
    <div>
      <div className="crumb">
        <a href="#/devices">Devices</a> / {data?.hostname ?? id}
      </div>
      <ErrorBox text={error} />
      <Loading on={loading && !data} />
      {data && (
        <>
          <div className="device-head">
            <h2>{data.hostname || data.device_id}</h2>
            <Badge value={data.state} />
            {data.connected ? <Badge value="connected" tone="good" /> : <Badge value="not connected" tone="muted" />}
            {data.patch?.pending_reboot && <Badge value="reboot pending" tone="warn" />}
            <span className="muted-text">
              {data.os_family} · agent {data.agent_version ?? "?"} · seen {timeAgo(data.last_seen_at)}
            </span>
          </div>
          <div className="tabs">
            {TABS.map((t) => (
              <button key={t} className={t === tab ? "tab active" : "tab"} onClick={() => setTab(t)}>
                {t}
              </button>
            ))}
          </div>
          {tab === "Overview" && <Overview d={data} />}
          {tab === "Patches" && <Patches id={id} linux={linux} />}
          {tab === "Vulnerabilities" && <Vulnerabilities id={id} />}
          {tab === "Experience" && <Dex id={id} />}
          {tab === "Actions" && <Actions id={id} linux={linux} hostname={data.hostname || id} />}
          {(tab === "Actions" || tab === "Patches") && <ActivityPanel device={id} />}
        </>
      )}
    </div>
  );
}
