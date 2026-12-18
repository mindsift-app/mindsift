// PDF preview of attached files (features/workspace/PdfPreview.tsx). pdf.js (about 1.7 MB with its worker)
// is loaded only when a note shows a PDF, by a dynamic import, and never precached by the service worker
// (vite.config.ts). It draws the pages onto canvases and nothing else: no annotation or form layer, no
// links, no XFA, and the scripting sandbox is never loaded, so nothing in a PDF runs. The worker comes
// from the app's own bundle (CSP worker-src 'self'); one worker serves every document.
import type { PDFDocumentProxy } from 'pdfjs-dist';
import { attachmentBytes } from './media';

/** PDFs up to this size get their first page drawn in the tile by themselves; larger ones on a tap */
export const PDF_AUTO_BYTES = 15 * 1024 * 1024;

type PdfJs = typeof import('pdfjs-dist');

let loading: Promise<PdfJs> | null = null;

function loadPdfJs(): Promise<PdfJs> {
  if (!loading) {
    loading = Promise.all([import('pdfjs-dist'), import('pdfjs-dist/build/pdf.worker.min.mjs?url')]).then(([pdfjs, worker]) => {
      // A module worker of the same origin (no blob: URL); handed to every document as its port
      pdfjs.GlobalWorkerOptions.workerPort = new Worker(worker.default, { type: 'module', name: 'pdf.js' });
      return pdfjs;
    });
    loading.catch(() => {
      loading = null; // try again next time (e.g. was offline)
    });
  }
  return loading;
}

/** Why a PDF has no preview: protected by a password, or it could not be read */
export type PdfError = 'password' | 'broken';

export class PdfOpenError extends Error {
  constructor(public readonly reason: PdfError | 'unavailable') {
    super(reason);
  }
}

/** Loads an attached PDF (with the access of its download) and opens it. The caller destroys it. */
export async function openAttachedPdf(mediaId: string): Promise<PDFDocumentProxy> {
  const [pdfjs, data] = await Promise.all([
    loadPdfJs(),
    attachmentBytes(mediaId).catch(() => {
      throw new PdfOpenError('unavailable');
    }),
  ]);
  // Only what draws the pages: no XFA forms, the worker fetches nothing (no fonts, cMaps or decoders from
  // other addresses; fonts a PDF does not embed come from the system). pdf.js 6 has no eval left
  // (the isEvalSupported option is gone).
  const task = pdfjs.getDocument({ data, enableXfa: false, useWorkerFetch: false });
  try {
    return await task.promise;
  } catch (err) {
    void task.destroy();
    throw new PdfOpenError(err instanceof pdfjs.PasswordException ? 'password' : 'broken');
  }
}

/** Draws page `no` (1-based) of doc onto canvas, `width` CSS pixels wide, sharp on the screen's pixels.
 *  Returns the page's height in CSS pixels at that width. Cancelled through signal (a newer zoom). */
export async function drawPdfPage(doc: PDFDocumentProxy, no: number, canvas: HTMLCanvasElement, width: number, signal?: AbortSignal): Promise<number> {
  const page = await doc.getPage(no);
  const base = page.getViewport({ scale: 1 });
  const scale = width / base.width;
  // Sharp on high-density screens, but at most about 16 megapixels per canvas (Safari's limit)
  const ratio = Math.min(window.devicePixelRatio || 1, Math.sqrt(16e6 / (base.width * scale * base.height * scale)));
  const viewport = page.getViewport({ scale: scale * ratio });
  canvas.width = Math.floor(viewport.width);
  canvas.height = Math.floor(viewport.height);
  const task = page.render({ canvas, viewport });
  const cancel = () => task.cancel();
  signal?.addEventListener('abort', cancel);
  try {
    await task.promise;
  } finally {
    signal?.removeEventListener('abort', cancel);
  }
  return base.height * scale;
}

/** Closes a document opened with openAttachedPdf (pdf.js 6 destroys it through its loading task) */
export function closePdf(doc: PDFDocumentProxy | null | undefined): void {
  void doc?.loadingTask.destroy();
}

/** Width and height of page `no` at scale 1 (in PDF points) */
export async function pdfPageSize(doc: PDFDocumentProxy, no: number): Promise<{ width: number; height: number }> {
  const page = await doc.getPage(no);
  const vp = page.getViewport({ scale: 1 });
  return { width: vp.width, height: vp.height };
}
