import { useTranslation } from 'react-i18next';
import { ToggleSwitch } from '../../../components/ToggleSwitch';
import { NumberField } from '../../../components/NumberField';
import { SystemSettings } from '../../../lib/types';
import { SettingsCard } from '../../../components/SettingsCard';

// The largest limit the server takes (storage.MaxFileLimitMB)
const MAX_LIMIT_MB = 10000;

// Administration → Media: files attached to notes (logs, archives, documents), only ever downloaded.
// Switched on by default; the size limit is greyed out while attachments are off. Each part is locked
// when its variable fixes it (MEDIA_FILES, MEDIA_MAX_FILE_MB).
export function FileSettings({
  settings,
  onSave,
}: {
  settings: SystemSettings;
  onSave: (patch: Partial<SystemSettings>) => void;
}) {
  const { t } = useTranslation('settings');
  const enabled = settings.files !== false;
  return (
    <SettingsCard
      data-admin-files
      title={t('server.files')}
      hint={
        <>
          {t('server.filesHint')}
          {settings.filesConfiguredViaEnv && ` ${t('server.fixedBy', { env: 'MEDIA_FILES' })}`}
        </>
      }
      action={
        <ToggleSwitch
          checked={enabled}
          disabled={Boolean(settings.filesConfiguredViaEnv)}
          onChange={(files) => onSave({ files })}
          title={t('server.files')}
        />
      }
    >
      <div className={`flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-border ${enabled ? '' : 'opacity-50'}`}>
        <div className="w-full sm:w-auto sm:flex-1 min-w-0 sm:pr-4">
          <p className="text-main font-semibold">{t('server.fileLimit')}</p>
          {settings.fileLimitMBConfiguredViaEnv && (
            <p className="text-[11px] text-muted mt-0.5">{t('server.fixedBy', { env: 'MEDIA_MAX_FILE_MB' })}</p>
          )}
        </div>
        <NumberField
          value={settings.fileLimitMB || 25}
          min={1}
          max={MAX_LIMIT_MB}
          unit={t('server.mb')}
          label={t('server.fileLimit')}
          disabled={!enabled || Boolean(settings.fileLimitMBConfiguredViaEnv)}
          onCommit={(fileLimitMB) => onSave({ fileLimitMB })}
        />
      </div>
    </SettingsCard>
  );
}
