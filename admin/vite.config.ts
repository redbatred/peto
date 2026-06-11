import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Served at https://<host>/admin/ behind nginx; API calls go to the same
// origin's /api which nginx proxies to the Node backend.
export default defineConfig({
  plugins: [react()],
  base: process.env.VITE_BASE_PATH ?? '/admin/',
  server: {
    port: 5180,
    proxy: {
      '/api': 'http://localhost:4000',
      '/socket.io': { target: 'http://localhost:4000', ws: true },
    },
  },
  build: { outDir: 'dist', sourcemap: false },
});
