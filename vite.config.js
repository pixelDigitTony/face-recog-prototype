import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';
import { sfaceAssets } from './scripts/sface-assets.mjs';

export default defineConfig({
  plugins: [react(), sfaceAssets()],
  optimizeDeps: { include: ['onnxruntime-web/wasm'] },
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  worker: { format: 'es' },
  test: { include: ['tests/unit/**/*.test.js'] },
});
