import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { resolve } from 'node:path';

export default defineConfig({
  base: './',
  plugins: [react()],
  resolve: { alias: { '@': resolve(__dirname, 'src') } },
  build: {
    outDir: 'dist',
    rollupOptions: {
      input: { index: resolve(__dirname, 'index.html'), render: resolve(__dirname, 'render.html') },
    },
  },
  server: { port: 5173, strictPort: true },
});
