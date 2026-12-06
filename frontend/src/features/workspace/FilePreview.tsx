import React, { useEffect, useState } from 'react';
import { ChevronUp, Download } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { attachmentPreview, AttachmentPreview } from '../../lib/media';
import { resolveLanguageId } from '../../lib/codeLanguage';
import { highlightCode } from './CodeBlockEditor';

/** Lines shown folded and unfolded */
export const PREVIEW_FOLDED = 3;
export const PREVIEW_UNFOLDED = 100;

/** The language a file's name suggests: .log is a log, else a known code extension (.yml, .json, .sh …). */
export function previewLanguage(name: string): string | undefined {
  const dot = name.lastIndexOf('.');
  if (dot < 0) return undefined;
  const ext = name.slice(dot + 1).toLowerCase();
  if (ext === 'log') return 'log';
  if (ext === 'txt' || ext === 'md') return undefined;
  return resolveLanguageId(ext);
}

export interface FilePreviewState {
  /** The file is text and has lines to show (else the tile stays a header) */
  shown: boolean;
  open: boolean;
  loading: boolean;
  preview: AttachmentPreview | null;
  html: string | null;
  toggle: () => void;
}

// The first lines of an attached text file (FileBlock.tsx shows them under its header): three lines
// folded, the first 100 open. Only for text (the server says so); nothing in it runs: the lines come as
// JSON and are shown as text, highlighted by Prism where the name says the language.
export function useFilePreview(mediaId: string | undefined, name: string, enabled: boolean): FilePreviewState {
  const [preview, setPreview] = useState<AttachmentPreview | null>(null);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [html, setHtml] = useState<string | null>(null);
  const lang = previewLanguage(name);

  useEffect(() => {
    if (!mediaId || !enabled) return;
    let alive = true;
    attachmentPreview(mediaId, PREVIEW_FOLDED)
      .then((p) => alive && setPreview(p))
      .catch(() => {}); // offline or gone: no preview, the download says why
    return () => {
      alive = false;
    };
  }, [mediaId, enabled]);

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
    if (!mediaId || loading) return;
    const next = !open;
    setLoading(true);
    attachmentPreview(mediaId, next ? PREVIEW_UNFOLDED : PREVIEW_FOLDED)
      .then((p) => {
        setPreview(p);
        setOpen(next);
      })
      .catch(() => {}) // stays as it is
      .finally(() => setLoading(false));
  };

  return { shown: enabled && Boolean(preview?.text && preview.lines?.length), open, loading, preview, html, toggle };
}

// The lines with their numbers, like a code block: folded they fade out towards the bottom; open they
// scroll, and below them come the hint, a quiet download link and the arrow to fold them again.
export const FilePreviewBody: React.FC<{ state: FilePreviewState; onDownload: () => void }> = ({ state, onDownload }) => {
  const { t } = useTranslation('workspace');
  const { open, preview, html, toggle } = state;
  const lines = preview?.lines ?? [];
  const text = lines.join('\n');
  return (
    <>
      <div className={`relative flex ${open ? 'max-h-96 overflow-auto' : 'overflow-hidden'}`} data-file-preview={open ? 'open' : 'folded'}>
        <div aria-hidden="true" className="select-none py-2 pl-2.5 pr-2 font-mono text-xs text-faint leading-relaxed text-right shrink-0">
          {lines.map((_, i) => (
            <div key={i}>{i + 1}</div>
          ))}
        </div>
        <pre className="flex-1 min-w-0 m-0 py-2 pr-3 font-mono text-xs text-code-fg leading-relaxed whitespace-pre" data-file-preview-text>
          {html !== null ? <code dangerouslySetInnerHTML={{ __html: html }} /> : <code>{text}</code>}
        </pre>
        {!open && (
          // The file goes on: the lines fade out; a click anywhere unfolds them
          <button
            type="button"
            onClick={toggle}
            title={t('media.previewOpen')}
            aria-label={t('media.previewOpen')}
            className="absolute inset-0 bg-linear-to-b from-transparent from-40% to-code cursor-pointer"
          />
        )}
      </div>
      {open && (
        <div className="flex flex-wrap items-center gap-x-3 px-3 py-1 border-t border-border">
          {preview?.more && <span className="text-[11px] text-muted">{t('media.previewCut', { count: PREVIEW_UNFOLDED })}</span>}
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
        </div>
      )}
    </>
  );
};
