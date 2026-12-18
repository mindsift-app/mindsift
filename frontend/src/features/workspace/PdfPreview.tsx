import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { Download, FileText, Maximize2, MoveHorizontal, ZoomIn, ZoomOut } from 'lucide-react';
import type { PDFDocumentProxy } from 'pdfjs-dist';
import { closePdf, drawPdfPage, openAttachedPdf, PDF_AUTO_BYTES, pdfPageSize, PdfOpenError } from '../../lib/pdf';
import { formatBytes } from '../../lib/download';
import { useCloseOnEscape } from '../../lib/useDismiss';
import { useScrollLock } from '../../lib/useScrollLock';
import { DialogHeader } from '../../components/BottomSheet';
import { Spinner } from '../../components/Spinner';

type Failure = 'password' | 'broken' | 'unavailable';

function failureOf(err: unknown): Failure {
  return err instanceof PdfOpenError ? err.reason : 'broken';
}

// Starts work once the element comes near the visible area (inside root, else the page); true from then on
// unless `leave` is set, then false again once it is far away (pages of the large view give back their canvas)
function useNearView(ref: React.RefObject<HTMLElement | null>, { root, leave = false }: { root?: HTMLElement | null; leave?: boolean } = {}) {
  const [near, setNear] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (typeof IntersectionObserver === 'undefined') {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- without the observer it shows at once
      setNear(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        const seen = entries.some((e) => e.isIntersecting);
        if (seen || leave) setNear(seen);
      },
      { root: root ?? null, rootMargin: '400px 0px' }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [ref, root, leave]);
  return near;
}

interface PdfPreviewProps {
  mediaId: string;
  name: string;
  /** Size of the file in bytes (from the preview API); larger than PDF_AUTO_BYTES loads on a tap */
  size: number;
  onDownload: () => void;
}

// The first page of an attached PDF under the tile's header (FileBlock.tsx), drawn by pdf.js once the tile
// comes into view; a click opens the large view to leaf through and zoom. The file is loaded like its
// download (same access on a public note, same virus check); a large one only when asked. Nothing in the
// PDF runs (lib/pdf.ts).
export const PdfPreview: React.FC<PdfPreviewProps> = ({ mediaId, name, size, onDownload }) => {
  const { t } = useTranslation('workspace');
  const boxRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const near = useNearView(boxRef);
  const [asked, setAsked] = useState(false);
  const [pages, setPages] = useState(0);
  const [failure, setFailure] = useState<Failure | null>(null);
  const [viewer, setViewer] = useState(false);
  const large = size > PDF_AUTO_BYTES;
  const load = near && (!large || asked);

  useEffect(() => {
    if (!load) return;
    let alive = true;
    let doc: PDFDocumentProxy | null = null;
    openAttachedPdf(mediaId)
      .then(async (d) => {
        doc = d;
        if (!alive) return;
        const canvas = canvasRef.current;
        // Inside the box's padding (px-3)
        const width = (boxRef.current?.clientWidth || 320) - 24;
        if (canvas) await drawPdfPage(d, 1, canvas, width);
        if (alive) setPages(d.numPages);
      })
      .catch((err) => alive && setFailure(failureOf(err)))
      // The canvas keeps the page; the document is not kept for it (the large view opens its own)
      .finally(() => closePdf(doc));
    return () => {
      alive = false;
    };
  }, [load, mediaId]);

  const ready = pages > 0;
  return (
    <div ref={boxRef} className="border-t border-border" data-pdf-preview={failure ?? (ready ? 'ready' : load ? 'loading' : 'idle')}>
      {failure ? (
        <p className="px-3 py-2 text-xs text-muted">{t(`pdf.${failure}`)}</p>
      ) : large && !asked ? (
        <button
          type="button"
          onClick={() => setAsked(true)}
          className="w-full h-11 px-3 flex items-center gap-2 text-xs text-muted hover:text-main"
          data-pdf-load
        >
          <FileText className="w-4 h-4 shrink-0" /> {t('pdf.load', { size: formatBytes(size) })}
        </button>
      ) : (
        <button
          type="button"
          onClick={() => ready && setViewer(true)}
          disabled={!ready}
          title={t('pdf.open')}
          aria-label={t('pdf.open')}
          className="relative block w-full h-56 px-3 pt-3 overflow-hidden enabled:cursor-zoom-in"
          data-pdf-open
        >
          {/* The top of the first page, fading out at the bottom like a folded text preview */}
          <canvas ref={canvasRef} className={`block w-full h-auto border border-border ${ready ? '' : 'invisible'}`} />
          {!ready && (
            <span className="absolute inset-0 flex items-center justify-center">
              <Spinner size="md" tone="muted" />
            </span>
          )}
          {ready && (
            <>
              <span
                className="absolute inset-x-0 bottom-0 h-12"
                style={{ backgroundImage: 'linear-gradient(to bottom, transparent, var(--bg-panel))' }}
                aria-hidden="true"
              />
              <span className="absolute bottom-2 right-2 flex items-center gap-1 px-2 h-6 rounded-btn bg-panel border border-border text-[11px] text-muted">
                <Maximize2 className="w-3 h-3" /> {t('pdf.pages', { count: pages })}
              </span>
            </>
          )}
        </button>
      )}
      {viewer && <PdfViewer mediaId={mediaId} name={name} onDownload={onDownload} onClose={() => setViewer(false)} />}
    </div>
  );
};

// Zoom steps of the large view, as parts of the width that fits the window
const ZOOMS = [0.5, 0.75, 1, 1.25, 1.5, 2, 3, 4];
// Pages are at most this wide at zoom 1 (a wide window would draw them huge), and keep this much room
const FIT_MAX = 1000;
const PAGE_GAP = 16;

interface PdfViewerProps {
  mediaId: string;
  name: string;
  onDownload: () => void;
  onClose: () => void;
}

// The large view: every page below the other, drawn only near the visible part (and given back far from
// it), zoom with the buttons, + and -, Ctrl and the mouse wheel or two fingers. Full screen on phones, a
// large window from sm on.
export const PdfViewer: React.FC<PdfViewerProps> = ({ mediaId, name, onDownload, onClose }) => {
  const { t } = useTranslation('workspace');
  const [doc, setDoc] = useState<PDFDocumentProxy | null>(null);
  const [failure, setFailure] = useState<Failure | null>(null);
  const [aspect, setAspect] = useState(1.414);
  const [zoom, setZoom] = useState(1);
  const [pinch, setPinch] = useState(1);
  const [fit, setFit] = useState(0);
  const [page, setPage] = useState(1);
  const [scroller, setScroller] = useState<HTMLDivElement | null>(null);
  useCloseOnEscape(onClose);
  useScrollLock();

  useEffect(() => {
    let alive = true;
    let opened: PDFDocumentProxy | null = null;
    openAttachedPdf(mediaId)
      .then(async (d) => {
        opened = d;
        const first = await pdfPageSize(d, 1);
        if (!alive) return closePdf(d);
        setAspect(first.height / first.width);
        setDoc(d);
      })
      .catch((err) => alive && setFailure(failureOf(err)));
    return () => {
      alive = false;
      closePdf(opened);
    };
  }, [mediaId]);

  // The width that fits the window, followed when the window changes
  useEffect(() => {
    if (!scroller) return;
    const measure = () => setFit(Math.max(120, Math.min(FIT_MAX, scroller.clientWidth - 2 * PAGE_GAP)));
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(measure);
    observer.observe(scroller);
    return () => observer.disconnect();
  }, [scroller]);

  // Zooming keeps the place in the document: the scroll position grows with the pages
  const zoomTo = useCallback(
    (next: number) => {
      const z = Math.min(ZOOMS[ZOOMS.length - 1], Math.max(ZOOMS[0], next));
      setZoom((old) => {
        if (scroller && z !== old) {
          const ratio = z / old;
          const top = scroller.scrollTop;
          const left = scroller.scrollLeft;
          requestAnimationFrame(() => {
            scroller.scrollTop = top * ratio;
            scroller.scrollLeft = left * ratio;
          });
        }
        return z;
      });
    },
    [scroller]
  );
  const step = useCallback(
    (dir: 1 | -1) => {
      const i = ZOOMS.findIndex((z) => z >= zoom - 0.001);
      zoomTo(ZOOMS[Math.min(ZOOMS.length - 1, Math.max(0, (i < 0 ? ZOOMS.length - 1 : i) + dir))]);
    },
    [zoom, zoomTo]
  );

  // + and - zoom (Escape closes through the layer stack); Ctrl with the wheel zooms instead of the browser
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === '+' || e.key === '=') step(1);
      else if (e.key === '-') step(-1);
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [step]);
  useEffect(() => {
    if (!scroller) return;
    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey) return;
      e.preventDefault();
      zoomTo(zoom * (e.deltaY < 0 ? 1.1 : 1 / 1.1));
    };
    scroller.addEventListener('wheel', onWheel, { passive: false });
    return () => scroller.removeEventListener('wheel', onWheel);
  }, [scroller, zoom, zoomTo]);

  // Two fingers: the pages grow with them (a CSS scale), and are drawn anew at the zoom when they let go
  const pinchRef = useRef<{ start: number; scale: number } | null>(null);
  useEffect(() => {
    if (!scroller) return;
    const distance = (e: TouchEvent) => Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
    const onStart = (e: TouchEvent) => {
      if (e.touches.length === 2) pinchRef.current = { start: distance(e), scale: 1 };
    };
    const onMove = (e: TouchEvent) => {
      const p = pinchRef.current;
      if (!p || e.touches.length !== 2) return;
      e.preventDefault();
      p.scale = Math.min(ZOOMS[ZOOMS.length - 1] / zoom, Math.max(ZOOMS[0] / zoom, distance(e) / p.start));
      setPinch(p.scale);
    };
    const onEnd = (e: TouchEvent) => {
      const p = pinchRef.current;
      if (!p || e.touches.length >= 2) return;
      pinchRef.current = null;
      setPinch(1);
      zoomTo(zoom * p.scale);
    };
    scroller.addEventListener('touchstart', onStart, { passive: true });
    scroller.addEventListener('touchmove', onMove, { passive: false });
    scroller.addEventListener('touchend', onEnd);
    scroller.addEventListener('touchcancel', onEnd);
    return () => {
      scroller.removeEventListener('touchstart', onStart);
      scroller.removeEventListener('touchmove', onMove);
      scroller.removeEventListener('touchend', onEnd);
      scroller.removeEventListener('touchcancel', onEnd);
    };
  }, [scroller, zoom, zoomTo]);

  // The page that fills the upper part of the window counts as the current one
  const onScroll = () => {
    if (!scroller) return;
    const mark = scroller.getBoundingClientRect().top + scroller.clientHeight / 3;
    const rows = scroller.querySelectorAll<HTMLElement>('[data-pdf-page]');
    let current = 1;
    for (const row of rows) {
      if (row.getBoundingClientRect().top > mark) break;
      current = Number(row.dataset.pdfPage);
    }
    setPage(current);
  };

  const width = Math.round(fit * zoom);
  const count = doc?.numPages ?? 0;
  const button = 'h-11 w-11 sm:h-8 sm:w-8 flex items-center justify-center rounded-btn text-muted hover:text-main disabled:opacity-40 disabled:hover:text-muted';
  return createPortal(
    <div
      className="fixed inset-0 modal-overlay z-50 flex items-center justify-center sm:p-4"
      onClick={(e) => e.target === e.currentTarget && onClose()}
      role="dialog"
      aria-modal="true"
      aria-label={name}
      data-pdf-viewer
    >
      <div className="panel-surface flex flex-col w-full h-full sm:max-w-5xl sm:h-[90vh] sm:rounded-card sm:border sm:border-border shadow-panel overflow-hidden pt-[env(safe-area-inset-top)] sm:pt-0">
        <DialogHeader
          title={name}
          subtitle={count > 0 ? t('pdf.pages', { count }) : undefined}
          icon={<FileText className="w-4 h-4" />}
          onClose={onClose}
          className="px-4 py-2"
        />
        <div
          ref={setScroller}
          onScroll={onScroll}
          className="relative flex-1 min-h-0 overflow-auto bg-canvas overscroll-contain"
          style={{ touchAction: 'pan-x pan-y' }}
        >
          {failure ? (
            <p className="p-6 text-sm text-muted text-center">{t(`pdf.${failure}`)}</p>
          ) : !doc || fit === 0 ? (
            <div className="h-full flex items-center justify-center">
              <Spinner size="md" tone="muted" />
            </div>
          ) : (
            <div
              className="flex flex-col items-center w-max min-w-full"
              style={{ gap: PAGE_GAP, padding: PAGE_GAP, transform: pinch !== 1 ? `scale(${pinch})` : undefined, transformOrigin: 'top center' }}
            >
              {Array.from({ length: count }, (_, i) => (
                <PdfPage key={i + 1} doc={doc} no={i + 1} width={width} aspect={aspect} root={scroller} />
              ))}
            </div>
          )}
        </div>
        <div className="flex items-center gap-1 px-2 sm:px-3 py-1 border-t border-border pb-[calc(0.25rem+env(safe-area-inset-bottom))] sm:pb-1">
          <span className="px-1 text-xs text-muted tabular-nums" data-pdf-page-of>
            {count > 0 ? t('pdf.page', { page, count }) : ''}
          </span>
          <span className="flex-1" />
          <button type="button" onClick={() => step(-1)} disabled={!doc || zoom <= ZOOMS[0]} title={t('pdf.zoomOut')} aria-label={t('pdf.zoomOut')} className={button}>
            <ZoomOut className="w-4 h-4" />
          </button>
          <span className="w-12 text-center text-xs text-muted tabular-nums" data-pdf-zoom>
            {Math.round(zoom * pinch * 100)} %
          </span>
          <button
            type="button"
            onClick={() => step(1)}
            disabled={!doc || zoom >= ZOOMS[ZOOMS.length - 1]}
            title={t('pdf.zoomIn')}
            aria-label={t('pdf.zoomIn')}
            className={button}
          >
            <ZoomIn className="w-4 h-4" />
          </button>
          <button type="button" onClick={() => zoomTo(1)} disabled={!doc || zoom === 1} title={t('pdf.fitWidth')} aria-label={t('pdf.fitWidth')} className={button}>
            <MoveHorizontal className="w-4 h-4" />
          </button>
          <button type="button" onClick={onDownload} title={t('media.previewDownload')} aria-label={t('media.previewDownload')} className={button}>
            <Download className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};

interface PdfPageProps {
  doc: PDFDocumentProxy;
  no: number;
  /** Width in CSS pixels */
  width: number;
  /** Height by width until the page's own is known (that of the first page) */
  aspect: number;
  root: HTMLElement | null;
}

// One page of the large view: a white sheet of the page's size; drawn while near the visible part, into a
// new canvas that replaces the old one when done (zooming shows the old drawing stretched meanwhile)
const PdfPage: React.FC<PdfPageProps> = ({ doc, no, width, aspect, root }) => {
  const ref = useRef<HTMLDivElement | null>(null);
  const near = useNearView(ref, { root, leave: true });
  const [own, setOwn] = useState<number | null>(null);

  useEffect(() => {
    const holder = ref.current;
    if (!near || !holder) {
      holder?.replaceChildren();
      return;
    }
    const abort = new AbortController();
    const canvas = document.createElement('canvas');
    canvas.className = 'block w-full h-full';
    pdfPageSize(doc, no)
      .then((s) => {
        if (abort.signal.aborted) return;
        setOwn(s.height / s.width);
        return drawPdfPage(doc, no, canvas, width, abort.signal).then(() => {
          if (!abort.signal.aborted) holder.replaceChildren(canvas);
        });
      })
      .catch(() => {}); // cancelled by a newer zoom, or the page cannot be drawn: it stays white
    return () => abort.abort();
  }, [near, doc, no, width]);

  return (
    <div
      ref={ref}
      data-pdf-page={no}
      className="shrink-0 bg-panel border border-border shadow-panel"
      style={{ width, height: Math.round(width * (own ?? aspect)) }}
    />
  );
};
