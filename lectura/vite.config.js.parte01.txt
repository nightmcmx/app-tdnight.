import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate', // Actualiza la app sola cuando hay cambios
      workbox: {
        globPatterns: ['**/*.{js,css,html,ico,png,svg}'] // Archivos que funcionarán offline
      },
      manifest: {
        name: 'Un Paso - TDAH',
        short_name: 'Un Paso',
        description: 'Herramientas de enfoque y minijuegos',
        theme_color: '#F7F4EC', // Color de fondo de tu app
        background_color: '#F7F4EC',
        display: 'standalone', // Oculta la barra de Safari, parece app nativa
        icons: [
          {
            src: '/icon-192x192.png',
            sizes: '192x192',
            type: 'image/png'
          },
          {
            src: '/icon-512x512.png',
            sizes: '512x512',
            type: 'image/png'
          }
        ]
      }
    })
  ]
})