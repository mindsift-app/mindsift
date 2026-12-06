import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { FileBlock } from '../FileBlock';
import { setServerFileSettings } from '../../../lib/media';

const downloads = vi.hoisted(() => ({ calls: [] as Array<[string, string]>, fail: false, statuses: [] as Array<{ scan: string; detail: string }> }));

vi.mock('../../../lib/media', async (importOriginal) => {
  const real = await importOriginal<typeof import('../../../lib/media')>();
  return {
    ...real,
    attachmentStatus: async () => downloads.statuses.shift() ?? { scan: '', detail: '' },
    attachmentPreview: async () => ({ text: true, lines: ['eine Zeile'], more: false }),
    downloadAttachment: async (id: string, name: string) => {
      if (downloads.fail) throw new Error('HTTP 404');
      downloads.calls.push([id, name]);
    },
  };
});

beforeEach(() => {
  downloads.calls = [];
  downloads.fail = false;
  downloads.statuses = [];
  setServerFileSettings({ enabled: true, limitMB: 25, scan: false });
});

describe('FileBlock (an attached file in a note)', () => {
  it('shows the name and saves the file under it', async () => {
    render(<FileBlock content="[nginx error.log](media:med_ab12)" canEdit />);
    expect(screen.getByText('nginx error.log')).toBeTruthy();
    fireEvent.click(screen.getByTitle('nginx error.log herunterladen'));
    await waitFor(() => expect(downloads.calls).toEqual([['med_ab12', 'nginx error.log']]));
  });

  it('reports a download that fails', async () => {
    downloads.fail = true;
    render(<FileBlock content="[weg.zip](media:med_ab12)" canEdit={false} />);
    fireEvent.click(screen.getByTitle('weg.zip herunterladen'));
    await waitFor(() => expect(screen.getByText('HTTP 404')).toBeTruthy());
  });

  it('says when the reference is broken', () => {
    render(<FileBlock content="kaputt" canEdit />);
    expect(screen.getByText(/Datei-Verweis ist beschädigt/)).toBeTruthy();
  });

  it('waits for the virus check, then offers the download', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      setServerFileSettings({ enabled: true, limitMB: 25, scan: true });
      downloads.statuses = [{ scan: 'pending', detail: '' }, { scan: '', detail: '' }];
      render(<FileBlock content="[x.log](media:med_ab12)" canEdit />);
      await waitFor(() => expect(screen.getByText('Wird auf Viren geprüft …')).toBeTruthy());
      expect((screen.getByTitle('Wird auf Viren geprüft …') as HTMLButtonElement).disabled).toBe(true);
      await vi.advanceTimersByTimeAsync(4100);
      await waitFor(() => expect((screen.getByTitle('x.log herunterladen') as HTMLButtonElement).disabled).toBe(false));
    } finally {
      vi.useRealTimers();
    }
  });

  it('says when a virus was found and the file is gone', async () => {
    setServerFileSettings({ enabled: true, limitMB: 25, scan: true });
    downloads.statuses = [{ scan: 'infected', detail: 'Eicar-Test-Signature' }];
    const { container } = render(<FileBlock content="[eicar.com](media:med_ab12)" canEdit />);
    await waitFor(() => expect(screen.getByText('Virus gefunden (Eicar-Test-Signature), die Datei wurde gelöscht.')).toBeTruthy());
    expect((container.querySelector('[data-file-name]') as HTMLButtonElement).disabled).toBe(true);
    expect(screen.queryByTitle('eicar.com herunterladen')).toBeNull();
  });

  it('leaves the preview out when it is switched off for the file', async () => {
    const { container, rerender } = render(<FileBlock content="[x.log](media:med_ab12)" canEdit preview={false} />);
    await new Promise((r) => setTimeout(r, 20));
    expect(container.querySelector('[data-file-preview]')).toBeNull();
    rerender(<FileBlock content="[x.log](media:med_ab12)" canEdit />);
  });
});
