import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import basicSsl from '@vitejs/plugin-basic-ssl';

// Vite configuration for RailFood.
//   npm run dev        -> http://localhost:5173  (and http://YOUR-PC-IP:5173 on your Wi-Fi)
//   npm run dev:https  -> https://YOUR-PC-IP:5173 (needed for the in-app camera scanner on a phone)
export default defineConfig(({ mode }) => ({
  plugins: [react(), ...(mode === 'https' ? [basicSsl()] : [])],
  server: {
    port: 5173,
    host: true, // lets phones on the same Wi-Fi open the app via your PC's IP address
  },
  preview: {
    port: 4173,
    host: true,
  },
  build: {
    chunkSizeWarningLimit: 1500,
  },
}));
