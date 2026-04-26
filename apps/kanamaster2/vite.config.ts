import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

// https://vite.dev/config/
export default defineConfig({
  base: '/KanaMaster2/',
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['audio/**/*.mp3'],
      manifest: {
        name: 'KanaMaster v2',
        short_name: 'KanaMaster',
        description: 'Offline Cloud Synergy Engine for learning Japanese Kana',
        theme_color: '#4f46e5',
      },
      workbox: {
        runtimeCaching: [
          {
            urlPattern: /^\/audio\/.*\.mp3$/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'audio-cache',
              expiration: {
                maxEntries: 500,
                maxAgeSeconds: 60 * 60 * 24 * 365 // 1 year
              },
              cacheableResponse: {
                statuses: [0, 200]
              }
            }
          }
        ]
      }
    })
  ],
  build: {
    rollupOptions: {
      input: {
        main: './index.html',
        practice: './practice.html',
      },
    },
  },
})
