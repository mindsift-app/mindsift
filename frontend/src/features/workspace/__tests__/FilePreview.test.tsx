import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { FileBlock } from '../FileBlock';
import { previewLanguage } from '../FilePreview';
import { setServerFileSettings } from '../../../lib/media';

const previews = vi.hoisted(() => ({ calls: [] as number[], text: true, downloads: 0 }));

vi.mock('../../../lib/media', async (importOriginal) => {
  const real = await importOriginal<typeof import('../../../lib/media')>();
  return {
    ...real,
    attachmentPreview: async (_id: string, lines: number) => {
      previews.calls.push(lines);
      if (!previews.text) return { text: false };
      const all = Array.from({ length: 150 }, (_, i) => `Zeile ${i + 1} <b>fett</b>`);
      return { text: true, lines: all.slice(0, lines), more: true };
    },
    downloadAttachment: async () => {
      previews.downloads++;
    },
  };
});

beforeEach(() => {
  previews.calls = [];
  previews.text = true;
  previews.downloads = 0;
  setServerFileSettings({ enabled: true, limitMB: 25, scan: false });
});

describe('file preview (first lines of an attached text file in the file tile)', () => {
  it('shows three numbered lines under the header, 100 unfolded, then folds again', async () => {
    const { container } = render(<FileBlock content="[notizen.txt](media:med_ab12)" canEdit />);
    await waitFor(() => expect(container.querySelector('[data-file-preview="folded"]')).toBeTruthy());
    const text = () => container.querySelector('[data-file-preview-text]')!.textContent || '';
    expect(text().split('\n')).toHaveLength(3);
    // Markup in the file is text, never HTML
    expect(text()).toContain('<b>fett</b>');
    expect(container.querySelector('[data-file-preview-text] b')).toBeNull();
    expect(screen.getByText('Vorschau')).toBeTruthy();
    expect(screen.getByText('3')).toBeTruthy(); // line numbers

    fireEvent.click(container.querySelector('[data-file-preview-toggle-open]')!);
    await waitFor(() => expect(container.querySelector('[data-file-preview="open"]')).toBeTruthy());
    expect(text().split('\n')).toHaveLength(100);
    expect(screen.getByText('Nur die ersten 100 Zeilen – die ganze Datei gibt es als Download.')).toBeTruthy();
    fireEvent.click(screen.getByText('Herunterladen'));
    await waitFor(() => expect(previews.downloads).toBe(1));
    fireEvent.click(container.querySelector('[data-file-preview-toggle-open]')!);
    await waitFor(() => expect(container.querySelector('[data-file-preview="folded"]')).toBeTruthy());
    expect(previews.calls).toEqual([3, 100, 3]);
  });

  it('a click into the folded lines unfolds them', async () => {
    const { container } = render(<FileBlock content="[notizen.txt](media:med_ab12)" canEdit />);
    await waitFor(() => expect(container.querySelector('[data-file-preview="folded"]')).toBeTruthy());
    fireEvent.click(screen.getByLabelText('Mehr Zeilen anzeigen', { selector: '[data-file-preview] button' }));
    await waitFor(() => expect(container.querySelector('[data-file-preview="open"]')).toBeTruthy());
  });

  it('stays a plain tile for a file that is no text', async () => {
    previews.text = false;
    const { container } = render(<FileBlock content="[a.zip](media:med_ab12)" canEdit />);
    await waitFor(() => expect(previews.calls).toEqual([3]));
    expect(container.querySelector('[data-file-preview]')).toBeNull();
    expect(screen.queryByText('Vorschau')).toBeNull();
  });

  it('reads the language from the name', () => {
    expect(previewLanguage('nginx.log')).toBe('log');
    expect(previewLanguage('docker-compose.yml')).toBe('yaml');
    expect(previewLanguage('daten.json')).toBe('json');
    expect(previewLanguage('notizen.txt')).toBeUndefined();
    expect(previewLanguage('LIESMICH')).toBeUndefined();
  });
});
