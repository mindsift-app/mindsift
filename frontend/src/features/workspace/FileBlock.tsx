import React, { useEffect, useState } from 'react';
import { ChevronDown, ChevronUp, Download, Eye, FileText, FileArchive, FileCode, File as FileIcon, ShieldAlert } from 'lucide-react';
import { attachmentStatus, AttachmentStatus, downloadAttachment, filesScanned, parseMediaContent } from '../../lib/media';
import { publicMediaRequest } from '../../lib/publicNote';
import { useTranslation } from 'react-i18next';
import { errorMessage } from '../../lib/errorMessage';
import { Spinner } from '../../components/Spinner';
import { IndentArrows, OVERLAY_ARROW_BUTTON } from './IndentArrows';
import { FilePreviewBody, useFilePreview } from './FilePreview';
import { PdfPreview } from './PdfPreview';

interface FileBlockProps {
  content: string;
  /** The first lines of a text file under the tile (off per file through the bullet's actions) */
  preview?: boolean;
  /** Moves the bullet (no text field here to press Tab in) */
  onIndent?: () => void;
  onOutdent?: () => void;
  canIndent?: boolean;
  canOutdent?: boolean;
  /** Someone else holds the bullet: arrows greyed out */
  locked?: boolean;
  canEdit: boolean;
  /** Focus entered or left the block: it counts as the bullet being edited (phone bar, highlight) */
  onFocusChange?: (focused: boolean) => void;
  /** Marked lines of the preview ("3-5,12") */
  lines?: string;
  /** Marks lines of the preview (double click on their numbers); without it they only show */
  onMarkLines?: (from: number, to: number, mark: boolean) => void;
  /** Height of the open preview (0: automatic) and storing a dragged one */
  height?: number;
  onChangeHeight?: (height: number) => void;
}

const ARCHIVE = /\.(zip|tar|gz|tgz|bz2|xz|7z|rar|zst)$/i;
const CODE = /\.(json|ya?ml|xml|toml|ini|conf|cfg|sh|ps1|py|js|ts|go|sql|env|csv)$/i;
const TEXT = /\.(log|txt|md|pdf|docx?|odt|rtf)$/i;

// An icon for the kind of file, read from its name
function FileKindIcon({ name, className }: { name: string; className: string }) {
  if (ARCHIVE.test(name)) return <FileArchive className={className} />;
  if (CODE.test(name)) return <FileCode className={className} />;
  if (TEXT.test(name)) return <FileText className={className} />;
  return <FileIcon className={className} />;
}

// How often a file waiting for its virus check asks whether it is done (ms)
const SCAN_POLL = 4000;

// An attached file (log, archive, document): its name and a download button. The file is never shown
// in the browser, only saved (the server sends it as a download of bytes too). Where the server checks
// files for viruses (ClamAV) the tile says while the check runs, and when the file was deleted because
// of a virus or because it could not be checked; on a public page the download says so instead.
export const FileBlock: React.FC<FileBlockProps> = ({
  content,
  preview = true,
  onIndent,
  onOutdent,
  canIndent = false,
  canOutdent = false,
  locked = false,
  canEdit,
  onFocusChange,
  lines,
  onMarkLines,
  height,
  onChangeHeight,
}) => {
  const { t } = useTranslation('workspace');
  const ref = parseMediaContent(content);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [scan, setScan] = useState<AttachmentStatus | null>(null);
  const mediaId = ref?.id;
  useEffect(() => {
    if (!mediaId || !filesScanned() || publicMediaRequest(mediaId)) return;
    let alive = true;
    let timer: number | undefined;
    const look = () => {
      attachmentStatus(mediaId)
        .then((st) => {
          if (!alive) return;
          setScan(st);
          if (st.scan === 'pending') timer = window.setTimeout(look, SCAN_POLL);
        })
        .catch(() => {}); // offline or gone: the download tells
    };
    look();
    return () => {
      alive = false;
      window.clearTimeout(timer);
    };
  }, [mediaId]);
  const pending = scan?.scan === 'pending';
  const gone = scan?.scan === 'infected' || scan?.scan === 'failed';
  const fileName = ref?.caption || t('media.fileUnnamed');
  // With the virus check, the preview waits until the file was found clean (on a public page the server
  // refuses it until then)
  const checked = !filesScanned() || scan !== null || (mediaId ? publicMediaRequest(mediaId) !== null : false);
  const previewState = useFilePreview(mediaId, fileName, preview && checked && !pending && !gone, lines);
  if (!ref) {
    return <div className="text-xs text-status-err py-1">{t('media.fileBroken', { content })}</div>;
  }
  const name = fileName;
  const download = async () => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      await downloadAttachment(ref.id, name);
    } catch (err) {
      setError(errorMessage(err, t('media.fileUnavailable')));
    } finally {
      setBusy(false);
    }
  };
  const editable = canEdit || locked;
  const shown = previewState.shown;
  const pdf = previewState.pdf;
  return (
    <div
      className="group/file my-1 space-y-1"
      data-file-block
      onFocus={() => onFocusChange?.(true)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) onFocusChange?.(false);
      }}
    >
      <div className="flex items-start gap-2">
        {/* One frame like a code block: a header with icon, name, "Vorschau", download and the arrow, the
            lines of a text file below it */}
        <div
          className={`group/height min-w-0 rounded-2xl overflow-hidden ${shown ? 'flex-1 w-full bg-code' : `${pdf ? 'w-full ' : ''}max-w-md bg-panel border border-border`}`}
          data-file-lines={lines || undefined}
        >
          <div className={`flex items-center gap-2 pl-3 pr-1 ${shown ? 'h-10' : 'h-12'}`}>
            {/* With the preview the tile is as wide as a code block and, like it, has the indent arrows at the
                top left (phones indent with the bar above the keyboard) */}
            {shown && editable && (onIndent || onOutdent) && (
              <IndentArrows
                onIndent={onIndent}
                onOutdent={onOutdent}
                canIndent={canIndent}
                canOutdent={canOutdent}
                locked={locked}
                buttonClassName="hidden sm:flex items-center justify-center h-8 w-6 rounded-btn text-faint hover:text-main disabled:opacity-40 -ml-1.5"
              />
            )}
            {gone ? (
              <ShieldAlert className="w-5 h-5 text-status-err shrink-0" />
            ) : (
              <FileKindIcon name={name} className={`w-5 h-5 shrink-0 ${pending ? 'text-muted' : 'text-accent'}`} />
            )}
            <button
              type="button"
              onClick={() => void download()}
              disabled={pending || gone}
              title={pending ? t('media.fileScanning') : undefined}
              data-file-scan={scan?.scan || undefined}
              className={`text-sm truncate min-w-0 text-left enabled:hover:underline disabled:cursor-default ${gone ? 'text-muted line-through' : 'text-main'}`}
              data-file-name
            >
              {name}
            </button>
            {(shown || pdf) && (
              <span className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wide text-faint select-none shrink-0">
                <Eye className="w-3 h-3" /> {t('media.previewLabel')}
              </span>
            )}
            {/* Right after the name, like the code block's controls: the top right corner stays free for the
                bullet's floating actions */}
            <span className="flex items-center shrink-0">
              {busy || pending ? (
                <span className="h-11 w-11 sm:h-8 sm:w-8 flex items-center justify-center">
                  <Spinner />
                </span>
              ) : (
                !gone && (
                  <button
                    type="button"
                    onClick={() => void download()}
                    title={t('media.fileDownload', { name })}
                    aria-label={t('media.fileDownload', { name })}
                    className="h-11 w-11 sm:h-8 sm:w-8 flex items-center justify-center rounded-btn text-muted hover:text-main"
                  >
                    <Download className="w-4 h-4" />
                  </button>
                )
              )}
              {shown && (
                <button
                  type="button"
                  onClick={previewState.toggle}
                  title={previewState.open ? t('media.previewClose') : t('media.previewOpen')}
                  aria-label={previewState.open ? t('media.previewClose') : t('media.previewOpen')}
                  aria-expanded={previewState.open}
                  data-file-preview-toggle-open
                  className="h-11 w-11 sm:h-8 sm:w-8 flex items-center justify-center rounded-btn text-muted hover:text-main"
                >
                  {previewState.loading ? <Spinner /> : previewState.open ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                </button>
              )}
            </span>
          </div>
          {shown && (
            <FilePreviewBody
              state={previewState}
              onDownload={() => void download()}
              marks={lines}
              onMarkLines={canEdit ? onMarkLines : undefined}
              height={height}
              onChangeHeight={canEdit ? onChangeHeight : undefined}
            />
          )}
          {pdf && <PdfPreview mediaId={ref.id} name={name} size={pdf.size} onDownload={() => void download()} />}
        </div>
        {!shown && editable && (onIndent || onOutdent) && (
          <div
            className={`hidden sm:flex items-center gap-0.5 shrink-0 transition-opacity ${
              locked ? '' : '[@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover/file:opacity-100 focus-within:opacity-100'
            }`}
          >
            <IndentArrows
              onIndent={onIndent}
              onOutdent={onOutdent}
              canIndent={canIndent}
              canOutdent={canOutdent}
              locked={locked}
              buttonClassName={OVERLAY_ARROW_BUTTON}
            />
          </div>
        )}
      </div>
      {pending && <p className="text-xs text-muted">{t('media.fileScanning')}</p>}
      {scan?.scan === 'infected' && <p className="text-xs text-status-err">{t('media.fileInfected', { virus: scan.detail })}</p>}
      {scan?.scan === 'failed' && <p className="text-xs text-status-err">{t('media.fileUnchecked')}</p>}
      {error && <p className="text-xs text-status-err">{error}</p>}
    </div>
  );
};
