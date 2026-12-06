import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { FilePreview, previewLanguage } from '../FilePreview';

const previews = vi.hoisted(() => ({ calls: [] as number[], text: true }));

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
  };
});

beforeEach(() => {
  previews.calls = [];
  previews.text = true;
});

describe('FilePreview (first lines of an attached text file)', () => {
  it('shows three lines folded, 100 unfolded, then folds again', async () => {
    const onDownload = vi.fn();
    const { container } = render(<FilePreview mediaId="med_ab12" name="notizen.txt" onDownload={onDownload} />);
    await waitFor(() => expect(container.querySelector('[data-file-preview="folded"]')).toBeTruthy());
    const text = () => container.querySelector('[data-file-preview-text]')!.textContent || '';
    expect(text().split('\n')).toHaveLength(3);
    // Markup in the file is text, never HTML
    expect(text()).toContain('<b>fett</b>');
    expect(container.querySelector('b')).toBeNull();
    expect(screen.getByText('Vorschau')).toBeTruthy();

    fireEvent.click(screen.getByTitle('Mehr Zeilen anzeigen'));
    await waitFor(() => expect(container.querySelector('[data-file-preview="open"]')).toBeTruthy());
    expect(text().split('\n')).toHaveLength(100);
    expect(screen.getByText('Nur die ersten 100 Zeilen – die ganze Datei gibt es als Download.')).toBeTruthy();
    fireEvent.click(screen.getByText('Herunterladen'));
    expect(onDownload).toHaveBeenCalled();
    fireEvent.click(screen.getByTitle('Einklappen'));
    await waitFor(() => expect(container.querySelector('[data-file-preview="folded"]')).toBeTruthy());
    expect(previews.calls).toEqual([3, 100, 3]);
  });

  it('shows nothing for a file that is no text', async () => {
    previews.text = false;
    const { container } = render(<FilePreview mediaId="med_ab12" name="a.zip" onDownload={() => {}} />);
    await waitFor(() => expect(previews.calls).toEqual([3]));
    expect(container.innerHTML).toBe('');
  });

  it('reads the language from the name', () => {
    expect(previewLanguage('nginx.log')).toBe('log');
    expect(previewLanguage('docker-compose.yml')).toBe('yaml');
    expect(previewLanguage('daten.json')).toBe('json');
    expect(previewLanguage('notizen.txt')).toBeUndefined();
    expect(previewLanguage('LIESMICH')).toBeUndefined();
  });
});
