import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { FileBlock } from '../FileBlock';
import { setServerFileSettings } from '../../../lib/media';

const pdf = vi.hoisted(() => ({
  size: 1000,
  opened: [] as string[],
  closed: 0,
  fail: null as null | 'password' | 'broken',
}));

vi.mock('../../../lib/media', async (importOriginal) => {
  const real = await importOriginal<typeof import('../../../lib/media')>();
  return {
    ...real,
    attachmentStatus: async () => ({ scan: '', detail: '' }),
    attachmentPreview: async () => ({ text: false, pdf: true, size: pdf.size }),
    downloadAttachment: async () => {},
  };
});

// pdf.js itself does not run in jsdom: the document and drawing are stand-ins
vi.mock('../../../lib/pdf', async (importOriginal) => {
  const real = await importOriginal<typeof import('../../../lib/pdf')>();
  return {
    ...real,
    openAttachedPdf: async (id: string) => {
      pdf.opened.push(id);
      if (pdf.fail) throw new real.PdfOpenError(pdf.fail);
      return { numPages: 3 };
    },
    closePdf: () => {
      pdf.closed++;
    },
    drawPdfPage: async () => 100,
    pdfPageSize: async () => ({ width: 595, height: 842 }),
  };
});

beforeEach(() => {
  pdf.size = 1000;
  pdf.opened = [];
  pdf.closed = 0;
  pdf.fail = null;
  setServerFileSettings({ enabled: true, limitMB: 25, scan: false });
});

describe('PdfPreview (first page of an attached PDF)', () => {
  it('shows the first page and the page count, and opens the large view on a click', async () => {
    const { container } = render(<FileBlock content="[bericht.pdf](media:med_ab12)" canEdit />);
    await waitFor(() => expect(screen.getByText('3 Seiten')).toBeTruthy());
    expect(pdf.opened).toEqual(['med_ab12']);
    // The tile's document is closed once its page is drawn
    expect(pdf.closed).toBe(1);
    expect(container.querySelector('[data-file-preview]')).toBeNull();
    fireEvent.click(screen.getByTitle('Groß ansehen'));
    await waitFor(() => expect(screen.getByText('Seite 1 von 3')).toBeTruthy());
    expect(document.querySelectorAll('[data-pdf-page]').length).toBe(3);
    fireEvent.click(screen.getByTitle('Vergrößern (+)'));
    expect(document.querySelector('[data-pdf-zoom]')?.textContent).toBe('125 %');
    fireEvent.click(screen.getByTitle('An die Breite anpassen'));
    expect(document.querySelector('[data-pdf-zoom]')?.textContent).toBe('100 %');
    fireEvent.click(screen.getByLabelText('Schließen'));
    await waitFor(() => expect(document.querySelector('[data-pdf-viewer]')).toBeNull());
    expect(pdf.closed).toBe(2);
  });

  it('loads a large PDF only when asked', async () => {
    pdf.size = 20 * 1024 * 1024;
    render(<FileBlock content="[gross.pdf](media:med_cd34)" canEdit />);
    const load = await screen.findByText(/PDF-Vorschau laden \(20\.0 MB\)/);
    expect(pdf.opened).toEqual([]);
    fireEvent.click(load);
    await waitFor(() => expect(screen.getByText('3 Seiten')).toBeTruthy());
    expect(pdf.opened).toEqual(['med_cd34']);
  });

  it('says when a PDF is protected by a password', async () => {
    pdf.fail = 'password';
    render(<FileBlock content="[geheim.pdf](media:med_ef56)" canEdit />);
    await waitFor(() => expect(screen.getByText('Mit Passwort geschützt: keine Vorschau, nur der Download.')).toBeTruthy());
    expect(screen.getByTitle('geheim.pdf herunterladen')).toBeTruthy();
  });

  it('shows nothing of it while the preview is switched off for the file', async () => {
    const { container } = render(<FileBlock content="[bericht.pdf](media:med_ab12)" canEdit preview={false} />);
    await new Promise((r) => setTimeout(r, 20));
    expect(container.querySelector('[data-pdf-preview]')).toBeNull();
    expect(pdf.opened).toEqual([]);
  });
});
