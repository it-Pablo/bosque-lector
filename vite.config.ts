import { defineConfig } from 'vite';

// assets/ is the public folder: everything in it is copied as-is to dist/ and served from "/".
// base './' keeps every URL relative, so the build also works from file:// inside Tauri/Electron.
export default defineConfig({
  base: './',
  publicDir: 'assets',
  // the Tauri project (and its Rust build output) is not part of the web app
  server: { port: 5173, strictPort: true, open: false, watch: { ignored: ['**/src-tauri/**'] } },
  build: { outDir: 'dist', assetsInlineLimit: 0, target: 'es2022' },
});
