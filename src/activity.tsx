import { createContext, useCallback, useContext, useState, type ReactNode } from "react";

// The Activity view reads the server's recent-commands listing, so it shows
// what any operator sent and survives a page reload. Two things live only in
// this tab: requests the server refused (they never became a command), and a
// counter that makes the listing reload right after something was sent.

export interface Refused {
  key: string;
  at: number;
  label: string;
  device: string;
  message: string;
}

interface Ctx {
  refused: Refused[];
  sentCount: number;
  sent: () => void;
  fail: (label: string, device: string, message: string) => void;
}

const ActivityContext = createContext<Ctx>({ refused: [], sentCount: 0, sent: () => {}, fail: () => {} });

export function useActivity(): Ctx {
  return useContext(ActivityContext);
}

export function ActivityProvider({ children }: { children: ReactNode }) {
  const [refused, setRefused] = useState<Refused[]>([]);
  const [sentCount, setSentCount] = useState(0);

  const sent = useCallback(() => setSentCount((n) => n + 1), []);
  const fail = useCallback((label: string, device: string, message: string) => {
    setRefused((cur) => [{ key: `${Date.now()}:${Math.random()}`, at: Date.now(), label, device, message }, ...cur].slice(0, 50));
  }, []);

  return <ActivityContext.Provider value={{ refused, sentCount, sent, fail }}>{children}</ActivityContext.Provider>;
}
