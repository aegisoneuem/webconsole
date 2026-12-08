# Aegis One web console

React + TypeScript single-page app, built with Vite. The Aegis One server
embeds the built console in its binary and serves it at `/console/`.

## Build

```powershell
npm ci
npm run build
```

Needs Node.js with npm. The result is in `dist\`. In the server repository,
`scripts\build-console.ps1` runs this build and copies `dist\` to
`internal\console\dist`, which `go build` embeds; a server built without the
console answers 503 at `/console/`.

## Develop

```powershell
$env:AEGIS_DEV_SERVER = "https://<SERVER>:8080"   # /internal is proxied there
npm run dev
```

The dev proxy does not check the server certificate; use it against a test
server only.

## Sign-in

There is no console login yet (users and MFA are still to be built). The
sign-in screen takes an API token (`apitoken mint`); it is kept in
`sessionStorage`, so it lives in that browser tab only. What the console may do
is what the token's role and scopes allow.

## What is in it

| Screen | Reads | Sends |
|---|---|---|
| Devices | `/internal/devices`, `/internal/devices/summary`, `/internal/compliance?view=devices`, `/internal/linux/updates` | nothing |
| Device: Overview | `/internal/devices?id=` | nothing |
| Device: Patches (Windows) | `/internal/compliance?view=missing` | `POST /internal/deploy` (install or stage one KB) |
| Device: Patches (Linux) | `/internal/linux/updates/{id}` | `POST /internal/linux/updates/deploy` (simulate or install) |
| Device: Vulnerabilities | `/internal/vulnerabilities/devices/{id}` | nothing |
| Device: Experience | `/internal/dex/devices/{id}` | nothing |
| Device: Actions | `/internal/software/packages` | `POST /internal/actions`, `/internal/remote/run`, `/internal/software/deploy` |
| Activity | `/internal/actions` (the recent commands, from the server) and `?command_id=` for one command's details | nothing |

The Software card on the Actions screen can also import an application from
the server's catalog (`/internal/software/catalog`).
