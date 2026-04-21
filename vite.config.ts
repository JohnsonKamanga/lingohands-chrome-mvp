import { defineConfig } from 'vite';
import { crx } from '@crxjs/vite-plugin';
import react from '@vitejs/plugin-react';
import manifest from './manifest.json' with { type: 'json' };

export default defineConfig({
  plugins: [react(), crx({ manifest })],
  worker: { 
    format: 'es' 
  },
  optimizeDeps: {
    exclude: ['@mediapipe/tasks-vision', 'onnxruntime-web'],
  },
  build: {
    target: 'es2022',
    rollupOptions: {
      input: {
        popup: 'src/ui/popup/index.html',
        options: 'src/ui/options/index.html',
        installer: 'src/ui/installer/index.html',
        offscreen: 'src/ui/offscreen/keep-alive.html',
        avatar_test: 'avatar-test.html',
      },
      output: {}
    },
    chunkSizeWarningLimit: 1000,
  },
});
