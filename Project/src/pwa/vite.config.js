import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      // Use our hand-written service worker; the plugin injects the
      // precache manifest (with correct hashed filenames) at build time.
      strategies: 'injectManifest',
      srcDir: 'src',
      filename: 'sw.js',

      // Prompt the user to refresh when a new SW version is waiting,
      // rather than silently auto-updating mid-shift.
      registerType: 'prompt',

      injectManifest: {
        // Asset types to include in the precache manifest
        globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2}'],
      },

      // Web App Manifest — enables "Add to Home Screen" on mobile
      manifest: {
        name: 'TicketBox Check-in PWA',
        short_name: 'TicketBox',
        description: 'Offline-capable ticket check-in for event staff',
        theme_color: '#1a1a1a',
        background_color: '#ffffff',
        display: 'standalone',
        orientation: 'portrait',
        start_url: '/',
        scope: '/',
        icons: [
          {
            src: '/icons/icon-192.png',
            sizes: '192x192',
            type: 'image/png',
          },
          {
            src: '/icons/icon-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any maskable',
          },
        ],
      },

      // Enable the virtual SW in dev mode for testing
      devOptions: {
        enabled: true,
        type: 'module',
      },
    }),
  ],
  server: {
    port: 3001,
    host: true,
  },
});
