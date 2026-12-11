import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    // PWA: permite "instalar" o sistema no celular (ícone na tela inicial, tela cheia)
    // e guarda o "esqueleto" do app em cache. Os dados da API nunca são guardados:
    // pedidos e pagamentos sempre vêm do servidor.
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icons/favicon-64.png', 'icons/apple-touch-icon.png'],
      manifest: {
        id: '/',
        name: 'Tem Na Festa - Gestão de Pedidos',
        short_name: 'Tem Na Festa',
        description: 'Pedidos, clientes e produtos da confeitaria Tem Na Festa.',
        lang: 'pt-BR',
        start_url: '/visao-geral',
        scope: '/',
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#FFFBF2',
        theme_color: '#422f24',
        icons: [
          { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: '/icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
        shortcuts: [
          { name: 'Novo pedido', url: '/novo-pedido', icons: [{ src: '/icons/icon-192.png', sizes: '192x192' }] },
          { name: 'Pedidos', url: '/pedidos', icons: [{ src: '/icons/icon-192.png', sizes: '192x192' }] },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,png,svg,ico,woff2}'],
        maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
        navigateFallback: '/index.html',
        navigateFallbackDenylist: [/^\/api\//],
        cleanupOutdatedCaches: true,
        runtimeCaching: [
          {
            urlPattern: ({ url }) => url.pathname.startsWith('/api/'),
            handler: 'NetworkOnly',
          },
          {
            // Ícones (ionicons) e fontes vêm de CDN: guarda para abrir rápido e sem rede.
            urlPattern: ({ url }) => ['unpkg.com', 'fonts.googleapis.com', 'fonts.gstatic.com'].includes(url.hostname),
            handler: 'StaleWhileRevalidate',
            options: {
              cacheName: 'cdn',
              expiration: { maxEntries: 200, maxAgeSeconds: 60 * 60 * 24 * 30 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
        ],
      },
    }),
  ],
})
