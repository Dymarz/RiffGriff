/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import preact from '@preact/preset-vite';
import { alphaTab } from '@coderline/alphatab-vite';
import { VitePWA } from 'vite-plugin-pwa';
import { cpSync, mkdirSync, readFileSync } from 'node:fs';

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

/**
 * Third-party software shipped with the app, for licenses.txt (linked from the Imprint page).
 * Keep in sync with dependencies, fonts and the pdf.js files above; Info.tsx (Imprint) shows a short version.
 */
const THIRD_PARTY: { name: string; url: string; license: string; files: string[] }[] = [
  { name: 'alphaTab', url: 'https://github.com/CoderLine/alphaTab', license: 'MPL-2.0', files: ['node_modules/@coderline/alphatab/LICENSE'] },
  { name: 'Sonivox soundfont (shipped with alphaTab)', url: 'https://github.com/CoderLine/alphaTab', license: 'Apache-2.0', files: ['node_modules/@coderline/alphatab/dist/soundfont/LICENSE'] },
  { name: 'GeneralUser GS soundfont: guitars (cut and level-matched for Riff ’n’ Griff)', url: 'https://schristiancollins.com/generaluser.php', license: 'GeneralUser GS License v2.0', files: ['public/guitars/LICENSE.txt'] },
  { name: 'GeneralUser GS soundfont: metronome drums (cut and level-matched for Riff ’n’ Griff)', url: 'https://schristiancollins.com/generaluser.php', license: 'GeneralUser GS License v2.0', files: ['public/sounds/LICENSE.txt'] },
  { name: 'Bravura music font (shipped with alphaTab)', url: 'https://github.com/steinbergmedia/bravura', license: 'OFL-1.1', files: ['node_modules/@coderline/alphatab/dist/font/Bravura-OFL.txt'] },
  { name: 'PDF.js', url: 'https://github.com/mozilla/pdf.js', license: 'Apache-2.0', files: ['node_modules/pdfjs-dist/LICENSE'] },
  { name: 'PDF.js standard fonts: Foxit', url: 'https://pdfium.googlesource.com/pdfium', license: 'BSD-3-Clause', files: ['node_modules/pdfjs-dist/standard_fonts/LICENSE_FOXIT'] },
  { name: 'PDF.js standard fonts: Liberation', url: 'https://github.com/liberationfonts', license: 'OFL-1.1', files: ['node_modules/pdfjs-dist/standard_fonts/LICENSE_LIBERATION'] },
  { name: 'PDF.js decoder: JBIG2 (PDFium)', url: 'https://pdfium.googlesource.com/pdfium', license: 'BSD-3-Clause', files: ['node_modules/pdfjs-dist/wasm/LICENSE_JBIG2'] },
  { name: 'PDF.js decoder: OpenJPEG', url: 'https://github.com/uclouvain/openjpeg', license: 'BSD-2-Clause', files: ['node_modules/pdfjs-dist/wasm/LICENSE_OPENJPEG'] },
  { name: 'PDF.js colour management: QCMS', url: 'https://github.com/FirefoxGraphics/qcms', license: 'MIT', files: ['node_modules/pdfjs-dist/wasm/LICENSE_QCMS'] },
  { name: 'Preact', url: 'https://preactjs.com', license: 'MIT', files: ['node_modules/preact/LICENSE'] },
  { name: 'Preact Signals', url: 'https://github.com/preactjs/signals', license: 'MIT', files: ['node_modules/@preact/signals/LICENSE'] },
  { name: 'idb-keyval', url: 'https://github.com/jakearchibald/idb-keyval', license: 'Apache-2.0', files: ['node_modules/idb-keyval/LICENCE'] },
  { name: 'Workbox (service worker)', url: 'https://github.com/GoogleChrome/workbox', license: 'MIT', files: ['node_modules/workbox-core/LICENSE'] },
  { name: 'Young Serif', url: 'https://github.com/noirblancrouge/YoungSerif', license: 'OFL-1.1', files: ['src/assets/fonts/licenses/young-serif.txt'] },
  { name: 'Figtree', url: 'https://github.com/erikdkennedy/figtree', license: 'OFL-1.1', files: ['src/assets/fonts/licenses/figtree.txt'] },
  { name: 'Yellowtail', url: 'https://fonts.google.com/specimen/Yellowtail', license: 'Apache-2.0', files: ['src/assets/fonts/licenses/yellowtail.txt'] },
  { name: 'Oswald', url: 'https://github.com/googlefonts/OswaldFont', license: 'OFL-1.1', files: ['src/assets/fonts/licenses/oswald.txt'] },
  { name: 'Barlow', url: 'https://github.com/jpt/barlow', license: 'OFL-1.1', files: ['src/assets/fonts/licenses/barlow.txt'] },
];

/** Writes licenses.txt with the full license text of every third-party part in the build. */
function licensesFile() {
  return {
    name: 'riffgriff-licenses',
    generateBundle(this: { emitFile(f: { type: 'asset'; fileName: string; source: string }): void }) {
      const rule = '='.repeat(78);
      const parts = THIRD_PARTY.map(
        (t) => `${rule}\n${t.name} (${t.license})\n${t.url}\n${rule}\n\n${t.files.map((f) => readFileSync(f, 'utf8').trim()).join('\n\n')}\n`,
      );
      const rule2 = '='.repeat(78);
      const own = `${rule2}\nRiff ’n’ Griff (AGPL-3.0)\nhttps://github.com/Dymarz/RiffGriff\n${rule2}\n\n${readFileSync('LICENSE', 'utf8').trim()}\n`;
      const head = 'Riff ’n’ Griff itself is licensed under the AGPL-3.0 (first text below). It includes the following third-party software and fonts.\n\n';
      this.emitFile({ type: 'asset', fileName: 'licenses.txt', source: head + [own, ...parts].join('\n') });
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
    licensesFile(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icon.svg'],
      manifest: {
        name: 'Riff ’n’ Griff',
        short_name: 'Riff ’n’ Griff',
        description: 'Your own tabs and sheet music, with a clear plan for learning them.',
        lang: 'en',
        theme_color: '#4d1c19',
        background_color: '#161514',
        display: 'standalone',
        // PNGs for Android's install prompt and home screen (scripts/social/social_images.py).
        icons: [
          { src: 'icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' },
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
        ],
      },
      workbox: {
        // Soundfont (~1.3 MB) and the alphaTab bundle must be cached for offline use.
        // pdfjs/: fonts (.pfb, .ttf) and decoders (.wasm) for PDFs. screenshots/: start page tour (.webp).
        // demo/: the built-in demo (~180 KB), so it also works offline and its files always match.
        globPatterns: ['demo/**/*', '**/*.{js,mjs,css,html,svg,webp,txt,woff,woff2,otf,sf2,pfb,ttf,wasm}'],
        // Only the woff2 font and the sf2 soundfont are actually loaded by alphaTab.
        // guitars/, sounds/: the GeneralUser guitar packs and metronome drums are fetched only when needed
        // (runtime cache below).
        globIgnores: ['font/Bravura.{svg,eot,otf,woff}', 'soundfont/sonivox.sf3', 'guitars/**', 'sounds/**'],
        runtimeCaching: [
          {
            urlPattern: ({ url }) => /\/guitars\/gu-\d+\.sf2$/.test(url.pathname),
            handler: 'CacheFirst',
            options: { cacheName: 'riffgriff-guitars', expiration: { maxEntries: 16 } },
          },
          {
            urlPattern: ({ url }) => /\/sounds\/clicks(\.sf2|\/[a-z]+\.wav)$/.test(url.pathname),
            handler: 'CacheFirst',
            options: { cacheName: 'riffgriff-clicks', expiration: { maxEntries: 24 } },
          },
        ],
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
