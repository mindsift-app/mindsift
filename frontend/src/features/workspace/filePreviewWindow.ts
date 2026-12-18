import type { AttachmentPreview } from '../../lib/media';

/** Lines one click on "load more" adds (what the server sends at most per request) */
export const PREVIEW_STEP = 100;
/** Lines the open preview keeps at most; loading more drops as many at the other end */
export const PREVIEW_LOADED_MAX = 1000;

export type PreviewDirection = 'up' | 'down';

/** The request for the lines before ('up') or after ('down') the loaded ones; null: there are none. */
export function moreRequest(p: AttachmentPreview | null, dir: PreviewDirection): { from: number; lines: number } | null {
  const lines = p?.lines ?? [];
  if (!p?.text || lines.length === 0) return null;
  const start = p.from || 1;
  if (dir === 'up') {
    if (start <= 1) return null;
    const from = Math.max(1, start - PREVIEW_STEP);
    return { from, lines: start - from };
  }
  if (!p.more) return null;
  return { from: start + lines.length, lines: PREVIEW_STEP };
}

/**
 * The loaded lines with the ones got before ('up') or after ('down') them. Over PREVIEW_LOADED_MAX it drops
 * the lines at the other end (they load again from there). Lines that do not join on are left out.
 */
export function mergePreview(p: AttachmentPreview, got: AttachmentPreview, dir: PreviewDirection): AttachmentPreview {
  const lines = p.lines ?? [];
  const start = p.from || 1;
  const gotLines = got.text ? (got.lines ?? []) : [];
  const gotFrom = got.from || 1;
  if (dir === 'up') {
    if (gotLines.length === 0 || gotFrom + gotLines.length !== start) return p;
    const all = gotLines.concat(lines);
    if (all.length <= PREVIEW_LOADED_MAX) return { ...p, from: gotFrom, lines: all };
    return { ...p, from: gotFrom, lines: all.slice(0, PREVIEW_LOADED_MAX), more: true };
  }
  if (gotFrom !== start + lines.length) return p;
  // Nothing more: the end of the file, or as far as the server reads (MaxMarkedLine, previewScanBytes)
  if (gotLines.length === 0) return { ...p, more: false };
  const all = lines.concat(gotLines);
  const drop = Math.max(0, all.length - PREVIEW_LOADED_MAX);
  return { ...p, from: start + drop, lines: all.slice(drop), more: Boolean(got.more) };
}
