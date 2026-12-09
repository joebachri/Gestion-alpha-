import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'node:fs';
import path from 'path';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig(() => {
  const rootPkg = JSON.parse(fs.readFileSync(path.resolve(__dirname, 'package.json'), 'utf8')) as {
    version?: string;
  };
  const resolvedAppVersion = (process.env.APP_VERSION || rootPkg.version || '1.0.0').trim();
  const rawAppUrl = (process.env.APP_URL || '').trim().replace(/\/+$/, '');
  const defaultPublicAppUrl = rawAppUrl
    ? rawAppUrl.replace(/^(https?:\/\/)ais-dev-/i, '$1ais-pre-')
    : '';

  const rawBase = (process.env.VITE_BASE_PATH || '/').trim();
  const base = rawBase.endsWith('/') ? rawBase : `${rawBase}/`;

  return {
    base,
    plugins: [
      react(),
      tailwindcss(),
      VitePWA({
        registerType: 'prompt',
        includeAssets: [
          'app-icon.svg',
          'app-icon-192.png',
          'apple-touch-icon.png',
          'pwa-192x192.png',
          'pwa-512x512.png',
          'pwa-maskable-512x512.png',
        ],
        manifest: {
          id: base,
          name: 'Gestion Antiquités',
          short_name: 'Antiquités',
          description:
            'Gestion de boutique d’antiquités : inventaire photo codifié, caisse POS, QR codes, clients, fournisseurs et export Excel.',
          theme_color: '#115E3B',
          background_color: '#F7FAF8',
          display: 'standalone',
          orientation: 'any',
          start_url: base,
          scope: base,
          icons: [
            {
              src: 'pwa-192x192.png',
              sizes: '192x192',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: 'pwa-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: 'pwa-maskable-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
          ],
        },
        workbox: {
          globPatterns: ['**/*.{js,css,html,ico,png,svg,woff,woff2}'],
          maximumFileSizeToCacheInBytes: 6 * 1024 * 1024,
          navigateFallbackDenylist: [/^\/api\//, /^\/guide-utilisateur\//],
          runtimeCaching: [
            {
              urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'google-fonts-cache',
                expiration: {
                  maxEntries: 10,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
            {
              urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'gstatic-fonts-cache',
                expiration: {
                  maxEntries: 10,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
          ],
        },
        devOptions: {
          enabled: true,
          type: 'module',
        },
      }),
    ],
    define: {
      __DEFAULT_PUBLIC_APP_URL__: JSON.stringify(defaultPublicAppUrl),
      __VENDOR_RECOVERY_PUBLIC_KEY__: JSON.stringify(
        (process.env.VENDOR_RECOVERY_PUBLIC_KEY || '').trim()
      ),
      __DEFAULT_APP_EDITION__: JSON.stringify(
        (process.env.APP_EDITION_LABEL || 'ALPHA').trim()
      ),
      __DEFAULT_TRIAL_DAYS__: JSON.stringify(
        (process.env.LICENSE_TRIAL_DAYS || '7').trim()
      ),
      __DEFAULT_LICENSE_REMOTE_URL__: JSON.stringify(
        (process.env.LICENSE_REMOTE_URL || '').trim()
      ),
      __APP_VERSION__: JSON.stringify(resolvedAppVersion),
      __ANDROID_VERSION_CODE__: JSON.stringify(
        (process.env.ANDROID_VERSION_CODE || '0').trim()
      ),
      __UPDATE_MANIFEST_URL__: JSON.stringify(
        (process.env.UPDATE_MANIFEST_URL || '').trim()
      ),
    },
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      allowedHosts: true as const,
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
