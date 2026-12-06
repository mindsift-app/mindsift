import { describe, expect, it } from 'vitest';
import {
  clampLines,
  firstMarkedLine,
  formatLines,
  linesFragment,
  MAX_LINE_RANGES,
  parseLines,
  parseLinesFragment,
  setLines,
  shiftLines,
  toggleLine,
} from '../lineRanges';

describe('lineRanges', () => {
  it('parses and normalizes like the server', () => {
    expect(formatLines(parseLines(' 12 , 3-5 ')!)).toBe('3-5,12');
    expect(formatLines(parseLines('3-5,4-8,9')!)).toBe('3-9');
    expect(parseLines('5-3')).toBeNull();
    expect(parseLines('0')).toBeNull();
    expect(parseLines('a')).toBeNull();
    expect(parseLines('200001')).toBeNull();
    expect(parseLines('')).toEqual([]);
    expect(firstMarkedLine('12,3-5')).toBe(3);
  });

  it('toggles single lines and splits ranges', () => {
    expect(toggleLine('', 4)).toBe('4');
    expect(toggleLine('4', 5)).toBe('4-5');
    expect(toggleLine('3-7', 5)).toBe('3-4,6-7');
    expect(toggleLine('5', 5)).toBe('');
    expect(setLines('2', 9, 6, true)).toBe('2,6-9');
  });

  it('refuses more ranges than a bullet may hold', () => {
    let s = '';
    for (let i = 0; i < MAX_LINE_RANGES; i++) s = setLines(s, i * 2 + 1, i * 2 + 1, true)!;
    expect(setLines(s, 100, 100, true)).toBeNull();
  });

  it('shifts marks along with an edit of the code', () => {
    const code = 'a\nb\nc\nd\ne';
    // A line added above the marks moves them down
    expect(shiftLines('3-4', code, 'x\n' + code)).toBe('4-5');
    // Typing inside a marked line keeps it
    expect(shiftLines('3', code, 'a\nb\ncc\nd\ne')).toBe('3');
    // Splitting the last line of a range: the range covers both halves
    expect(shiftLines('2-3', code, 'a\nb\nc1\nc2\nd\ne')).toBe('2-4');
    // A new line below a mark stays unmarked
    expect(shiftLines('3', code, 'a\nb\nc\n\nd\ne')).toBe('3');
    // Deleting marked lines drops their mark, the rest moves up
    expect(shiftLines('2,4-5', code, 'a\nc\nd\ne')).toBe('3-4');
    expect(shiftLines('2', code, 'a\nc\nd\ne')).toBe('');
    // Nothing beyond the last line
    expect(shiftLines('5', code, 'a\nb')).toBe('');
    expect(clampLines('3-5,9', 4)).toBe('3-4');
  });

  it('writes and reads the fragment of a file link', () => {
    expect(linesFragment('3-5,12')).toBe('L3-L5,L12');
    expect(parseLinesFragment('L3-L5,L12')).toBe('3-5,12');
    expect(parseLinesFragment('L3-5')).toBe('3-5');
    expect(parseLinesFragment('top')).toBe('');
  });
});
