/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import preact from '@preact/preset-vite';
import { alphaTab } from '@coderline/alphatab-vite';
import { VitePWA } from 'vite-plugin-pwa';
import { cpSync, mkdirSync } from 'node:fs';

/**
 * Copies the pdf.js files it loads at runtime into public/pdfjs/ (gitignored):
 * standard fonts for PDFs that don't embed them, and the image decoders for scanned
 * sheet music (JBIG2, JPEG 2000) plus colour management.
 */
function pdfjsAssets() {
  return {
    name: 'riffgriff-pdfjs-assets',
    buildStart() {
      const from = 'node_modules/pdfjs-dist';
      mkdirSync('public/pdfjs/wasm', { recursive: true });
      cpSync(`${from}/standard_fonts`, 'public/pdfjs/standard_fonts', { recursive: true });
      for (const f of ['jbig2.wasm', 'openjpeg.wasm', 'qcms_bg.wasm', 'LICENSE_JBIG2', 'LICENSE_OPENJPEG', 'LICENSE_QCMS']) {
        cpSync(`${from}/wasm/${f}`, `public/pdfjs/wasm/${f}`);
      }
    },
  };
}

export default defineConfig({
  // Relative base so the build also works from a sub-path (e.g. GitHub Pages).
  base: './',
  plugins: [
    preact(),
    alphaTab(),
    pdfjsAssets(),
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
        // pdfjs/: fonts (.pfb, .ttf) and decoders (.wasm) for PDFs. screenshots/: start page tour (.webp).
        globPatterns: ['**/*.{js,mjs,css,html,svg,webp,woff,woff2,otf,sf2,pfb,ttf,wasm}'],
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
