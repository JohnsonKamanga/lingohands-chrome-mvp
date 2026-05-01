import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { copyFileSync, mkdirSync, existsSync, readdirSync, statSync } from "fs";
import { join, resolve } from "path";

// Helper function to recursively copy directories
function copySync(src, dest) {
  const exists = existsSync(src);
  const stats = exists && statSync(src);
  const isDirectory = exists && stats.isDirectory();

  if (isDirectory) {
    if (!existsSync(dest)) {
      mkdirSync(dest, { recursive: true });
    }
    readdirSync(src).forEach((childItemName) => {
      copySync(join(src, childItemName), join(dest, childItemName));
    });
  } else {
    copyFileSync(src, dest);
  }
}

// https://vite.dev/config/
export default defineConfig({
  base: "./",
  plugins: [
    react(),
    tailwindcss(),
    {
      name: "copy-background",
      writeBundle() {
        const distDir = resolve(__dirname, "dist");
        const bgDir = resolve(distDir, "src/background");
        const modelsDir = resolve(distDir, "models");

        // Create background directory in dist
        if (!existsSync(bgDir)) {
          mkdirSync(bgDir, { recursive: true });
        }

        // Create models directory in dist
        if (!existsSync(modelsDir)) {
          mkdirSync(modelsDir, { recursive: true });
        }

        // Copy background script
        copyFileSync(
          resolve(__dirname, "src/background/background.js"),
          resolve(bgDir, "background.js"),
        );

        // Copy models directory
        if (existsSync(resolve(__dirname, "src/models"))) {
          copySync(resolve(__dirname, "src/models"), modelsDir);
        }

        // Copy ONNX Runtime node_modules
        const nodeModulesDir = resolve(distDir, "node_modules/onnxruntime-web");
        if (!existsSync(resolve(distDir, "node_modules"))) {
          mkdirSync(resolve(distDir, "node_modules"), { recursive: true });
        }
        if (!existsSync(nodeModulesDir)) {
          mkdirSync(nodeModulesDir, { recursive: true });
        }
        if (
          existsSync(resolve(__dirname, "node_modules/onnxruntime-web/dist"))
        ) {
          copySync(
            resolve(__dirname, "node_modules/onnxruntime-web/dist"),
            resolve(nodeModulesDir, "dist"),
          );
        }

        // Copy content directory for selectors.json
        const contentDir = resolve(distDir, "src/content");
        if (!existsSync(resolve(distDir, "src"))) {
          mkdirSync(resolve(distDir, "src"), { recursive: true });
        }
        if (!existsSync(contentDir)) {
          mkdirSync(contentDir, { recursive: true });
        }
        // Copy only selectors.json file
        const selectorsFile = resolve(__dirname, "src/content/selectors.json");
        if (existsSync(selectorsFile)) {
          copyFileSync(selectorsFile, resolve(contentDir, "selectors.json"));
        }

        // Copy manifest.json to dist
        copyFileSync(
          resolve(__dirname, "manifest.json"),
          resolve(distDir, "manifest.json"),
        );

        console.log(
          "Background script, models, ONNX Runtime, and manifest copied to dist",
        );
      },
    },
  ],
  build: {
    rollupOptions: {
      input: {
        main: resolve(__dirname, "index.html"),
        popup: resolve(__dirname, "popup.html"),
      },
    },
  },
});
