import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { errorText } from "./api";

// useLoad runs an async loader now, again whenever deps change, and (when
// refreshMs is set) on a timer. The previous data stays on screen while a
// refresh is running, so tables do not flicker.
export function useLoad<T>(loader: () => Promise<T>, deps: unknown[], refreshMs = 0) {
  const [data, setData] = useState<T | undefined>(undefined);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const latest = useRef(loader);
  latest.current = loader;

  const reload = useCallback(async () => {
    try {
      const d = await latest.current();
      setData(d);
      setError("");
    } catch (e) {
      setError(errorText(e));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    void reload();
    if (!refreshMs) return;
    const t = setInterval(() => {
      if (alive && !document.hidden) void reload();
    }, refreshMs);
    return () => {
      alive = false;
      clearInterval(t);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, refreshMs, reload]);

  return { data, error, loading, reload };
}

export function timeAgo(iso?: string): string {
  if (!iso) return "never";
  const t = new Date(iso).getTime();
  if (Number.isNaN(t)) return iso;
  const s = Math.round((Date.now() - t) / 1000);
  if (s < 0) return "just now";
  if (s < 60) return `${s}s ago`;
  if (s < 3600) return `${Math.round(s / 60)} min ago`;
  if (s < 86400) return `${Math.round(s / 3600)} h ago`;
  return `${Math.round(s / 86400)} d ago`;
}

export function localTime(iso?: string): string {
  if (!iso) return "";
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleString();
}

const TONES: Record<string, string> = {
  online: "good",
  succeeded: "good",
  completed: "good",
  current: "good",
  installed: "good",
  applied: "good",
  offline: "warn",
  outdated: "warn",
  pending: "warn",
  queued: "warn",
  dispatched: "warn",
  acknowledged: "warn",
  in_progress: "warn",
  running: "warn",
  medium: "warn",
  high: "bad",
  critical: "bad",
  failed: "bad",
  expired: "bad",
  missing: "bad",
  stale: "bad",
  low: "muted",
  unrated: "muted",
  retired: "muted",
  merged: "muted",
};

export function Badge({ value, tone }: { value: string; tone?: string }) {
  return <span className={"badge " + (tone ?? TONES[value] ?? "muted")}>{value}</span>;
}

export function ErrorBox({ text }: { text: string }) {
  return text ? <div className="error">{text}</div> : null;
}

export function Loading({ on }: { on: boolean }) {
  return on ? <div className="muted-text">Loading…</div> : null;
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="empty">{children}</div>;
}

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="field">
      <div className="field-label">{label}</div>
      <div className="field-value">{children}</div>
    </div>
  );
}

export function Tile({ label, value, tone }: { label: string; value: ReactNode; tone?: string }) {
  return (
    <div className={"tile " + (tone ?? "")}>
      <div className="tile-value">{value}</div>
      <div className="tile-label">{label}</div>
    </div>
  );
}

export function num(v: unknown, digits = 1): string {
  return typeof v === "number" ? v.toFixed(digits) : "";
}
