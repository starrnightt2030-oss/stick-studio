import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { resolve } from 'node:path';

/** سياسة الأمان بتتحط في نسخة البناء بس (في التطوير Vite محتاج سكريبتات inline). */
const csp: Plugin = {
  name: 'csp', apply: 'build',
  transformIndexHtml: (html) => html.replace('<head>', `<head>\n<meta http-equiv="Content-Security-Policy" content="default-src 'self'; img-src 'self' data: blob: studio-file:; media-src 'self' data: blob: studio-file:; connect-src 'self' studio-file:; style-src 'self' 'unsafe-inline'; font-src 'self' data:; script-src 'self'">`),
};

export default defineConfig({
  base: './',
  plugins: [react(), csp],
  resolve: { alias: { '@': resolve(__dirname, 'src') } },
  build: {
    outDir: 'dist',
    chunkSizeWarningLimit: 900,
    rollupOptions: {
      input: { index: resolve(__dirname, 'index.html'), render: resolve(__dirname, 'render.html') },
    },
  },
  server: { port: 5173, strictPort: true },
});
