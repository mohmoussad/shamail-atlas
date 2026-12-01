import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import { resolveBuildAppMode } from "./src/config/appMode";

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  const appMode = resolveBuildAppMode(mode, process.env.VITE_APP_MODE ?? env.VITE_APP_MODE);

  const base = process.env.VITE_BASE_PATH ?? env.VITE_BASE_PATH ?? "/";
  if (!base.startsWith("/") || !base.endsWith("/")) {
    throw new Error(
      `Invalid VITE_BASE_PATH "${base}". Use a path that starts and ends with "/", for example "/shamail-atlas/".`,
    );
  }

  return {
    base,
    define: {
      __APP_MODE__: JSON.stringify(appMode),
    },
    plugins: [react()],
    server: {
      port: 5173,
      host: "127.0.0.1",
      proxy: {
        "/api": {
          target: "http://127.0.0.1:4000",
          changeOrigin: false,
        },
      },
    },
    build: {
      outDir: "dist",
      sourcemap: appMode === "admin",
    },
  };
});
