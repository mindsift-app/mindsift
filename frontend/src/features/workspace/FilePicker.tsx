import React, { useEffect, useRef, useState } from 'react';
import { Paperclip, X } from 'lucide-react';
import { fileLimitMB, UploadedMedia, uploadAttachment } from '../../lib/media';
import { useTranslation } from 'react-i18next';
import { errorMessage } from '../../lib/errorMessage';
import { Spinner } from '../../components/Spinner';

interface FilePickerProps {
  docId: string;
  onDone: (media: UploadedMedia, name: string) => void;
  onCancel: () => void;
}

// Inline box an empty bullet turns into after /file: pick or drop any file (a log, an archive, a PDF),
// which is attached as it is. Nothing is synced until the upload succeeded.
export const FilePicker: React.FC<FilePickerProps> = ({ docId, onDone, onCancel }) => {
  const { t } = useTranslation('workspace');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    boxRef.current?.focus();
  }, []);

  const uploadFile = async (file: File | null | undefined) => {
    if (!file || busy) return;
    // Checked here as well, so a large file is not sent only to be refused
    const maxMB = fileLimitMB();
    if (file.size > maxMB * 1024 * 1024) {
      setError(t('media.fileTooLarge', { mb: maxMB }));
      return;
    }
    if (file.size === 0) {
      setError(t('media.fileEmpty'));
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const media = await uploadAttachment(docId, file, file.name || 'datei');
      onDone(media, media.name || file.name);
    } catch (err) {
      setError(errorMessage(err, t('media.uploadFailed')));
      setBusy(false);
    }
  };

  return (
    <div
      ref={boxRef}
      tabIndex={-1}
      data-file-picker
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          e.preventDefault();
          onCancel();
        }
      }}
      onDragOver={(e) => {
        e.preventDefault();
        setDragOver(true);
      }}
      onDragLeave={() => setDragOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragOver(false);
        void uploadFile(e.dataTransfer.files?.[0]);
      }}
      className={
        dragOver
          ? 'my-1 p-3 rounded-card border-2 border-dashed border-accent bg-accent-dim space-y-3 focus:outline-hidden'
          : 'my-1 p-3 rounded-card border-2 border-dashed border-border bg-panel space-y-3 focus:outline-hidden'
      }
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold text-main flex items-center gap-1.5">
          <Paperclip className="w-4 h-4 text-accent" /> {t('media.insertFile')}
        </span>
        <button
          type="button"
          onClick={onCancel}
          title={t('media.cancelEsc')}
          className="w-11 h-11 sm:w-7 sm:h-7 flex items-center justify-center rounded-btn text-muted hover:text-main hover:bg-panel-elevated"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {busy ? (
        <div className="flex items-center gap-2 text-xs text-muted py-3">
          <Spinner size="md" tone="accent" /> {t('media.uploading')}
        </div>
      ) : (
        <div className="flex flex-col sm:flex-row gap-2">
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="btn-primary h-11 sm:h-8 px-3 text-xs flex items-center justify-center gap-1.5"
          >
            <Paperclip className="w-4 h-4" /> {t('media.chooseFile')}
          </button>
          <span className="flex items-center text-[11px] text-faint">{t('media.fileDropHint', { mb: fileLimitMB() })}</span>
        </div>
      )}

      {error && <p className="text-xs text-status-err">{error}</p>}
      <input
        ref={fileRef}
        type="file"
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = '';
          void uploadFile(f);
        }}
      />
    </div>
  );
};
