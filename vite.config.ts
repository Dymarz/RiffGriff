/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import preact from '@preact/preset-vite';
import { alphaTab } from '@coderline/alphatab-vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  // Relative base so the build also works from a sub-path (e.g. GitHub Pages).
  base: './',
  plugins: [
    preact(),
    alphaTab(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icon.svg'],
      manifest: {
        name: 'Riff ’n’ Griff',
        short_name: 'Riff ’n’ Griff',
        description: 'Organize your own tabs and practice with them.',
        lang: 'en',
        theme_color: '#ffffff',
        background_color: '#ffffff',
        display: 'standalone',
        icons: [{ src: 'icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' }],
      },
      workbox: {
        // Soundfont (~1.3 MB) and the alphaTab bundle must be cached for offline use.
        globPatterns: ['**/*.{js,mjs,css,html,svg,woff,woff2,otf,sf2}'],
        // Only the woff2 font and the sf2 soundfont are actually loaded by alphaTab.
        globIgnores: ['font/Bravura.{svg,eot,otf,woff}', 'soundfont/sonivox.sf3'],
        maximumFileSizeToCacheInBytes: 8 * 1024 * 1024,
      },
    }),
  ],
  build: {
    chunkSizeWarningLimit: 1500, // alphaTab itself is ~1.2 MB
  },
  test: {
    environment: 'node',
  },
});
