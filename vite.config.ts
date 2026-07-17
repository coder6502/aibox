import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  server: {
    port: 5173,
    proxy: {
      // In local dev, `vercel dev` serves /api on its own port.
      // Point this at that port if you run frontend and functions separately.
      '/api': 'http://localhost:3000',
    },
  },
});
