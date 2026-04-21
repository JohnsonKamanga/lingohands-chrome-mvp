import { defineConfig } from "vite";
import { resolve } from "path";

// Configuration for building workers
export default defineConfig({
  publicDir: false,
  define: {
    "process.env.NODE_ENV": JSON.stringify("production"),
    "process.env": "{}",
  },
  build: {
    lib: {
      entry: {
        "avatar.worker": resolve(__dirname, "src/workers/avatar.worker.ts"),
        "ml.worker": resolve(__dirname, "src/workers/ml.worker.ts"),
      },
      formats: ["es"],
    },
    rollupOptions: {
      external: ["chrome"],
      output: {
        entryFileNames: "[name].js",
        globals: {
          chrome: "chrome",
        },
      },
    },
    outDir: "dist/workers",
    emptyOutDir: false,
  },
});
