import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, ChevronUp, Download } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { attachmentPreview, AttachmentPreview } from '../../lib/media';
import { resolveLanguageId } from '../../lib/codeLanguage';
import { firstMarkedLine, lineRanges } from '../../lib/lineRanges';
import { highlightCode } from './CodeBlockEditor';
import { HeightHandle, LineBands, LineGutter } from './LineMarks';
import { mergePreview, moreRequest, PreviewDirection } from './filePreviewWindow';

/** Lines shown folded and unfolded; folded with marks it grows to show them, up to PREVIEW_FOLDED_MAX */
export const PREVIEW_FOLDED = 3;
export const PREVIEW_FOLDED_MAX = 10;
export const PREVIEW_UNFOLDED = 100;

/**
 * How many lines the folded preview shows: three, or with marks as many as it takes to show the marked
 * lines from the first one on (with a line before and after them), at most PREVIEW_FOLDED_MAX.
 */
export function foldedCount(lines: string | undefined): number {
  const ranges = lineRanges(lines);
  if (ranges.length === 0) return PREVIEW_FOLDED;
  const start = previewStart(lines, false);
  const limit = start + PREVIEW_FOLDED_MAX - 1;
  let last = ranges[0][0];
  for (const [a, b] of ranges) if (a <= limit) last = Math.max(last, Math.min(b, limit));
  return Math.min(PREVIEW_FOLDED_MAX, Math.max(PREVIEW_FOLDED, last + 1 - start + 1));
}

/** The language a file's name suggests: .log is a log, else a known code extension (.yml, .json, .sh …). */
export function previewLanguage(name: string): string | undefined {
  const dot = name.lastIndexOf('.');
  if (dot < 0) return undefined;
  const ext = name.slice(dot + 1).toLowerCase();
  if (ext === 'log') return 'log';
  if (ext === 'txt' || ext === 'md') return undefined;
  return resolveLanguageId(ext);
}

/**
 * The first line a preview shows: folded, the first marked line with one line before it; open, the start
 * of the file, unless the first mark lies beyond what the open preview shows from there.
 */
export function previewStart(lines: string | undefined, open: boolean): number {
  const first = firstMarkedLine(lines);
  if (first <= 0) return 1;
  if (open) return first > PREVIEW_UNFOLDED ? first - 1 : 1;
  return Math.max(1, first - 1);
}

export interface FilePreviewState {
  /** The file is text and has lines to show (else the tile stays a header) */
  shown: boolean;
  open: boolean;
  loading: boolean;
  preview: AttachmentPreview | null;
  html: string | null;
  toggle: () => void;
  /** Loading lines before or after the open ones (null: none) */
  loadingMore: PreviewDirection | null;
  /** Loads the lines before ('up') or after ('down') the open ones */
  loadMore: (dir: PreviewDirection) => void;
  /** The file is a PDF: its first page shows instead of lines (PdfPreview.tsx), size in bytes */
  pdf: { size: number } | null;
}

// Lines of an attached text file (FileBlock.tsx shows them under its header): three lines folded (from
// the first marked line on, and as many as the marks take, up to ten), 100 open, scrolled to the first mark. Only for text (the server says so);
// nothing in it runs: the lines come as JSON and are shown as text, highlighted by Prism where the name
// says the language. Open or folded is each viewer's own.
export function useFilePreview(mediaId: string | undefined, name: string, enabled: boolean, marks?: string): FilePreviewState {
  const [preview, setPreview] = useState<AttachmentPreview | null>(null);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [html, setHtml] = useState<string | null>(null);
  const lang = previewLanguage(name);
  // Folded, the window follows the first mark; marking a line in the open preview does not move it
  const foldedFrom = previewStart(marks, false);
  const folded = foldedCount(marks);
  const openFrom = previewStart(marks, true);

  useEffect(() => {
    // Open, the lines stay (with those loaded above and below) when marks change; folding loads anew
    if (!mediaId || !enabled || open) return;
    let alive = true;
    attachmentPreview(mediaId, open ? PREVIEW_UNFOLDED : folded, open ? openFrom : foldedFrom)
      .then((p) => alive && setPreview(p))
      .catch(() => {}); // offline or gone: no preview, the download says why
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- open is loaded by toggle; the window moves with the marks only while folded
  }, [mediaId, enabled, foldedFrom, folded]);
  const [loadingMore, setLoadingMore] = useState<PreviewDirection | null>(null);

  const text = preview?.lines?.join('\n') ?? '';
  useEffect(() => {
    let alive = true;
    // Highlighted where the language is known; plain text meanwhile and otherwise
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setHtml(null);
    if (text && lang) void highlightCode(text, lang).then((h) => alive && setHtml(h));
    return () => {
      alive = false;
    };
  }, [text, lang]);

  const toggle = () => {
    if (!mediaId || loading || loadingMore) return;
    const next = !open;
    setLoading(true);
    attachmentPreview(mediaId, next ? PREVIEW_UNFOLDED : folded, next ? openFrom : foldedFrom)
      .then((p) => {
        setPreview(p);
        setOpen(next);
      })
      .catch(() => {}) // stays as it is
      .finally(() => setLoading(false));
  };

  const loadMore = (dir: PreviewDirection) => {
    const req = moreRequest(preview, dir);
    if (!mediaId || !open || loading || loadingMore || !req) return;
    setLoadingMore(dir);
    attachmentPreview(mediaId, req.lines, req.from)
      .then((got) => setPreview((p) => (p ? mergePreview(p, got, dir) : p)))
      .catch(() => {}) // offline: the button stays for another try
      .finally(() => setLoadingMore(null));
  };

  const pdf = enabled && preview?.pdf ? { size: preview.size ?? 0 } : null;
  return { shown: enabled && Boolean(preview?.text && preview.lines?.length), open, loading, preview, html, toggle, loadingMore, loadMore, pdf };
}

export interface FilePreviewBodyProps {
  state: FilePreviewState;
  onDownload: () => void;
  /** The bullet's marked lines ("3-5,12") */
  marks?: string;
  /** Marks lines or takes the mark off them; without it the marks only show */
  onMarkLines?: (from: number, to: number, mark: boolean) => void;
  /** Height of the open preview in px (0: up to 24rem as high as its lines) */
  height?: number;
  /** Stores a dragged height; without it the edge cannot be dragged */
  onChangeHeight?: (height: number) => void;
}

// The lines with their numbers, like a code block: folded they fade out towards the bottom; open they
// scroll, and below them come the hint, a quiet download link and the arrow to fold them again.
export const FilePreviewBody: React.FC<FilePreviewBodyProps> = ({ state, onDownload, marks, onMarkLines, height = 0, onChangeHeight }) => {
  const { t } = useTranslation('workspace');
  const { open, preview, html, toggle, loadMore, loadingMore } = state;
  const lines = preview?.lines ?? [];
  const start = preview?.from || 1;
  const text = lines.join('\n');
  const ranges = useMemo(() => lineRanges(marks), [marks]);
  const [dragHeight, setDragHeight] = useState<number | null>(null);
  const boxRef = useRef<HTMLDivElement | null>(null);
  const fixed = open ? (dragHeight ?? height) : 0;
  // Opened, the lines start where the marks are (with a line before them), not at the top of the file;
  // the lines above are a scroll away. Only when it opens, so marking more lines does not move it.
  const firstMark = firstMarkedLine(marks);
  const placed = useRef(false);
  useEffect(() => {
    const box = boxRef.current;
    if (!open) placed.current = false;
    if (!open || !box || placed.current || lines.length === 0) return;
    placed.current = true;
    if (firstMark <= start) return;
    const row = box.querySelector<HTMLElement>(`[data-line-number="${firstMark}"]`);
    if (!row) return;
    box.scrollTop += row.getBoundingClientRect().top - box.getBoundingClientRect().top - row.offsetHeight;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only when the preview opens (or its lines arrive), not after loading more
  }, [open, start, lines.length]);
  // Loading more keeps the line at the top of the box where it was: lines above it do not push it down
  const anchor = useRef<{ line: number; top: number } | null>(null);
  const rowTop = (box: HTMLElement, line: number) => {
    const row = box.querySelector<HTMLElement>(`[data-line-gutter] [data-line-number="${line}"]`);
    return row ? row.getBoundingClientRect().top - box.getBoundingClientRect().top : null;
  };
  const more = (dir: 'up' | 'down') => {
    const box = boxRef.current;
    if (box) {
      const boxTop = box.getBoundingClientRect().top;
      const rows = box.querySelectorAll<HTMLElement>('[data-line-gutter] [data-line-number]');
      const row = Array.from(rows).find((r) => r.getBoundingClientRect().bottom > boxTop) ?? rows[0];
      anchor.current = row ? { line: Number(row.dataset.lineNumber), top: row.getBoundingClientRect().top - boxTop } : null;
    }
    loadMore(dir);
  };
  useLayoutEffect(() => {
    const box = boxRef.current;
    const a = anchor.current;
    if (!box || !a || loadingMore) return;
    anchor.current = null;
    const top = rowTop(box, a.line);
    if (top !== null) box.scrollTop += top - a.top;
  }, [start, lines.length, loadingMore]);
  const canMark = Boolean(onMarkLines);
  const moreButton = (dir: 'up' | 'down') => (
    <button
      type="button"
      onClick={() => more(dir)}
      disabled={loadingMore !== null}
      data-file-preview-more={dir}
      // Stays at the left edge when the lines scroll sideways
      className={`sticky left-0 w-fit h-11 sm:h-7 flex items-center gap-1 ${canMark ? 'pl-3 sm:pl-2.5' : 'pl-3'} pr-3 text-[11px] text-muted hover:text-main disabled:opacity-60`}
    >
      {dir === 'up' ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
      {loadingMore === dir ? t('media.previewLoading') : dir === 'up' ? t('media.previewEarlier') : t('media.previewLater')}
    </button>
  );
  const hasEarlier = open && start > 1;
  const hasLater = open && Boolean(preview?.more);
  return (
    <>
      <div
        ref={boxRef}
        className={`relative ${open ? (fixed > 0 ? 'overflow-auto' : 'max-h-96 overflow-auto') : 'overflow-hidden'}`}
        style={fixed > 0 ? { height: fixed } : undefined}
        data-file-preview={open ? 'open' : 'folded'}
      >
        {hasEarlier && moreButton('up')}
        <div className="relative flex min-w-full w-max">
          <LineBands ranges={ranges} start={start} count={lines.length} />
          <LineGutter count={lines.length} start={start} ranges={ranges} onMark={onMarkLines} className="relative" />
          <pre className="relative flex-1 min-w-0 m-0 py-2 pr-3 font-mono text-xs text-code-fg leading-relaxed whitespace-pre" data-file-preview-text>
            {html !== null ? <code dangerouslySetInnerHTML={{ __html: html }} /> : <code>{text}</code>}
          </pre>
        </div>
        {hasLater && moreButton('down')}
        {!open && (
          // The file goes on: the lines fade out; a click on them unfolds them (the numbers stay for marking)
          <button
            type="button"
            onClick={toggle}
            title={t('media.previewOpen')}
            aria-label={t('media.previewOpen')}
            className={`absolute inset-y-0 right-0 ${onMarkLines ? 'left-11 sm:left-10' : 'left-0'} cursor-pointer`}
            // Only the last line fades out, so marks above it stay readable however many lines show
            style={{ backgroundImage: 'linear-gradient(to bottom, transparent calc(100% - 1.75rem), var(--bg-code))' }}
          />
        )}
      </div>
      {open && (
        <div className="relative flex flex-wrap items-center gap-x-3 px-3 py-1 border-t border-border">
          {(hasEarlier || hasLater) && (
            <span className="text-[11px] text-muted">
              {start > 1 ? t('media.previewWindow', { from: start, to: start + lines.length - 1 }) : t('media.previewCut', { count: lines.length })}
            </span>
          )}
          <button type="button" onClick={onDownload} className="ml-auto h-11 sm:h-7 flex items-center gap-1 text-[11px] text-muted hover:text-main">
            <Download className="w-3 h-3" /> {t('media.previewDownload')}
          </button>
          <button
            type="button"
            onClick={toggle}
            title={t('media.previewClose')}
            aria-label={t('media.previewClose')}
            className="h-11 w-11 sm:h-7 sm:w-7 -mr-2 flex items-center justify-center text-muted hover:text-main"
          >
            <ChevronUp className="w-4 h-4" />
          </button>
          {onChangeHeight && (
            <div className="absolute inset-x-0 -top-2 h-4">
              <HeightHandle getHeight={() => fixed || boxRef.current?.offsetHeight || 200} onDrag={setDragHeight} onDone={onChangeHeight} />
            </div>
          )}
        </div>
      )}
    </>
  );
};
