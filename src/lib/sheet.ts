// Sheet music without a player: PDFs (via pdf.js) and photos/scans (JPG, PNG, …) behind one
// interface, so the sheet view can show both the same way.
import type { FileRef } from './sources/folder';
import { isPdfFile } from './library';
import { openPdf, renderPage } from './pdf';

export interface SheetDoc {
  readonly kind: 'pdf' | 'image';
  readonly numPages: number;
  /** Size of a page at 100 % zoom, in CSS px. */
  pageSize(page: number): Promise<{ width: number; height: number }>;
  /** Draws `page` (1-based) `cssWidth` CSS px wide, sharp on high-density screens. Returns a cancel function. */
  render(page: number, canvas: HTMLCanvasElement, cssWidth: number): () => void;
  destroy(): void;
}

/** Photos are shown at the width of an A4 page (595 pt) at 100 %, like a PDF page. */
export const IMAGE_BASE_WIDTH = 595;

/** Opens a PDF, or photos (one per page) — `files` has one entry except for a photo folder. */
export async function openSheet(files: FileRef[], path: string): Promise<SheetDoc> {
  if (isPdfFile(path)) {
    const doc = await openPdf(files[0]);
    return {
      kind: 'pdf',
      numPages: doc.numPages,
      async pageSize(page) {
        const vp = (await doc.getPage(page)).getViewport({ scale: 1 });
        return { width: vp.width, height: vp.height };
      },
      render: (page, canvas, cssWidth) => renderPage(doc, page, canvas, cssWidth),
      destroy: () => void doc.loadingTask.destroy(),
    };
  }
  // Phone photos carry their rotation in EXIF; 'from-image' applies it.
  const bitmaps = await Promise.all(
    files.map(async (h) => createImageBitmap(await h.getFile(), { imageOrientation: 'from-image' })),
  );
  return {
    kind: 'image',
    numPages: bitmaps.length,
    pageSize: async (page) => {
      const b = bitmaps[page - 1] ?? bitmaps[0];
      return { width: IMAGE_BASE_WIDTH, height: (IMAGE_BASE_WIDTH * b.height) / b.width };
    },
    render(page, canvas, cssWidth) {
      const bitmap = bitmaps[page - 1];
      if (!bitmap) return () => {};
      const dpr = window.devicePixelRatio || 1;
      const cssHeight = (cssWidth * bitmap.height) / bitmap.width;
      canvas.width = Math.max(1, Math.round(cssWidth * dpr));
      canvas.height = Math.max(1, Math.round(cssHeight * dpr));
      canvas.style.width = `${Math.floor(cssWidth)}px`;
      canvas.style.height = `${Math.floor(cssHeight)}px`;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      }
      return () => {};
    },
    destroy: () => bitmaps.forEach((b) => b.close()),
  };
}
