import { fileURLToPath, URL } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import { loadEnv } from 'vite'
import { defineConfig, type ViteUserConfig } from 'vitest/config'
import vercel from './vercel.json' with { type: 'json' }
import { checkBuildEnv, previewHeaders } from './scripts/build-env.ts'

const config = {
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      // Ask before updating: an automatic reload could wipe a half-filled expense form.
      registerType: 'prompt',
      includeAssets: ['favicon.svg', 'icons/apple-touch-icon.png'],
      manifest: {
        name: 'Split It',
        short_name: 'Split It',
        description: 'Split travel expenses with friends.',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#f1f0ed',
        theme_color: '#100f0d',
        icons: [
          { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: '/icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // The app shell: code, styles, icons and the Latin fonts the English UI needs.
        globPatterns: ['**/*.{js,css,html,svg,png}', 'assets/*-latin-*.woff2'],
        // Any page opened offline (or from the home screen) starts the cached app.
        navigateFallback: '/index.html',
        cleanupOutdatedCaches: true,
        // Only same-origin assets are handled. Supabase and exchange-rate requests are
        // deliberately NOT cached: private trip data must not linger in a cache, and stale
        // balances would mislead. Offline, screens show a clear "you're offline" message.
        runtimeCaching: [
          {
            // Other font subsets (e.g. Cyrillic names) load on demand and are then kept.
            urlPattern: ({ sameOrigin, url }) => sameOrigin && url.pathname.endsWith('.woff2'),
            handler: 'CacheFirst',
            options: { cacheName: 'fonts', expiration: { maxEntries: 20 } },
          },
        ],
      },
    }),
  ],
  resolve: {
    // `@/lib/supabase` instead of `../../../lib/supabase`
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  build: {
    rolldownOptions: {
      output: {
        // Libraries change rarely: separate chunks stay cached across app updates.
        codeSplitting: {
          groups: [
            { name: 'react', test: /node_modules[\\/](react|react-dom|react-router|scheduler)[\\/]/ },
            { name: 'supabase', test: /node_modules[\\/]@supabase[\\/]/ },
            { name: 'forms', test: /node_modules[\\/](zod|react-hook-form|@hookform)[\\/]/ },
            { name: 'query', test: /node_modules[\\/]@tanstack[\\/]/ },
          ],
        },
      },
    },
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    include: ['src/**/*.test.{ts,tsx}', 'scripts/**/*.test.ts'],
  },
} satisfies ViteUserConfig

// https://vite.dev/config/
export default defineConfig(({ command, mode }) => {
  if (command === 'build') {
    // Vercel sets VERCEL=1 during its builds; a deployed app must have Supabase configured.
    const problems = checkBuildEnv(loadEnv(mode, process.cwd(), 'VITE_'), { requireSupabase: !!process.env.VERCEL })
    if (problems.length > 0) throw new Error(`Build stopped:\n- ${problems.join('\n- ')}`)
  }
  // `npm run preview` sends the same security headers as production (see vercel.json).
  const { VITE_SUPABASE_URL } = loadEnv(mode, process.cwd(), 'VITE_')
  return { ...config, preview: { headers: previewHeaders(vercel, VITE_SUPABASE_URL) } }
})
