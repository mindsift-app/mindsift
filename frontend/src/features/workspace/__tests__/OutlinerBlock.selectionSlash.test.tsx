import React, { useEffect, useState } from 'react';
import { describe, it, expect } from 'vitest';
import { render, fireEvent, screen, act } from '@testing-library/react';
import { OutlinerTree } from '../OutlinerTree';
import { DocumentBlock } from '../../../lib/types';

// "/" with text marked in a bullet: the menu for the marked text opens and the marking stays; its
// commands wrap the marked text (or take the marking off again)

const shown: { blocks: DocumentBlock[] } = { blocks: [] };
const Harness: React.FC<{ initial: DocumentBlock[] }> = ({ initial }) => {
  const [blocks, setBlocks] = useState(initial);
  useEffect(() => {
    shown.blocks = blocks;
  }, [blocks]);
  return (
    <OutlinerTree
      docId="d1"
      blocks={blocks}
      canEdit
      onUpdateBlock={(b) => setBlocks((p) => p.map((x) => (x.id === b.id ? b : x)))}
      onCreateBlock={(nb) => setBlocks((p) => [...p, nb])}
      onDeleteBlock={(id) => setBlocks((p) => p.filter((x) => x.id !== id))}
      onMoveBlock={() => {}}
    />
  );
};

const mk = (id: string, content: string): DocumentBlock => ({ id, type: 'bullet', content, level: 0, position: 1 });

const select = (ta: HTMLTextAreaElement, start: number, end: number) => {
  ta.focus();
  ta.setSelectionRange(start, end);
};

const settle = () => act(async () => new Promise((r) => setTimeout(r, 200)));

describe('slash commands for marked text', () => {
  it('opens without replacing the marking, filters by what is typed, and highlights', async () => {
    render(<Harness initial={[mk('a', 'Das ist wichtig hier')]} />);
    const ta = screen.getByDisplayValue('Das ist wichtig hier') as HTMLTextAreaElement;
    select(ta, 8, 15);
    fireEvent.keyDown(ta, { key: '/' });
    expect(screen.getByText('Für die Auswahl')).toBeTruthy();
    expect(ta.value).toBe('Das ist wichtig hier');
    expect([ta.selectionStart, ta.selectionEnd]).toEqual([8, 15]);
    for (const key of 'mark') fireEvent.keyDown(ta, { key });
    expect(screen.getByText('/mark')).toBeTruthy();
    expect(screen.getByText('Auswahl markieren (Textmarker)')).toBeTruthy();
    expect(screen.queryByText('Auswahl fett')).toBeNull();
    fireEvent.keyDown(ta, { key: 'Enter' });
    await settle();
    expect(shown.blocks[0].content).toBe('Das ist ==wichtig== hier');
    // The same command on the marked word again takes the marking off
    select(ta, 10, 17);
    fireEvent.keyDown(ta, { key: '/' });
    for (const key of 'highlight') fireEvent.keyDown(ta, { key });
    fireEvent.keyDown(ta, { key: 'Enter' });
    await settle();
    expect(shown.blocks[0].content).toBe('Das ist wichtig hier');
  });

  it('makes the marking bold, italic or inline code (with /code), and Escape keeps the text', async () => {
    render(<Harness initial={[mk('a', 'eins zwei drei')]} />);
    const ta = screen.getByDisplayValue('eins zwei drei') as HTMLTextAreaElement;
    select(ta, 5, 9);
    fireEvent.keyDown(ta, { key: '/' });
    for (const key of 'fett') fireEvent.keyDown(ta, { key });
    fireEvent.keyDown(ta, { key: 'Enter' });
    await settle();
    expect(shown.blocks[0].content).toBe('eins **zwei** drei');

    select(ta, 0, 4);
    fireEvent.keyDown(ta, { key: '/' });
    for (const key of 'code') fireEvent.keyDown(ta, { key });
    expect(screen.getByText('Auswahl als Inline-Code')).toBeTruthy();
    fireEvent.keyDown(ta, { key: 'Enter' });
    await settle();
    expect(shown.blocks[0].content).toBe('`eins` **zwei** drei');
    expect(shown.blocks[0].type).toBe('bullet');

    select(ta, 16, 20);
    fireEvent.keyDown(ta, { key: '/' });
    fireEvent.keyDown(ta, { key: 'k' });
    fireEvent.keyDown(ta, { key: 'Escape' });
    expect(screen.queryByText('Für die Auswahl')).toBeNull();
    expect([ta.selectionStart, ta.selectionEnd]).toEqual([16, 20]);
    expect(ta.value).toBe('`eins` **zwei** drei');
  });

  it('without a marking, /highlight marks the whole bullet and /code stays the code block', async () => {
    render(<Harness initial={[mk('a', 'Ganzer Punkt'), mk('b', 'Code hier')]} />);
    const ta = screen.getByDisplayValue('Ganzer Punkt') as HTMLTextAreaElement;
    ta.focus();
    await act(async () => {
      fireEvent.change(ta, { target: { value: 'Ganzer Punkt /markieren', selectionStart: 23, selectionEnd: 23 } });
    });
    expect(screen.getByText('Ganzen Punkt markieren (Textmarker)')).toBeTruthy();
    fireEvent.keyDown(ta, { key: 'Enter' });
    await settle();
    expect(shown.blocks[0].content).toBe('==Ganzer Punkt==');

    const tb = screen.getByDisplayValue('Code hier') as HTMLTextAreaElement;
    tb.focus();
    await act(async () => {
      fireEvent.change(tb, { target: { value: 'Code hier /code', selectionStart: 15, selectionEnd: 15 } });
    });
    fireEvent.keyDown(tb, { key: 'Enter' });
    await settle();
    expect(shown.blocks[1].type).toBe('code');
  });
});
