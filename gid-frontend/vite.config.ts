import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export default defineConfig({
  plugins: [react()],
  resolve: { alias: { '@': path.resolve(path.dirname(fileURLToPath(import.meta.url)), 'src') } },
  // Avec VITE_API_URL=/api, le serveur de dev relaie l'API : un seul port suffit pour
  // les appareils du réseau local (npm run dev -- --host), sans réglage CORS.
  server: {
    // Tunnel de démonstration (ngrok) : le domaine change à chaque session, d'où l'autorisation large.
    allowedHosts: ['.ngrok-free.dev', '.ngrok.io', '.ngrok.app'],
    proxy: { '/api': { target: 'http://127.0.0.1:8000', changeOrigin: true } },
  },
});
