import path from 'node:path';
import { fileURLToPath } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const webviewSdkDir = path.resolve(__dirname, '../../../packages/webview/src');

export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, 'src'),
      '@dalamud-dr/webview/react': path.join(webviewSdkDir, 'react.ts'),
      '@dalamud-dr/webview': path.join(webviewSdkDir, 'core.ts'),
    },
  },
  build: {
    outDir: '../UIRoot',
    emptyOutDir: true,
    sourcemap: false,
  },
});
