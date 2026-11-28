import { fileURLToPath, URL } from "node:url";

import { tanstackRouter } from "@tanstack/router-plugin/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

import { isSpaPath } from "./src/shared/lib/spa-routes.ts";

const apiOrigin = process.env.WORKSHARE_API_ORIGIN ?? "http://localhost:8080";

export default defineConfig({
  plugins: [tanstackRouter({ target: "react", autoCodeSplitting: true }), react()],
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  server: {
    port: 5173,
    strictPort: true,
    proxy: {
      // Everything except Vite's own modules goes to Spring, unless the React app draws that path.
      "^/(?!@|src/|node_modules/)": {
        target: apiOrigin,
        bypass: (request) => {
          const pathname = new URL(request.url ?? "/", "http://localhost").pathname;
          return isSpaPath(pathname) ? "/index.html" : undefined;
        },
      },
    },
  },
  build: {
    target: "es2023",
    sourcemap: true,
  },
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: ["./src/test/setup.ts"],
    css: { modules: { classNameStrategy: "non-scoped" } },
    restoreMocks: true,
  },
});
