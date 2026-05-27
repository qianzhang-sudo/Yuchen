import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import { fileURLToPath } from 'url';
import { uploadIconPlugin } from './vite/upload-icon-plugin.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  root: __dirname,
  base: './',
  plugins: [react(), uploadIconPlugin()],
  server: {
    port: 8080,
    strictPort: false, // 8080 被占用时自动尝试下一个可用端口
    host: true,
  },
});
