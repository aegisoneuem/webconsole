import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// The console is served by the Aegis One server under /console/ (internal/console).
// For `npm run dev`, AEGIS_DEV_SERVER names the server the /internal API calls
// are proxied to, e.g. https://localhost:8080 (its certificate is not checked:
// development only).
export default defineConfig({
  base: "/console/",
  plugins: [react()],
  build: { outDir: "dist", emptyOutDir: true, sourcemap: false },
  server: {
    proxy: process.env.AEGIS_DEV_SERVER
      ? { "/internal": { target: process.env.AEGIS_DEV_SERVER, changeOrigin: true, secure: false } }
      : undefined,
  },
});
