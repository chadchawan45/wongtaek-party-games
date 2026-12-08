import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { roomServerPlugin } from './server/viteRoomPlugin.ts';

export default defineConfig({
  plugins: [react(), roomServerPlugin()],
  server: {
    host: true,
  },
  preview: {
    host: true,
  },
});
