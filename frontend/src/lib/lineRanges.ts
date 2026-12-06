// Marked lines of a code block or of an attached file's preview (the block property `lines`): 1-based
// line numbers and ranges written "3-5,12", sorted and merged. Same rules as internal/blockfmt/lines.go,
// which checks them on the server.

/** Ranges a bullet may mark */
export const MAX_LINE_RANGES = 20;
/** The last line that can be marked (the file preview reads no further) */
export const MAX_MARKED_LINE = 200_000;

/** Height of a code block or file preview the user dragged (`height`, CSS px; 0 = automatic): its bounds */
export const MIN_BLOCK_HEIGHT = 60;
export const MAX_BLOCK_HEIGHT = 4000;

export type LineRange = [from: number, to: number];

/** Sorts ranges and merges overlapping and touching ones. */
function merge(ranges: LineRange[]): LineRange[] {
  const sorted = [...ranges].sort((a, b) => a[0] - b[0]);
  const out: LineRange[] = [];
  for (const [a, b] of sorted) {
    const last = out[out.length - 1];
    if (last && a <= last[1] + 1) last[1] = Math.max(last[1], b);
    else out.push([a, b]);
  }
  return out;
}

/** Reads a lines text into normalized ranges; null when it is none (as the server would refuse it). */
export function parseLines(s: string | undefined): LineRange[] | null {
  const text = (s || '').trim();
  if (!text) return [];
  const ranges: LineRange[] = [];
  for (const raw of text.split(',')) {
    const m = /^\s*(\d+)\s*(?:-\s*(\d+)\s*)?$/.exec(raw);
    if (!m) return null;
    const a = Number(m[1]);
    const b = m[2] !== undefined ? Number(m[2]) : a;
    if (a < 1 || b < a || b > MAX_MARKED_LINE) return null;
    ranges.push([a, b]);
  }
  const merged = merge(ranges);
  return merged.length > MAX_LINE_RANGES ? null : merged;
}

/** Ranges of a stored lines text; nothing when it cannot be read. */
export function lineRanges(s: string | undefined): LineRange[] {
  return parseLines(s) ?? [];
}

export function formatLines(ranges: LineRange[]): string {
  return merge(ranges)
    .map(([a, b]) => (a === b ? String(a) : `${a}-${b}`))
    .join(',');
}

export function isMarked(ranges: LineRange[], line: number): boolean {
  return ranges.some(([a, b]) => line >= a && line <= b);
}

/** The first marked line, or 0 without marks. */
export function firstMarkedLine(s: string | undefined): number {
  return lineRanges(s)[0]?.[0] ?? 0;
}

/**
 * Marks lines from..to (in any order), or takes the mark off them with mark false. Returns the new text,
 * or null when it would hold more ranges than a bullet may.
 */
export function setLines(s: string | undefined, from: number, to: number, mark: boolean): string | null {
  const a = Math.max(1, Math.min(from, to));
  const b = Math.min(MAX_MARKED_LINE, Math.max(from, to));
  if (a > b) return formatLines(lineRanges(s));
  let ranges = lineRanges(s);
  if (mark) {
    ranges = merge([...ranges, [a, b]]);
  } else {
    const out: LineRange[] = [];
    for (const [x, y] of ranges) {
      if (y < a || x > b) out.push([x, y]);
      else {
        if (x < a) out.push([x, a - 1]);
        if (y > b) out.push([b + 1, y]);
      }
    }
    ranges = out;
  }
  return ranges.length > MAX_LINE_RANGES ? null : formatLines(ranges);
}

/** Marks line or takes its mark off (a double click on its number). */
export function toggleLine(s: string | undefined, line: number): string | null {
  return setLines(s, line, line, !isMarked(lineRanges(s), line));
}

/** Drops what lies beyond line last (a code block that got shorter). */
export function clampLines(s: string | undefined, last: number): string {
  const out: LineRange[] = [];
  for (const [a, b] of lineRanges(s)) {
    if (a > last) break;
    out.push([a, Math.min(b, last)]);
  }
  return formatLines(out);
}

/**
 * Moves the marks of a code block along with an edit of its text: lines above and below the changed part
 * keep their marks (those below move with the lines added or removed), a mark on removed lines goes, and a
 * range that ends on the changed part covers what replaced it.
 */
export function shiftLines(s: string | undefined, before: string, after: string): string {
  const ranges = lineRanges(s);
  if (ranges.length === 0 || before === after) return formatLines(ranges);
  const oldLines = before.split('\n');
  const newLines = after.split('\n');
  let prefix = 0;
  while (prefix < oldLines.length && prefix < newLines.length && oldLines[prefix] === newLines[prefix]) prefix++;
  let suffix = 0;
  const room = Math.min(oldLines.length, newLines.length) - prefix;
  while (suffix < room && oldLines[oldLines.length - 1 - suffix] === newLines[newLines.length - 1 - suffix]) suffix++;
  const oldEnd = oldLines.length - suffix; // last line of the changed part (old numbering)
  const newEnd = newLines.length - suffix;
  const delta = newLines.length - oldLines.length;
  const middle = newEnd > prefix; // the changed part still has lines
  const out: LineRange[] = [];
  for (const [a, b] of ranges) {
    const from = a <= prefix ? a : a > oldEnd ? a + delta : middle ? Math.min(a, newEnd) : prefix + 1;
    const to = b <= prefix ? b : b > oldEnd ? b + delta : middle ? (b === oldEnd ? newEnd : Math.min(b, newEnd)) : prefix;
    if (from <= to) out.push([from, to]);
  }
  return clampLines(formatLines(out), newLines.length);
}

/** The fragment of a file link: "L3-L5,L12" */
export function linesFragment(s: string | undefined): string {
  return lineRanges(s)
    .map(([a, b]) => (a === b ? `L${a}` : `L${a}-L${b}`))
    .join(',');
}

/** Reads a file link's fragment ("L3-L5,L12", also "L3-5") back into a lines text; '' when it is none. */
export function parseLinesFragment(frag: string): string {
  if (!/^L\d/i.test(frag)) return '';
  const ranges = parseLines(frag.replace(/L/gi, ''));
  return ranges ? formatLines(ranges) : '';
}

// The fragment of marked lines at the end of a file link
const MEDIA_FRAGMENT_RE = /(\(media:med_[0-9a-f]+)#([Ll0-9,-]*)\)$/;

/** Takes the marked lines off a file link ("[a.log](media:id#L3-L5)" → content without them, "3-5"). */
export function splitLinesFragment(content: string): { content: string; lines: string } {
  const trimmed = content.trim();
  const m = MEDIA_FRAGMENT_RE.exec(trimmed);
  if (!m) return { content, lines: '' };
  return { content: trimmed.slice(0, m.index) + m[1] + ')', lines: parseLinesFragment(m[2]) };
}

/** Adds marked lines to a file link as its fragment (copying as Markdown). */
export function withLinesFragment(content: string, lines: string | undefined): string {
  const frag = linesFragment(lines);
  return frag && content.endsWith(')') ? `${content.slice(0, -1)}#${frag})` : content;
}
