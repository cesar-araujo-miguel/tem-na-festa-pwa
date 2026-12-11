import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import { cpSync, existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

// Os ícones (ionicons) vinham do unpkg.com: sem internet boa, o menu e os botões
// ficavam sem ícone. Agora a mesma distribuição é copiada do node_modules para
// public/ionicons (fora do Git) e servida pelo próprio sistema.
function ioniconsLocal() {
  const origem = fileURLToPath(new URL('./node_modules/ionicons/dist/ionicons', import.meta.url))
  const destino = fileURLToPath(new URL('./public/ionicons', import.meta.url))
  const copiar = () => { if (existsSync(origem)) cpSync(origem, destino, { recursive: true }) }
  return { name: 'ionicons-local', buildStart: copiar, configureServer: copiar }
}

// https://vite.dev/config/
// `--mode app` gera o build do app Android (Capacitor): sem service worker do
// PWA (o app já tem tudo dentro dele) e com a API local em SQLite (VITE_MODO=app).
export default defineConfig(({ mode }) => ({
  define: mode === 'app' ? { 'import.meta.env.VITE_MODO': JSON.stringify('app') } : {},
  test: {
    environment: 'node',
    include: ['src/**/*.test.js'],
  },
  plugins: [
    ioniconsLocal(),
    react(),
    // PWA: permite "instalar" o sistema no celular (ícone na tela inicial, tela cheia)
    // e guarda o "esqueleto" do app em cache. Os dados da API nunca são guardados:
    // pedidos e pagamentos sempre vêm do servidor.
    VitePWA({
      disable: mode === 'app',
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
        globPatterns: ['**/*.{js,css,html,png,svg,ico,woff,woff2}'],
        // ~1.300 SVGs de ícones: entram no cache conforme são usados (regra abaixo).
        globIgnores: ['ionicons/svg/**'],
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
            urlPattern: ({ url }) => url.pathname.startsWith('/ionicons/'),
            handler: 'CacheFirst',
            options: { cacheName: 'icones', expiration: { maxEntries: 300 } },
          },
        ],
      },
    }),
  ],
}))
