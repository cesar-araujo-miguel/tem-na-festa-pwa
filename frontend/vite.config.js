import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import { cpSync, existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import process from 'node:process'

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
// `--mode pages` gera a mesma versão offline (API local em SQLite, agora guardada
// no navegador) como PWA para o GitHub Pages, que serve o site num subcaminho
// (BASE_PATH, ex.: /tem-na-festa-pwa/). É o caminho para usar no iPhone.
export default defineConfig(({ mode }) => {
  const offline = mode === 'app' || mode === 'pages'
  const base = mode === 'pages' ? normalizarBase(process.env.BASE_PATH ?? '/tem-na-festa-pwa/') : '/'
  return {
    base,
    define: offline ? { 'import.meta.env.VITE_MODO': JSON.stringify('app') } : {},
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
        // No app Android não há service worker; no modo pages ele é o que deixa
        // o sistema abrir sem internet no iPhone.
        disable: mode === 'app',
        registerType: 'autoUpdate',
        includeAssets: ['icons/favicon-64.png', 'icons/apple-touch-icon.png'],
        manifest: {
          id: base,
          name: 'Tem Na Festa - Gestão de Pedidos',
          short_name: 'Tem Na Festa',
          description: 'Pedidos, clientes e produtos da confeitaria Tem Na Festa.',
          lang: 'pt-BR',
          start_url: `${base}visao-geral`,
          scope: base,
          display: 'standalone',
          orientation: 'portrait',
          background_color: '#FFFBF2',
          theme_color: '#422f24',
          icons: [
            { src: `${base}icons/icon-192.png`, sizes: '192x192', type: 'image/png' },
            { src: `${base}icons/icon-512.png`, sizes: '512x512', type: 'image/png' },
            { src: `${base}icons/maskable-512.png`, sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          ],
          shortcuts: [
            { name: 'Novo pedido', url: `${base}novo-pedido`, icons: [{ src: `${base}icons/icon-192.png`, sizes: '192x192' }] },
            { name: 'Pedidos', url: `${base}pedidos`, icons: [{ src: `${base}icons/icon-192.png`, sizes: '192x192' }] },
          ],
        },
        workbox: {
          // wasm: o SQLite (sql.js) da versão offline precisa abrir sem internet.
          globPatterns: ['**/*.{js,css,html,png,svg,ico,woff,woff2,wasm}'],
          // ~1.300 SVGs de ícones: entram no cache conforme são usados (regra abaixo).
          globIgnores: ['ionicons/svg/**'],
          maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
          navigateFallback: `${base}index.html`,
          navigateFallbackDenylist: [/^\/api\//],
          cleanupOutdatedCaches: true,
          runtimeCaching: [
            {
              urlPattern: ({ url }) => url.pathname.startsWith('/api/'),
              handler: 'NetworkOnly',
            },
            {
              urlPattern: ({ url }) => url.pathname.startsWith(`${base}ionicons/`),
              handler: 'CacheFirst',
              options: { cacheName: 'icones', expiration: { maxEntries: 300 } },
            },
          ],
        },
      }),
    ],
  }
})

// Garante "/" no começo e no fim do subcaminho do GitHub Pages.
function normalizarBase(caminho) {
  const limpo = caminho.replace(/^\/+|\/+$/g, '')
  return limpo ? `/${limpo}/` : '/'
}
