import React, { useEffect, useState } from 'react';
import { ChevronDown, ChevronUp, Download, Eye } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { attachmentPreview, AttachmentPreview } from '../../lib/media';
import { resolveLanguageId } from '../../lib/codeLanguage';
import { highlightCode } from './CodeBlockEditor';
import { Spinner } from '../../components/Spinner';

/** Lines shown folded and unfolded */
export const PREVIEW_FOLDED = 3;
export const PREVIEW_UNFOLDED = 100;

/** The language a file's name suggests: .log is a log, else a known code extension (.yml, .json, .sh …). */
export function previewLanguage(name: string): string | undefined {
  const dot = name.lastIndexOf('.');
  if (dot < 0) return undefined;
  const ext = name.slice(dot + 1).toLowerCase();
  if (ext === 'log' || ext === 'txt' || ext === 'md') return ext === 'log' ? 'log' : undefined;
  return resolveLanguageId(ext);
}

// The first lines of an attached text file under its tile: three lines fading out; a click shows the
// first 100, with download and an arrow up (fold) below. Set apart from text and from the file's tile: a dashed frame,
// monospace and the label "Vorschau" (off per file in the bullet's actions, block.checked). Only for text (the server says so); nothing in it runs:
// the lines come as JSON and are shown as text, highlighted by Prism where the name says the language.
export const FilePreview: React.FC<{ mediaId: string; name: string; onDownload: () => void }> = ({ mediaId, name, onDownload }) => {
  const { t } = useTranslation('workspace');
  const [preview, setPreview] = useState<AttachmentPreview | null>(null);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [html, setHtml] = useState<string | null>(null);
  const lang = previewLanguage(name);

  useEffect(() => {
    let alive = true;
    attachmentPreview(mediaId, PREVIEW_FOLDED)
      .then((p) => alive && setPreview(p))
      .catch(() => {}); // offline or gone: no preview, the download says why
    return () => {
      alive = false;
    };
  }, [mediaId]);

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

  if (!preview?.text || !preview.lines?.length) return null;

  const unfold = async () => {
    if (loading) return;
    setLoading(true);
    try {
      setPreview(await attachmentPreview(mediaId, PREVIEW_UNFOLDED));
      setOpen(true);
    } catch {
      // stays folded
    } finally {
      setLoading(false);
    }
  };
  const fold = () => {
    setOpen(false);
    void attachmentPreview(mediaId, PREVIEW_FOLDED)
      .then(setPreview)
      .catch(() => {});
  };
  const label = (
    <span className="flex items-center gap-1 px-3 pt-1.5 text-[10px] font-semibold uppercase tracking-wide text-faint select-none">
      <Eye className="w-3 h-3" /> {t('media.previewLabel')}
    </span>
  );
  const code = (
    <pre
      className={`m-0 px-3 py-2 text-[12px] leading-5 font-mono text-main whitespace-pre ${open ? 'max-h-96 overflow-auto' : 'overflow-hidden'}`}
      data-file-preview-text
    >
      {html !== null ? <code dangerouslySetInnerHTML={{ __html: html }} /> : <code>{text}</code>}
    </pre>
  );

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => void unfold()}
        title={t('media.previewOpen')}
        aria-label={t('media.previewOpen')}
        data-file-preview="folded"
        className="relative block w-full max-w-2xl text-left rounded-card border border-dashed border-border bg-canvas overflow-hidden hover:border-accent transition-colors"
      >
        {label}
        {code}
        {/* Fades out towards the bottom, the file goes on */}
        <span className="pointer-events-none absolute inset-x-0 bottom-0 h-8 bg-linear-to-b from-transparent to-canvas" />
        <span className="absolute right-2 bottom-1 text-muted">{loading ? <Spinner /> : <ChevronDown className="w-4 h-4" />}</span>
      </button>
    );
  }
  return (
    <div className="w-full max-w-2xl rounded-card border border-dashed border-border bg-canvas overflow-hidden" data-file-preview="open">
      {label}
      {code}
      {/* Below the lines, quiet like the arrow that unfolded them: the hint, a download link and the arrow up */}
      <div className="flex flex-wrap items-center gap-x-3 px-3 py-1 border-t border-dashed border-border">
        {preview.more && <span className="text-[11px] text-muted">{t('media.previewCut', { count: PREVIEW_UNFOLDED })}</span>}
        <button
          type="button"
          onClick={onDownload}
          className="ml-auto h-11 sm:h-7 flex items-center gap-1 text-[11px] text-accent hover:underline"
        >
          <Download className="w-3 h-3" /> {t('media.previewDownload')}
        </button>
        <button
          type="button"
          onClick={fold}
          title={t('media.previewClose')}
          aria-label={t('media.previewClose')}
          className="h-11 w-11 sm:h-7 sm:w-7 -mr-2 flex items-center justify-center text-muted hover:text-main"
        >
          <ChevronUp className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
