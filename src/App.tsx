import { useEffect, useState } from "react";
import { ActivityPanel } from "./ActivityPanel";
import { ActivityProvider } from "./activity";
import { getToken, setToken, setUnauthorizedHandler } from "./api";
import { Device } from "./pages/Device";
import { Devices } from "./pages/Devices";
import { Login } from "./pages/Login";

// Routes live in the URL hash (#/devices, #/devices/<id>, #/activity), so the
// server only ever serves the one page.
function useHash(): string {
  const [hash, setHash] = useState(location.hash);
  useEffect(() => {
    const on = () => setHash(location.hash);
    addEventListener("hashchange", on);
    return () => removeEventListener("hashchange", on);
  }, []);
  return hash;
}

function Shell({ onSignOut }: { onSignOut: () => void }) {
  const hash = useHash();
  const path = hash.replace(/^#\/?/, "");
  const device = path.startsWith("devices/") ? decodeURIComponent(path.slice("devices/".length)) : "";

  return (
    <div className="app">
      <header>
        <span className="brand">Aegis One</span>
        <nav>
          <a href="#/devices" className={path === "" || path.startsWith("devices") ? "active" : ""}>
            Devices
          </a>
          <a href="#/activity" className={path === "activity" ? "active" : ""}>
            Activity
          </a>
        </nav>
        <span className="grow" />
        <button onClick={onSignOut}>Sign out</button>
      </header>
      <main>{device ? <Device key={device} id={device} /> : path === "activity" ? <ActivityPanel /> : <Devices />}</main>
    </div>
  );
}

export function App() {
  const [signedIn, setSignedIn] = useState(() => getToken() !== "");

  useEffect(() => {
    setUnauthorizedHandler(() => {
      setToken("");
      setSignedIn(false);
    });
  }, []);

  if (!signedIn) return <Login onSignedIn={() => setSignedIn(true)} />;
  return (
    <ActivityProvider>
      <Shell
        onSignOut={() => {
          setToken("");
          setSignedIn(false);
        }}
      />
    </ActivityProvider>
  );
}
