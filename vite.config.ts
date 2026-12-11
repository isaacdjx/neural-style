import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { fileURLToPath, URL } from 'node:url'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

/** 项目站：https://isaacdjx.github.io/neural-style/ 。`vite dev` 仍用根路径。 */
const pagesBase = '/neural-style/'

export default defineConfig(({ command }) => {
  const base = command === 'build' ? pagesBase : '/'
  return {
    base,
    plugins: [
      react(),
      tailwindcss(),
      VitePWA({
        registerType: 'autoUpdate',
        includeAssets: ['favicon.svg', 'pwa-192.png', 'pwa-512.png'],
        scope: base,
        manifest: {
          name: '副本工坊',
          short_name: '副本工坊',
          description: '本地优先的副本流互动小说工作台',
          lang: 'zh-CN',
          theme_color: '#241c16',
          background_color: '#1a1511',
          display: 'standalone',
          start_url: base,
          scope: base,
          icons: [
            {
              src: `${base}pwa-192.png`,
              sizes: '192x192',
              type: 'image/png',
            },
            {
              src: `${base}pwa-512.png`,
              sizes: '512x512',
              type: 'image/png',
            },
            {
              src: `${base}pwa-512.png`,
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
          ],
        },
        workbox: {
          navigateFallback: `${base}index.html`,
        },
      }),
    ],
    resolve: {
      alias: {
        '@': fileURLToPath(new URL('./src', import.meta.url)),
      },
    },
  }
})
