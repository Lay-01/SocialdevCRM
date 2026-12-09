import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { fileURLToPath } from "node:url";

// https://vite.dev/config/
export default defineConfig(({ command }) => ({
  // Served at the domain root by the Express server in production.
  // VITE_BASE only overrides for subpath deployments (e.g. GitHub Pages).
  base: process.env.VITE_BASE || "/",
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
  server: {
    port: 5173,
    // Dev proxy: frontend calls /api/* which forwards to the Node backend,
    // avoiding CORS during development and hiding the API origin.
    proxy: {
      "/api": {
        target: process.env.VITE_API_URL || "http://localhost:5001",
        changeOrigin: true,
        timeout: 120000,
        proxyTimeout: 120000,
      },
    },
  },
  // Pre-bundle the CommonJS interop shims so named ESM imports resolve
  // (prevents "does not provide an export named 'useSyncExternalStore'").
  optimizeDeps: {
    include: [
      "react",
      "react-dom",
      "react-router-dom",
      "lucide-react",
      "recharts",
      "use-sync-external-store",
      "use-sync-external-store/shim/with-selector",
    ],
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          vendor: ["react", "react-dom", "react-router-dom"],
          charts: ["recharts"],
          lucide: ["lucide-react"],
        },
      },
    },
    chunkSizeWarningLimit: 1000,
  },
}));
