import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { FileBlock } from '../FileBlock';
import { foldedCount, previewLanguage } from '../FilePreview';
import { mergePreview, moreRequest, PREVIEW_LOADED_MAX } from '../filePreviewWindow';
import { setServerFileSettings } from '../../../lib/media';

const previews = vi.hoisted(() => ({ calls: [] as number[], froms: [] as number[], text: true, downloads: 0, total: 150 }));

vi.mock('../../../lib/media', async (importOriginal) => {
  const real = await importOriginal<typeof import('../../../lib/media')>();
  return {
    ...real,
    attachmentPreview: async (_id: string, lines: number, from = 1) => {
      previews.calls.push(lines);
      previews.froms.push(from);
      if (!previews.text) return { text: false };
      const all = Array.from({ length: previews.total }, (_, i) => `Zeile ${i + 1} <b>fett</b>`);
      return { text: true, from, lines: all.slice(from - 1, from - 1 + lines), more: from - 1 + lines < previews.total };
    },
    downloadAttachment: async () => {
      previews.downloads++;
    },
  };
});

beforeEach(() => {
  previews.calls = [];
  previews.froms = [];
  previews.text = true;
  previews.downloads = 0;
  previews.total = 150;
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

  it('marks a line with a double click on its number, a range with Shift', async () => {
    const marks: [number, number, boolean][] = [];
    const { container } = render(
      <FileBlock content="[notizen.txt](media:med_ab12)" canEdit lines="5" onMarkLines={(a, b, m) => marks.push([a, b, m])} />
    );
    // Folded, the preview starts one line above the first mark
    await waitFor(() => expect(container.querySelector('[data-file-preview="folded"]')).toBeTruthy());
    expect(previews.froms).toEqual([4]);
    expect(container.querySelector('[data-line-number="5"]')!.getAttribute('data-marked')).toBe('true');
    expect(container.querySelector('[data-line-band="5-5"]')).toBeTruthy();
    const num = (n: number) => container.querySelector(`[data-line-number="${n}"]`)!;
    fireEvent.click(num(6));
    expect(marks).toEqual([]); // one click is no mark
    fireEvent.click(num(6));
    expect(marks).toEqual([[6, 6, true]]);
    fireEvent.click(num(4), { shiftKey: true });
    expect(marks[1]).toEqual([6, 4, true]);
    fireEvent.click(num(5));
    fireEvent.click(num(5));
    expect(marks[2]).toEqual([5, 5, false]);
  });

  it('shows marks without marking for readers', async () => {
    const { container } = render(<FileBlock content="[notizen.txt](media:med_ab12)" canEdit={false} lines="1-2" onMarkLines={() => {}} />);
    await waitFor(() => expect(container.querySelector('[data-line-band="1-2"]')).toBeTruthy());
    expect(container.querySelector('[data-line-gutter]')!.getAttribute('title')).toBeNull();
  });

  it('reads the language from the name', () => {
    expect(previewLanguage('nginx.log')).toBe('log');
    expect(previewLanguage('docker-compose.yml')).toBe('yaml');
    expect(previewLanguage('daten.json')).toBe('json');
    expect(previewLanguage('notizen.txt')).toBeUndefined();
    expect(previewLanguage('LIESMICH')).toBeUndefined();
  });

  it('shows all marked lines folded, up to ten', () => {
    expect(foldedCount(undefined)).toBe(3);
    expect(foldedCount('12')).toBe(3); // 11–13
    expect(foldedCount('12-13')).toBe(4); // 11–14
    expect(foldedCount('12-13,17')).toBe(8); // 11–18
    expect(foldedCount('12-40')).toBe(10);
    expect(foldedCount('1')).toBe(3);
  });

  it('loads earlier lines above an open window and marks there', async () => {
    const marks: [number, number, boolean][] = [];
    const { container } = render(
      <FileBlock content="[server.log](media:med_ab12)" canEdit lines="140" onMarkLines={(a, b, m) => marks.push([a, b, m])} />
    );
    await waitFor(() => expect(container.querySelector('[data-file-preview="folded"]')).toBeTruthy());
    fireEvent.click(container.querySelector('[data-file-preview-toggle-open]')!);
    await waitFor(() => expect(container.querySelector('[data-file-preview="open"]')).toBeTruthy());
    // Open from line 139 on: the file ends at 150, nothing to load below
    expect(container.querySelector('[data-line-number="139"]')).toBeTruthy();
    expect(container.querySelector('[data-file-preview-more="down"]')).toBeNull();
    expect(screen.getByText('Zeilen 139–150 – die ganze Datei gibt es als Download.')).toBeTruthy();
    fireEvent.click(screen.getByText('Frühere Zeilen laden'));
    await waitFor(() => expect(container.querySelector('[data-line-number="39"]')).toBeTruthy());
    expect(previews.froms.slice(-1)).toEqual([39]);
    expect(previews.calls.slice(-1)).toEqual([100]);
    // The lines loaded before stay, the mark too
    expect(container.querySelector('[data-line-number="140"]')!.getAttribute('data-marked')).toBe('true');
    expect(screen.getByText('Zeilen 39–150 – die ganze Datei gibt es als Download.')).toBeTruthy();
    const num = (n: number) => container.querySelector(`[data-line-number="${n}"]`)!;
    fireEvent.click(num(50));
    fireEvent.click(num(50));
    expect(marks).toEqual([[50, 50, true]]);
    // The rest up to line 1
    fireEvent.click(screen.getByText('Frühere Zeilen laden'));
    await waitFor(() => expect(container.querySelector('[data-line-number="1"]')).toBeTruthy());
    expect(previews.froms.slice(-1)).toEqual([1]);
    expect(previews.calls.slice(-1)).toEqual([38]);
    expect(container.querySelector('[data-file-preview-more="up"]')).toBeNull();
  });

  it('loads more lines below the open ones until the file ends', async () => {
    const { container } = render(<FileBlock content="[server.log](media:med_ab12)" canEdit />);
    await waitFor(() => expect(container.querySelector('[data-file-preview="folded"]')).toBeTruthy());
    expect(container.querySelector('[data-file-preview-more]')).toBeNull(); // folded: no loading more
    fireEvent.click(container.querySelector('[data-file-preview-toggle-open]')!);
    await waitFor(() => expect(container.querySelector('[data-file-preview="open"]')).toBeTruthy());
    expect(container.querySelector('[data-file-preview-more="up"]')).toBeNull();
    fireEvent.click(screen.getByText('Weitere Zeilen laden'));
    await waitFor(() => expect(container.querySelector('[data-line-number="150"]')).toBeTruthy());
    expect(previews.froms.slice(-1)).toEqual([101]);
    expect(container.querySelector('[data-line-number="1"]')).toBeTruthy();
    expect(container.querySelector('[data-file-preview-more="down"]')).toBeNull();
  });

  it('keeps at most PREVIEW_LOADED_MAX lines, dropping the other end', () => {
    const lines = (from: number, n: number) => Array.from({ length: n }, (_, i) => `Zeile ${from + i}`);
    const full = { text: true, from: 1, lines: lines(1, PREVIEW_LOADED_MAX), more: true };
    expect(moreRequest(full, 'up')).toBeNull();
    expect(moreRequest(full, 'down')).toEqual({ from: PREVIEW_LOADED_MAX + 1, lines: 100 });
    const down = mergePreview(full, { text: true, from: PREVIEW_LOADED_MAX + 1, lines: lines(PREVIEW_LOADED_MAX + 1, 100), more: true }, 'down');
    expect(down.from).toBe(101);
    expect(down.lines).toHaveLength(PREVIEW_LOADED_MAX);
    expect(down.lines![0]).toBe('Zeile 101');
    expect(moreRequest(down, 'up')).toEqual({ from: 1, lines: 100 });
    const up = mergePreview(down, { text: true, from: 1, lines: lines(1, 100), more: true }, 'up');
    expect(up.from).toBe(1);
    expect(up.lines).toHaveLength(PREVIEW_LOADED_MAX);
    expect(up.more).toBe(true);
    // Lines that do not join on change nothing; nothing more ends loading below
    expect(mergePreview(full, { text: true, from: 5, lines: ['x'] }, 'down')).toBe(full);
    expect(mergePreview(full, { text: true, from: PREVIEW_LOADED_MAX + 1, lines: [] }, 'down').more).toBe(false);
  });
});
