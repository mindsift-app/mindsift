import React, { useState } from 'react';
import { Download, FileText, FileArchive, FileCode, File as FileIcon } from 'lucide-react';
import { downloadAttachment, parseMediaContent } from '../../lib/media';
import { useTranslation } from 'react-i18next';
import { errorMessage } from '../../lib/errorMessage';
import { Spinner } from '../../components/Spinner';
import { IndentArrows, OVERLAY_ARROW_BUTTON } from './IndentArrows';

interface FileBlockProps {
  content: string;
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

// An attached file (log, archive, document): its name and a download button. The file is never shown
// in the browser, only saved (the server sends it as a download of bytes too).
export const FileBlock: React.FC<FileBlockProps> = ({
  content,
  onIndent,
  onOutdent,
  canIndent = false,
  canOutdent = false,
  locked = false,
  canEdit,
  onFocusChange,
}) => {
  const { t } = useTranslation('workspace');
  const ref = parseMediaContent(content);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  if (!ref) {
    return <div className="text-xs text-status-err py-1">{t('media.fileBroken', { content })}</div>;
  }
  const name = ref.caption || t('media.fileUnnamed');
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
  return (
    <div
      className="group/file my-1 space-y-1"
      data-file-block
      onFocus={() => onFocusChange?.(true)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) onFocusChange?.(false);
      }}
    >
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => void download()}
          title={t('media.fileDownload', { name })}
          className="flex items-center gap-2.5 min-w-0 max-w-md h-12 pl-3 pr-4 rounded-card border border-border bg-panel hover:border-accent text-left transition-colors"
        >
          <FileKindIcon name={name} className="w-5 h-5 text-accent shrink-0" />
          <span className="text-sm text-main truncate min-w-0" data-file-name>
            {name}
          </span>
          <span className="ml-auto pl-2 shrink-0 text-muted">{busy ? <Spinner /> : <Download className="w-4 h-4" />}</span>
        </button>
        {editable && (onIndent || onOutdent) && (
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
      {error && <p className="text-xs text-status-err">{error}</p>}
    </div>
  );
};
