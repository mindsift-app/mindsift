import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { FileSettings } from '../admin/FileSettings';
import { SystemSettings } from '../../../lib/types';

const clamav = vi.hoisted(() => ({ status: { configured: false, reachable: false, pending: 0 } as Record<string, unknown> }));
vi.mock('../../../lib/api', async (importOriginal) => {
  const real = await importOriginal<typeof import('../../../lib/api')>();
  return { ...real, api: { ...real.api, adminClamAV: async () => clamav.status } };
});

const base: SystemSettings = { sharingMode: 'organizations', allowRegistration: false, instanceName: 'MindSift' };

describe('FileSettings (files attached to notes for the whole server)', () => {
  it('is on with 25 MB by default and saves switch and limit', () => {
    const onSave = vi.fn();
    render(<FileSettings settings={base} onSave={onSave} />);
    const toggle = screen.getByRole('switch', { name: 'Dateianhänge' });
    expect(toggle.getAttribute('aria-checked')).toBe('true');
    const input = screen.getByRole('spinbutton', { name: 'Größter Dateianhang' }) as HTMLInputElement;
    expect(input.value).toBe('25');
    fireEvent.change(input, { target: { value: '100' } });
    fireEvent.blur(input);
    expect(onSave).toHaveBeenCalledWith({ fileLimitMB: 100 });
    fireEvent.click(toggle);
    expect(onSave).toHaveBeenCalledWith({ files: false });
  });

  it('greys out the limit while attachments are off', () => {
    render(<FileSettings settings={{ ...base, files: false }} onSave={() => {}} />);
    expect((screen.getByRole('spinbutton') as HTMLInputElement).disabled).toBe(true);
  });

  it('locks what the environment fixes and names the variable', () => {
    render(<FileSettings settings={{ ...base, files: true, filesConfiguredViaEnv: true, fileLimitMB: 50, fileLimitMBConfiguredViaEnv: true }} onSave={() => {}} />);
    expect((screen.getByRole('switch', { name: 'Dateianhänge' }) as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByRole('spinbutton') as HTMLInputElement).disabled).toBe(true);
    expect(screen.getByText(/MEDIA_FILES/)).toBeTruthy();
    expect(screen.getByText(/MEDIA_MAX_FILE_MB/)).toBeTruthy();
  });

  it('shows whether the virus check is on and clamd answers', async () => {
    clamav.status = { configured: true, reachable: true, version: 'ClamAV 1.4.3', pending: 2 };
    const { unmount } = render(<FileSettings settings={base} onSave={() => {}} />);
    expect(await screen.findByText('Aktiv: ClamAV 1.4.3 2 Dateien warten.')).toBeTruthy();
    unmount();
    clamav.status = { configured: true, reachable: false, pending: 0 };
    render(<FileSettings settings={base} onSave={() => {}} />);
    expect(await screen.findByText(/nicht erreichbar/)).toBeTruthy();
  });

  it('warns when clamd is older than recommended or its signatures are old', async () => {
    clamav.status = { configured: true, reachable: true, version: 'ClamAV 1.3.2', pending: 0, recommended: 'clamav/clamav:1.4', outdated: true, signaturesOld: true, signaturesDate: '2026-11-02' };
    render(<FileSettings settings={base} onSave={() => {}} />);
    expect(await screen.findByText(/Älter als empfohlen \(clamav\/clamav:1.4\)/)).toBeTruthy();
    expect(screen.getByText('Signaturen vom 2026-11-02 – freshclam aktualisiert sie nicht.')).toBeTruthy();
  });
});
