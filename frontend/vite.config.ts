import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    host: true,
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes('node_modules')) return undefined;
          if (id.includes('@elevenlabs') || id.includes('livekit')) {
            return 'vendor-voice';
          }
          if (
            id.includes('react-dom') ||
            id.includes('react-router') ||
            id.includes('/react/')
          ) {
            return 'vendor-react';
          }
          if (
            id.includes('@tanstack') ||
            id.includes('@dnd-kit') ||
            id.includes('socket.io-client') ||
            id.includes('zustand')
          ) {
            return 'vendor-app';
          }
          return undefined;
        },
      },
    },
  },
});
