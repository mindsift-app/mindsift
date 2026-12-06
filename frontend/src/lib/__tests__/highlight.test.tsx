import { describe, it, expect } from 'vitest';
import { render } from '@testing-library/react';
import { renderInlineMarkdown } from '../markdown';
import { htmlHasCodeBlock, htmlToMarkdown } from '../pasteHtml';
import { toggleMark } from '../inlineFormat';

// ==highlighted== text (Obsidian's highlighter): shown, pasted from <mark>, toggled by the slash commands

describe('highlighted text', () => {
  it('renders ==text== as a mark in the theme colour, with markdown inside', () => {
    const { container } = render(<div>{renderInlineMarkdown('Das ist ==sehr **wichtig**== heute')}</div>);
    const mark = container.querySelector('mark.mark-highlight');
    expect(mark?.textContent).toBe('sehr wichtig');
    expect(mark?.querySelector('strong')).toBeTruthy();
    expect(container.textContent).toBe('Das ist sehr wichtig heute');
  });

  it('leaves comparisons and empty pairs alone', () => {
    for (const text of ['a == b', 'x ==== y', 'if (a == b) == c']) {
      const { container } = render(<div>{renderInlineMarkdown(text)}</div>);
      expect(container.querySelector('mark')).toBeNull();
      expect(container.textContent).toBe(text);
    }
  });

  it('turns pasted <mark> into ==text==', () => {
    const html = '<p>Bitte <mark>bis Freitag</mark> erledigen</p>';
    expect(htmlHasCodeBlock(html)).toBe(true);
    expect(htmlToMarkdown(html)).toBe('Bitte ==bis Freitag== erledigen');
  });

  it('toggles markings around a selection', () => {
    expect(toggleMark('eins zwei drei', 5, 9, 'highlight')).toEqual({ value: 'eins ==zwei== drei', start: 7, end: 11 });
    expect(toggleMark('eins ==zwei== drei', 7, 11, 'highlight').value).toBe('eins zwei drei');
    expect(toggleMark('eins ==zwei== drei', 5, 13, 'highlight').value).toBe('eins zwei drei');
    // A space taken along by a double click stays outside
    expect(toggleMark('eins zwei drei', 5, 10, 'code').value).toBe('eins `zwei` drei');
    expect(toggleMark('eins zwei', 5, 9, 'bold').value).toBe('eins **zwei**');
    expect(toggleMark('eins **zwei**', 7, 11, 'bold').value).toBe('eins zwei');
    expect(toggleMark('eins zwei', 5, 9, 'italic').value).toBe('eins *zwei*');
    expect(toggleMark('ab', 1, 1, 'highlight')).toEqual({ value: 'a====b', start: 3, end: 3 });
  });
});
