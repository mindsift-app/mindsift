import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { FileBlock } from '../FileBlock';

const downloads = vi.hoisted(() => ({ calls: [] as Array<[string, string]>, fail: false }));

vi.mock('../../../lib/media', async (importOriginal) => {
  const real = await importOriginal<typeof import('../../../lib/media')>();
  return {
    ...real,
    downloadAttachment: async (id: string, name: string) => {
      if (downloads.fail) throw new Error('HTTP 404');
      downloads.calls.push([id, name]);
    },
  };
});

beforeEach(() => {
  downloads.calls = [];
  downloads.fail = false;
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
});
