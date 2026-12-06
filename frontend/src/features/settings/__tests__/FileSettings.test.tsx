import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { FileSettings } from '../admin/FileSettings';
import { SystemSettings } from '../../../lib/types';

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
});
