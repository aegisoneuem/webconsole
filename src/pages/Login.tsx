import { useState, type FormEvent } from "react";
import { errorText, get, setToken } from "../api";

// There is no console login yet (users, MFA: still to be built). Until then an
// API token signs the console in; its role decides what the console may do.
export function Login({ onSignedIn }: { onSignedIn: () => void }) {
  const [token, setValue] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    setToken(token.trim());
    try {
      await get("/internal/devices/summary");
      onSignedIn();
    } catch (err) {
      setToken("");
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="login">
      <form className="card login-card" onSubmit={submit}>
        <h1>Aegis One</h1>
        <p className="muted-text">Sign in with an API token. It is kept in this browser tab only and is gone when the tab closes.</p>
        <label htmlFor="token">API token</label>
        <input id="token" type="password" autoComplete="off" value={token} onChange={(e) => setValue(e.target.value)} placeholder="aeg_..." autoFocus />
        {error && <div className="error">{error}</div>}
        <button className="primary" type="submit" disabled={busy || !token.trim()}>
          {busy ? "Checking…" : "Sign in"}
        </button>
      </form>
    </div>
  );
}
