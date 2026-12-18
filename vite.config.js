import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    host: true,
    port: 5173,
  },
  // The PDF engine (MuPDF, WebAssembly) runs in a module worker and loads
  // its .wasm file itself: keep it out of the dependency pre-bundling.
  worker: { format: "es" },
  optimizeDeps: { exclude: ["mupdf"] },
  build: {
    target: "esnext",
    rollupOptions: {
      output: {
        // Vendor code changes far less often than app code: splitting it
        // out means returning visitors keep it cached across deploys
        // (assets are content-hashed and served with immutable caching).
        manualChunks(id) {
          if (!id.includes("node_modules")) return undefined;
          if (id.includes("@dnd-kit")) return "dndkit";
          if (
            id.includes("/react/") ||
            id.includes("/react-dom/") ||
            id.includes("/scheduler/")
          ) {
            return "react";
          }
          return "vendor";
        },
      },
    },
  },
});
