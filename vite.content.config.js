import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { resolve } from 'path'

// Configuration for building content script as IIFE
export default defineConfig({
  plugins: [react()],
  define: {
    'process.env.NODE_ENV': JSON.stringify('production'),
    'process.env': '{}'
  },
  build: {
    lib: {
      entry: resolve(__dirname, 'src/content/index.ts'),
      name: 'LingoHandsContent',
      fileName: 'content',
      formats: ['iife']
    },
    rollupOptions: {
      external: ['chrome'],
      output: {
        globals: {
          chrome: 'chrome'
        }
      }
    },
    outDir: 'dist',
    emptyOutDir: false
  }
})
