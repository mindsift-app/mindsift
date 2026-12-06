import { describe, it, expect } from 'vitest';
import {
  blocksToClipboard,
  blocksToMarkdown,
  OUTLINE_CLIPBOARD_TYPE,
  ownClipboardText,
  putOnClipboard,
  rememberCopied,
} from '../outlineMarkdown';
import { parsePastedLines } from '../pasteOutline';
import type { DocumentBlock } from '../types';

const b = (type: DocumentBlock['type'], content: string, level = 0, extra: Partial<DocumentBlock> = {}): DocumentBlock => ({
  id: Math.random().toString(36).slice(2),
  type,
  content,
  level,
  ...extra,
});

describe('blocksToMarkdown', () => {
  it('writes warnings and errors as Obsidian callouts', () => {
    const md = blocksToMarkdown([b('warning', 'Strom vorher abschalten', 0), b('text', 'Server', 0), b('error', 'Backup fehlgeschlagen', 1)]);
    expect(md).toBe(['> [!warning]', '> Strom vorher abschalten', '', 'Server', '- > [!failure] Backup fehlgeschlagen'].join('\n'));
  });

  it('writes a nested list with to-dos, headings and code', () => {
    const md = blocksToMarkdown([
      b('h2', 'Umzug', 0),
      b('bullet', 'Server', 1),
      b('todo', 'Backup prüfen', 2, { checked: true }),
      b('todo', 'DNS umstellen', 2),
      b('numbered', 'Erstens', 1),
      b('code', 'docker compose up -d', 1, { lang: 'bash' }),
    ]);
    expect(md).toBe(
      ['## Umzug', '', '- Server', '\t- [x] Backup prüfen', '\t- [ ] DNS umstellen', '1. Erstens', '```bash', 'docker compose up -d', '```'].join('\n')
    );
  });

  it('starts a copied branch at the left margin', () => {
    expect(blocksToMarkdown([b('bullet', 'Ast', 3), b('bullet', 'Kind', 4), b('bullet', 'Enkel', 5)])).toBe('Ast\n- Kind\n\t- Enkel');
  });

  it('writes the top level as paragraphs and headings, the indented bullets as lists', () => {
    const md = blocksToMarkdown([
      b('h1', 'Projekt', 0),
      b('text', 'Ziel des Projekts', 0),
      b('text', 'Teil A', 1),
      b('numbered', 'Schritt eins', 2),
      b('numbered', 'Schritt zwei', 2),
      b('text', 'Zweiter Absatz', 0),
      b('todo', 'Offen', 0),
      b('text', 'Detail', 1),
    ]);
    expect(md).toBe(
      ['# Projekt', '', 'Ziel des Projekts', '- Teil A', '\t1. Schritt eins', '\t1. Schritt zwei', '', 'Zweiter Absatz', '', '- [ ] Offen', '\t- Detail'].join('\n')
    );
  });

  it('pasted back, it gives the same bullets', () => {
    // 'text' is the plain bullet of a note
    const blocks = [b('text', 'Eins', 0), b('text', 'Zwei', 1), b('todo', 'Drei', 2, { checked: true }), b('text', 'Vier', 0)];
    const items = parsePastedLines(blocksToMarkdown(blocks).split('\n'));
    expect(items.map((i) => [i.type, i.content, i.indent, Boolean(i.checked)])).toEqual([
      ['text', 'Eins', 0, false],
      ['text', 'Zwei', 1, false],
      ['todo', 'Drei', 2, true],
      ['text', 'Vier', 0, false],
    ]);
  });

  it('pasted back, paragraphs and their lists keep their levels', () => {
    const blocks = [
      b('text', 'Ziel', 0),
      b('text', 'Teil A', 1),
      b('numbered', 'Schritt', 2),
      b('text', 'Zweiter Absatz', 0),
      b('h2', 'Abschnitt', 0),
      b('text', 'Punkt', 1),
      b('text', 'Schluss', 0),
    ];
    const items = parsePastedLines(blocksToMarkdown(blocks).split('\n'));
    expect(items.map((i) => [i.type, i.content, i.indent])).toEqual([
      ['text', 'Ziel', 0],
      ['text', 'Teil A', 1],
      ['numbered', 'Schritt', 2],
      ['text', 'Zweiter Absatz', 0],
      ['h2', 'Abschnitt', 0],
      ['text', 'Punkt', 1],
      ['text', 'Schluss', 1],
    ]);
  });

  it('a top-level to-do right after a paragraph pastes back under it (like any list after an intro)', () => {
    const items = parsePastedLines(blocksToMarkdown([b('text', 'Einleitung', 0), b('todo', 'Offen', 0)]).split('\n'));
    expect(items.map((i) => [i.type, i.indent])).toEqual([
      ['text', 0],
      ['todo', 1],
    ]);
  });

  // Fenced blocks paste back on the level of their section, nested ones too (same as code)
  it('a copied drawing pastes back as a drawing', () => {
    const model = '{"v":1,"els":[{"id":"a","ver":1,"t":"rect","x":0,"y":0,"w":10,"h":10,"s":"main","f":"none","sw":2,"txt":"Box"}]}';
    const md = blocksToMarkdown([b('drawing', model, 0), b('text', 'Darunter', 0), b('drawing', model, 1)]);
    expect(md.split('\n')[0]).toBe('```mindsift-canvas');
    const items = parsePastedLines(md.split('\n'));
    expect(items.map((i) => [i.type, i.indent])).toEqual([
      ['drawing', 0],
      ['text', 0],
      ['drawing', 0],
    ]);
    expect(JSON.parse(items[2].content).els[0].txt).toBe('Box');
  });

  it('copied code blocks paste back as code blocks with their language, nested ones in their item', () => {
    const blocks = [
      b('code', 'docker compose up -d', 0, { lang: 'bash' }),
      b('text', 'Firewall', 0),
      b('text', 'Regeln', 1),
      b('code', 'pass in on $int_if\n\tblock all', 2, { lang: 'OpenBSD-pf' }),
      b('text', 'Ende', 0),
    ];
    const items = parsePastedLines(blocksToMarkdown(blocks).split('\n'));
    expect(items.map((i) => [i.type, i.content, i.indent, i.lang])).toEqual([
      ['code', 'docker compose up -d', 0, 'bash'],
      ['text', 'Firewall', 0, undefined],
      ['text', 'Regeln', 1, undefined],
      ['code', 'pass in on $int_if\n\tblock all', 2, 'OpenBSD-pf'],
      ['text', 'Ende', 0, undefined],
    ]);
  });

  it('a mindsift-canvas fence without a valid model stays text', () => {
    const items = parsePastedLines(['```mindsift-canvas', 'kein Modell', '```']);
    expect(items[0].type).toBe('text');
  });
  it('writes a table as a block of its own, indented in a list with blank lines around it', () => {
    const table = '| Name | Wert |\n| --- | --- |\n| a\\|b | 1 |';
    const md = blocksToMarkdown([b('table', table, 0), b('text', 'Liste', 0), b('text', 'Punkt', 1), b('table', table, 2), b('text', 'Weiter', 1)]);
    expect(md).toBe(
      [
        '| Name | Wert |',
        '| --- | --- |',
        '| a\\|b | 1 |',
        '',
        'Liste',
        '- Punkt',
        '',
        '\t| Name | Wert |',
        '\t| --- | --- |',
        '\t| a\\|b | 1 |',
        '',
        '- Weiter',
      ].join('\n')
    );
  });

  it('tables paste back as tables on their levels (round trip)', () => {
    const table = '| Name | Wert |\n| --- | :---: |\n| [[Notiz#doc_1\\|Text]] | 1 |';
    const blocks = [
      b('text', 'Absatz', 0),
      b('text', 'Punkt', 1),
      b('table', table, 2),
      b('text', 'Weiter', 1),
      b('table', table, 0),
      b('todo', 'Danach', 0),
      b('h2', 'Abschnitt', 0),
      b('table', table, 1),
    ];
    const items = parsePastedLines(blocksToMarkdown(blocks).split('\n'));
    expect(items.map((i) => [i.type, i.content, i.indent])).toEqual([
      ['text', 'Absatz', 0],
      ['text', 'Punkt', 1],
      ['table', table, 2],
      ['text', 'Weiter', 1],
      ['table', table, 0],
      ['todo', 'Danach', 0],
      ['h2', 'Abschnitt', 0],
      ['table', table, 1],
    ]);
  });
});

describe('blocksToClipboard', () => {
  const blocks = [b('text', 'Zugang {{secret:sec1}}', 0), b('text', 'PIN {{secret:sec2}} und Ende', 1)];

  it('masks hidden values in the Markdown and keeps their references in the own format', () => {
    const clip = blocksToClipboard(blocks);
    expect(clip.text).toBe('Zugang ••••\n- PIN •••• und Ende');
    expect(clip.own).toBe('Zugang {{secret:sec1}}\n- PIN {{secret:sec2}} und Ende');
    // Pasted back, the own format gives the bullets with their references
    expect(parsePastedLines(clip.own!.split('\n')).map((i) => [i.content, i.indent])).toEqual([
      ['Zugang {{secret:sec1}}', 0],
      ['PIN {{secret:sec2}} und Ende', 1],
    ]);
  });

  it('has no own format when the bullets hold no hidden value', () => {
    expect(blocksToClipboard([b('text', 'Eins'), b('text', 'Zwei', 1)])).toEqual({ text: 'Eins\n- Zwei', own: null });
  });

  it('puts the own format on the clipboard only next to the plain text', () => {
    const data = new Map<string, string>();
    const dt = { setData: (type: string, v: string) => data.set(type, v) } as unknown as DataTransfer;
    putOnClipboard(dt, blocksToClipboard(blocks));
    expect(data.get('text/plain')).toBe('Zugang ••••\n- PIN •••• und Ende');
    expect(data.get(OUTLINE_CLIPBOARD_TYPE)).toContain('{{secret:sec2}}');
    data.clear();
    putOnClipboard(dt, blocksToClipboard([b('text', 'Eins'), b('text', 'Zwei')]));
    expect([...data.keys()]).toEqual(['text/plain']);
  });

  it('takes the own format from the last copy when the clipboard kept only the plain text', () => {
    const clipboard = (data: Record<string, string>) => ({ getData: (type: string) => data[type] ?? '' }) as unknown as DataTransfer;
    const clip = blocksToClipboard(blocks);
    rememberCopied(clip);
    expect(ownClipboardText(clipboard({ text: clip.text.replace(/\n/g, '\r\n') }))).toBe(clip.own);
    expect(ownClipboardText(clipboard({ text: 'Zugang ••••' }))).toBe('');
    expect(ownClipboardText(clipboard({ text: clip.text, [OUTLINE_CLIPBOARD_TYPE]: 'X {{secret:sec9}}' }))).toBe('X {{secret:sec9}}');
    rememberCopied(blocksToClipboard([b('text', 'Eins'), b('text', 'Zwei')]));
    expect(ownClipboardText(clipboard({ text: clip.text }))).toBe('');
  });

  it('carries marked lines in the fence and in a file link, and reads them back', () => {
    const md = blocksToMarkdown([
      b('code', 'a: 1\nb: 2\nc: 3', 0, { lang: 'yaml', lines: '2-3' }),
      b('text', 'Logs'),
      b('file', '[nginx.log](media:med_ab12)', 1, { lines: '3-5,12' }),
      b('code', 'x', 1, { lines: '1' }),
    ]);
    expect(md).toContain('```yaml {2-3}');
    expect(md).toContain('[nginx.log](media:med_ab12#L3-L5,L12)');
    expect(md).toContain('``` {1}');
    const back = parsePastedLines(md.split('\n'));
    expect(back.find((i) => i.type === 'code' && i.lang === 'yaml')).toMatchObject({ content: 'a: 1\nb: 2\nc: 3', lines: '2-3' });
    expect(back.find((i) => i.type === 'file')).toMatchObject({ content: '[nginx.log](media:med_ab12)', lines: '3-5,12' });
    expect(back.filter((i) => i.type === 'code')[1]).toMatchObject({ content: 'x', lines: '1', lang: '' });
  });
});
