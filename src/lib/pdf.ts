// Thin wrapper around pdf.js: load a PDF from a file and render pages to canvases.
// pdf.js is imported lazily so it only loads when a PDF is opened.
import type { FileRef } from './sources/folder';
import type { PDFDocumentProxy, RenderTask } from 'pdfjs-dist';
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

export type PdfDoc = PDFDocumentProxy;

let lib: Promise<typeof import('pdfjs-dist')> | null = null;

function pdfjs() {
  lib ??= import('pdfjs-dist').then((m) => {
    m.GlobalWorkerOptions.workerSrc = workerUrl;
    return m;
  });
  return lib;
}

export async function openPdf(file: FileRef): Promise<PdfDoc> {
  const { getDocument } = await pdfjs();
  const data = new Uint8Array(await (await file.getFile()).arrayBuffer());
  // Runtime files copied to public/pdfjs/ by vite.config.ts; relative to the page so a sub-path works.
  const base = new URL('pdfjs/', document.baseURI).href;
  return getDocument({ data, standardFontDataUrl: `${base}standard_fonts/`, wasmUrl: `${base}wasm/` }).promise;
}

/** Page size in CSS pixels at scale 1 (1 pt = 1 px). */
export async function pageSize(doc: PdfDoc, page: number): Promise<{ width: number; height: number }> {
  const p = await doc.getPage(page);
  const vp = p.getViewport({ scale: 1 });
  return { width: vp.width, height: vp.height };
}

/**
 * Renders `page` (1-based) into `canvas` so that it is `cssWidth` CSS pixels wide,
 * sharp on high-density screens. Returns a cancel function.
 */
export function renderPage(doc: PdfDoc, page: number, canvas: HTMLCanvasElement, cssWidth: number): () => void {
  let task: RenderTask | null = null;
  let cancelled = false;
  void doc.getPage(page).then((p) => {
    if (cancelled) return;
    const base = p.getViewport({ scale: 1 });
    const scale = cssWidth / base.width;
    const dpr = window.devicePixelRatio || 1;
    const vp = p.getViewport({ scale: scale * dpr });
    canvas.width = Math.floor(vp.width);
    canvas.height = Math.floor(vp.height);
    canvas.style.width = `${Math.floor(cssWidth)}px`;
    canvas.style.height = `${Math.floor(vp.height / dpr)}px`;
    task = p.render({ canvas, viewport: vp });
    task.promise.catch(() => {
      /* cancelled or failed: the next render replaces it */
    });
  });
  return () => {
    cancelled = true;
    task?.cancel();
  };
}
