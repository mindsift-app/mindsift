// Ctrl/Cmd+B and Ctrl/Cmd+I in a text field (a bullet, a table cell): wraps the selection in ** or *, or
// takes them away when the selection is wrapped already (marks inside or right around it); without a
// selection a pair goes in at the cursor, with the cursor between. Returns the new text and selection.
export function toggleInlineFormat(
  text: string,
  start: number,
  end: number,
  bold: boolean
): { value: string; start: number; end: number } {
  const delim = bold ? '**' : '*';
  if (start >= end) {
    const pair = delim + delim;
    return { value: text.slice(0, start) + pair + text.slice(start), start: start + delim.length, end: start + delim.length };
  }

  const selected = text.slice(start, end);

  if (bold) {
    const isOutside = start >= 2 && end + 2 <= text.length && text.slice(start - 2, start) === '**' && text.slice(end, end + 2) === '**';
    const isInside = selected.length >= 4 && selected.startsWith('**') && selected.endsWith('**');
    if (isOutside) {
      return { value: text.slice(0, start - 2) + selected + text.slice(end + 2), start: start - 2, end: end - 2 };
    }
    if (isInside) {
      const unwrapped = selected.slice(2, -2);
      return { value: text.slice(0, start) + unwrapped + text.slice(end), start, end: start + unwrapped.length };
    }
    return { value: text.slice(0, start) + '**' + selected + '**' + text.slice(end), start: start + 2, end: end + 2 };
  }

  const isOutside =
    start >= 1 &&
    end + 1 <= text.length &&
    text[start - 1] === '*' &&
    text[end] === '*' &&
    (start < 2 || text[start - 2] !== '*') &&
    (end + 1 >= text.length || text[end + 1] !== '*');
  const isInside =
    selected.length >= 2 &&
    selected.startsWith('*') &&
    selected.endsWith('*') &&
    (!selected.startsWith('**') || !selected.endsWith('**') || selected.length < 4);
  if (isOutside) {
    return { value: text.slice(0, start - 1) + selected + text.slice(end + 1), start: start - 1, end: end - 1 };
  }
  if (isInside) {
    const unwrapped = selected.slice(1, -1);
    return { value: text.slice(0, start) + unwrapped + text.slice(end), start, end: start + unwrapped.length };
  }
  return { value: text.slice(0, start) + '*' + selected + '*' + text.slice(end), start: start + 1, end: end + 1 };
}

/** The markings the slash menu puts around marked text: highlighted (==, Obsidian), bold, italic, code */
export type InlineMark = 'highlight' | 'bold' | 'italic' | 'code';

const MARK_DELIM: Record<InlineMark, string> = { highlight: '==', bold: '**', italic: '*', code: '`' };

/**
 * Wraps text[start..end] in the marking, or takes it away when it is there already (right around the
 * selection or as its own first and last characters). Spaces at the ends of the selection stay outside the
 * marking (Markdown would not read "** fett**"). Without a selection a pair goes in, the cursor between.
 */
export function toggleMark(text: string, start: number, end: number, mark: InlineMark): { value: string; start: number; end: number } {
  if (mark === 'bold' || mark === 'italic') {
    // The keyboard shortcut's rules, which tell * from ** apart
    const s = trimSelection(text, start, end);
    return toggleInlineFormat(text, s.start, s.end, mark === 'bold');
  }
  const d = MARK_DELIM[mark];
  if (start >= end) {
    return { value: text.slice(0, start) + d + d + text.slice(start), start: start + d.length, end: start + d.length };
  }
  ({ start, end } = trimSelection(text, start, end));
  const selected = text.slice(start, end);
  const n = d.length;
  if (start >= n && text.slice(start - n, start) === d && text.slice(end, end + n) === d) {
    return { value: text.slice(0, start - n) + selected + text.slice(end + n), start: start - n, end: end - n };
  }
  if (selected.length > 2 * n && selected.startsWith(d) && selected.endsWith(d)) {
    const inner = selected.slice(n, -n);
    return { value: text.slice(0, start) + inner + text.slice(end), start, end: start + inner.length };
  }
  return { value: text.slice(0, start) + d + selected + d + text.slice(end), start: start + n, end: end + n };
}

// The selection without the spaces at its ends (a double click on a word often takes the space after it)
function trimSelection(text: string, start: number, end: number): { start: number; end: number } {
  while (start < end && /\s/.test(text[start])) start++;
  while (end > start && /\s/.test(text[end - 1])) end--;
  return { start, end };
}
