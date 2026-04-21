import { defineConfig } from 'vite';
import { crx } from '@crxjs/vite-plugin';
import react from '@vitejs/plugin-react';
import { viteStaticCopy } from 'vite-plugin-static-copy';
import manifest from './manifest.json' assert { type: 'json' };

export default defineConfig({
  plugins: [
    react(), 
    crx({ manifest }),
    viteStaticCopy({
      targets: [
        {
          src: 'src/models/manifest.json',
          dest: 'models'
        },
        {
          src: 'src/models/slr_wlasl2000_int8.onnx',
          dest: 'models'
        },
        {
          src: 'src/models/moonshine_tiny_int8_encoder.onnx',
          dest: 'models'
        },
        {
          src: 'src/models/moonshine_tiny_int8_decoder.onnx',
          dest: 'models'
        },
        {
          src: 'src/models/mediapipe_holistic.task',
          dest: 'models'
        }
      ]
    })
  ],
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
  assetsInclude: ['**/*.onnx', '**/*.task'],
});
