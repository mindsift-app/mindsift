import { describe, it, expect } from 'vitest';
import type { DocumentBlock } from '../../types';
import { DocSyncEngine } from '../engine';
import { applyOp, Doc, emptyDoc, Op, Result } from '../model';
import { MemoryStorage } from '../persist';
import type { PushChannel } from '../push';
import { clearUndoHistories, keepUndoHistory, takeUndoHistory, UNDO_HISTORY_NOTES } from '../undoHistory';
import { LogEntry, SyncRequest, Transport, TransportError } from '../transport';
import { moveBranch } from '../../outlineList';

/** Minimal stand-in server (same rules as the Go server, plus configurable leases of others). */
class Server {
  doc: Doc = emptyDoc();
  log: LogEntry[] = [];
  results = new Map<string, Result>();
  othersLeases: { blockId: string; userId: string; name: string }[] = [];
  /** What the server makes of an operation before applying it (the Go server's gates) */
  gate?: (op: Op) => Op;

  constructor(blocks: [string, string][]) {
    blocks.forEach(([id, content], i) => this.apply({ opId: `seed${i}`, kind: 'insert', blockId: id, parentId: '', orderKey: `a${i}`, content }, 'seed'));
  }
  apply(op: Op, by: string): Result {
    const known = this.results.get(op.opId);
    if (known) return known;
    const { effects, result } = applyOp(this.doc, op, by);
    for (const e of effects) this.log.push({ seq: this.log.length + 1, userId: by, clientId: by, opId: op.opId, effect: e });
    if (effects.length) result.seq = this.log.length;
    this.results.set(op.opId, result);
    return result;
  }
  transport(): Transport {
    return {
      snapshot: async () => ({
        docId: 'd',
        title: this.doc.title,
        titleVersion: this.doc.titleVersion,
        headSeq: this.log.length,
        blocks: Array.from(this.doc.blocks.values()).map((b) => ({ ...b, props: { ...b.props } })),
        role: 'owner',
        shared: true,
      }),
      sync: async (_id: string, body: SyncRequest) => {
        if (!body) throw new TransportError('x', 0);
        const results = body.ops.map((op) => this.apply(this.gate ? this.gate(op) : op, body.clientId));
        return {
          results,
          ops: this.log.filter((e) => e.seq > body.lastSeq),
          headSeq: this.log.length,
          hasMore: false,
          role: 'owner',
          shared: true,
          sessions: 2,
          presence: [],
          leases: { granted: [], denied: [], others: this.othersLeases },
        };
      },
      leave: async () => {},
      changes: async () => ({ headSeq: this.log.length, changed: false }),
    };
  }
}

let clock = 1_000_000;
async function engineFor(server: Server) {
  const e = new DocSyncEngine('d', { transport: server.transport(), storage: new MemoryStorage(), manual: true, now: () => clock });
  await e.start();
  return e;
}
const flat = (e: DocSyncEngine) => e.getState().blocks;
const texts = (e: DocSyncEngine) => flat(e).map((b) => b.content);
function edit(e: DocSyncEngine, fn: (b: DocumentBlock[]) => DocumentBlock[]) {
  e.applyFlat(fn(flat(e).map((b) => ({ ...b }))));
}

describe('undo/redo', () => {
  it('groups typing in one block and reverts it in one step', async () => {
    const server = new Server([['a', 'Hallo']]);
    const e = await engineFor(server);
    edit(e, (b) => [{ ...b[0], content: 'Hallo W' }]);
    clock += 300;
    edit(e, (b) => [{ ...b[0], content: 'Hallo Welt' }]);
    expect(e.undo().ok).toBe(true);
    expect(texts(e)).toEqual(['Hallo']);
    expect(e.getState().canUndo).toBe(false);
    expect(e.redo().ok).toBe(true);
    expect(texts(e)).toEqual(['Hallo Welt']);
    await e.syncNow();
    expect(server.doc.blocks.get('a')!.content).toBe('Hallo Welt');
  });

  it('groups typing in a code block with marked lines, the marks moving along, into one step', async () => {
    const server = new Server([['a', 'eins\nzwei']]);
    const e = await engineFor(server);
    edit(e, (b) => [{ ...b[0], type: 'code', lines: '2' }]);
    clock += 5000;
    // Typing; Enter at the start moves the mark one line down (useBlockEditing.ts sends both together)
    edit(e, (b) => [{ ...b[0], content: 'eins\nzwei!' }]);
    clock += 300;
    edit(e, (b) => [{ ...b[0], content: '\neins\nzwei!', lines: '3' }]);
    clock += 300;
    edit(e, (b) => [{ ...b[0], content: 'neu\neins\nzwei!', lines: '3' }]);
    expect(e.undo().ok).toBe(true);
    expect(texts(e)).toEqual(['eins\nzwei']);
    expect(flat(e)[0].lines || '').toBe('2');
    expect(flat(e)[0].type).toBe('code');
    expect(e.redo().ok).toBe(true);
    expect(texts(e)).toEqual(['neu\neins\nzwei!']);
    expect(flat(e)[0].lines).toBe('3');
  });

  it('separates typing steps after a pause', async () => {
    const server = new Server([['a', '']]);
    const e = await engineFor(server);
    edit(e, (b) => [{ ...b[0], content: 'Eins' }]);
    clock += 2000;
    edit(e, (b) => [{ ...b[0], content: 'Eins Zwei' }]);
    e.undo();
    expect(texts(e)).toEqual(['Eins']);
  });

  it('undoes inserting and deleting blocks', async () => {
    const server = new Server([['a', 'Erster']]);
    const e = await engineFor(server);
    edit(e, (b) => [...b, { id: 'n', type: 'bullet', content: 'Neu', level: 0 }]);
    clock += 2000;
    edit(e, (b) => b.filter((x) => x.id !== 'a'));
    expect(texts(e)).toEqual(['Neu']);
    e.undo();
    expect(texts(e)).toEqual(['Erster', 'Neu']);
    e.undo();
    expect(texts(e)).toEqual(['Erster']);
    await e.syncNow();
    expect(server.doc.blocks.get('a')!.deleted).toBe(false);
    expect(server.doc.blocks.get('n')!.deleted).toBe(true);
  });

  it('undoes deleting a selection whose last bullet had children (they moved up)', async () => {
    const server = new Server([['a', 'Alpha'], ['b', 'Beta'], ['c', 'Gamma'], ['e', 'Ende']]);
    server.apply({ opId: 'kid', kind: 'insert', blockId: 'd', parentId: 'c', orderKey: 'a0', content: 'Kind' }, 'seed');
    const e = await engineFor(server);
    // As OutlinerTree does: the first bullet gets the merged text, the last goes, its child moves along
    edit(e, (b) => b.filter((x) => x.id !== 'c').map((x) => (x.id === 'b' ? { ...x, content: 'Betma' } : x)));
    expect(texts(e)).toEqual(['Alpha', 'Betma', 'Kind', 'Ende']);
    const res = e.undo();
    expect(res.message).toBeUndefined();
    expect(res.ok).toBe(true);
    expect(texts(e)).toEqual(['Alpha', 'Beta', 'Gamma', 'Kind', 'Ende']);
  });

  it('takes back a bullet dragged without its children in one step, the children included', async () => {
    const server = new Server([['a', 'Arbeit'], ['u', 'Urlaub']]);
    server.apply({ opId: 'k1', kind: 'insert', blockId: 'b', parentId: 'a', orderKey: 'a0', content: 'Bericht' }, 'seed');
    server.apply({ opId: 'k2', kind: 'insert', blockId: 'f', parentId: 'a', orderKey: 'a1', content: 'Folien' }, 'seed');
    const e = await engineFor(server);
    const shape = () => flat(e).map((b) => `${b.content}:${b.level}`).join(' ');
    expect(shape()).toBe('Arbeit:0 Bericht:1 Folien:1 Urlaub:0');
    // As OutlinerTree does with Ctrl held: Arbeit alone in front of Urlaub, its children move up
    edit(e, (b) => moveBranch(b, 'a', { beforeId: 'u' }, 0, true));
    expect(shape()).toBe('Bericht:0 Folien:0 Arbeit:0 Urlaub:0');
    await e.syncNow();
    const onServer = (id: string) => server.doc.blocks.get(id)!.parentId;
    expect([onServer('b'), onServer('f'), onServer('a')]).toEqual(['', '', '']);
    const res = e.undo();
    expect(res.ok).toBe(true);
    expect(shape()).toBe('Arbeit:0 Bericht:1 Folien:1 Urlaub:0');
    expect(e.getState().canUndo).toBe(false);
    await e.syncNow();
    expect([onServer('b'), onServer('f')]).toEqual(['a', 'a']);
  });

  it('skips undo when someone else changed the block in between', async () => {
    const server = new Server([['a', 'Start']]);
    const e = await engineFor(server);
    edit(e, (b) => [{ ...b[0], content: 'Meins' }]);
    await e.syncNow();
    server.apply({ opId: 'other', kind: 'set_content', blockId: 'a', baseVersion: 2, content: 'Fremd' }, 'other');
    await e.syncNow();
    const res = e.undo();
    expect(res.ok).toBe(false);
    expect(res.message).toMatch(/jemand anderem/);
    expect(texts(e)).toEqual(['Fremd']);
  });

  it('undoes a paste whose hidden value the server copied under a new id', async () => {
    const server = new Server([['a', 'Start']]);
    // A value of another note becomes a copy in this one (internal/storage/secret_gate.go)
    server.gate = (op) => (op.content ? { ...op, content: op.content.replace('{{secret:fremd}}', '{{secret:eigen}}') } : op);
    const e = await engineFor(server);
    edit(e, (b) => [...b, { id: 'n', type: 'bullet', content: 'IP {{secret:fremd}}', level: 0 }]);
    clock += 2000;
    edit(e, (b) => b.map((x) => (x.id === 'a' ? { ...x, content: 'Start {{secret:fremd}}' } : x)));
    await e.syncNow();
    expect(texts(e)).toEqual(['Start {{secret:eigen}}', 'IP {{secret:eigen}}']);
    expect(e.undo().ok).toBe(true);
    expect(texts(e)).toEqual(['Start', 'IP {{secret:eigen}}']);
    expect(e.undo().ok).toBe(true);
    expect(texts(e)).toEqual(['Start']);
  });

  it('undoes a paste of a picture whose file the server dropped', async () => {
    const server = new Server([['a', 'Start']]);
    // A file the writer may not show becomes its caption or the placeholder (internal/storage/media.go)
    server.gate = (op) =>
      op.content
        ? { ...op, content: op.content.replace('![Urlaub](media:med_f1a2)', 'Urlaub').replace('![](media:med_f2b3)', '(Datei nicht übernommen)') }
        : op;
    const e = await engineFor(server);
    edit(e, (b) => [...b, { id: 'n', type: 'image', content: '![](media:med_f2b3)', level: 0 }]);
    clock += 2000;
    edit(e, (b) => b.map((x) => (x.id === 'a' ? { ...x, content: 'Start ![Urlaub](media:med_f1a2)' } : x)));
    await e.syncNow();
    expect(texts(e)).toEqual(['Start Urlaub', '(Datei nicht übernommen)']);
    expect(e.undo().ok).toBe(true);
    expect(texts(e)).toEqual(['Start', '(Datei nicht übernommen)']);
    expect(e.undo().ok).toBe(true);
    expect(texts(e)).toEqual(['Start']);
  });

  it('undoes a paste whose hidden value the server replaced by the placeholder', async () => {
    const server = new Server([['a', 'Start']]);
    server.gate = (op) => (op.content ? { ...op, content: op.content.replace('{{secret:fremd}}', '(versteckter Wert nicht übernommen)') } : op);
    const e = await engineFor(server);
    edit(e, (b) => [...b, { id: 'n', type: 'bullet', content: 'PIN {{secret:fremd}}', level: 0 }]);
    await e.syncNow();
    expect(texts(e)).toEqual(['Start', 'PIN (versteckter Wert nicht übernommen)']);
    expect(e.undo().ok).toBe(true);
    expect(texts(e)).toEqual(['Start']);
  });

  it('still skips undo when someone else changed the text around a dropped picture', async () => {
    const server = new Server([['a', 'Start']]);
    server.gate = (op) => (op.content ? { ...op, content: op.content.replace('![](media:med_f3c4)', '') } : op);
    const e = await engineFor(server);
    edit(e, (b) => [{ ...b[0], content: 'Start ![](media:med_f3c4)' }]);
    await e.syncNow();
    server.apply({ opId: 'other', kind: 'set_content', blockId: 'a', baseVersion: 2, content: 'Anders ' }, 'other');
    await e.syncNow();
    expect(e.undo().ok).toBe(false);
    expect(texts(e)).toEqual(['Anders ']);
  });

  it('still skips undo when someone else put another hidden value into the bullet', async () => {
    const server = new Server([['a', 'Start']]);
    const e = await engineFor(server);
    edit(e, (b) => [{ ...b[0], content: 'Start {{secret:meins}}' }]);
    await e.syncNow();
    server.apply({ opId: 'other', kind: 'set_content', blockId: 'a', baseVersion: 2, content: 'Anders {{secret:meins}}' }, 'other');
    await e.syncNow();
    expect(e.undo().ok).toBe(false);
    expect(texts(e)).toEqual(['Anders {{secret:meins}}']);
  });

  it('skips undo on a block someone else is editing', async () => {
    const server = new Server([['a', 'Start']]);
    const e = await engineFor(server);
    edit(e, (b) => [{ ...b[0], content: 'Meins' }]);
    await e.syncNow();
    server.othersLeases = [{ blockId: 'a', userId: 'u2', name: 'Anna' }];
    await e.syncNow();
    const res = e.undo();
    expect(res.ok).toBe(false);
    expect(res.message).toMatch(/Anna/);
    expect(texts(e)).toEqual(['Meins']);
  });
});

describe('undo of a slash command', () => {
  const types = (e: DocSyncEngine) => flat(e).map((b) => b.type);

  it('takes back the command and the typed "/code" in one step, redo brings the code block back', async () => {
    const server = new Server([['a', 'Einkaufen']]);
    const e = await engineFor(server);
    clock += 2000;
    edit(e, (b) => [{ ...b[0], content: 'Einkaufen /co' }]);
    clock += 300;
    edit(e, (b) => [{ ...b[0], content: 'Einkaufen /code' }]);
    clock += 300;
    e.slashCommand('a', 'Einkaufen ', () => edit(e, (b) => [{ ...b[0], content: 'Einkaufen ', type: 'code' }]));
    expect(types(e)).toEqual(['code']);

    expect(e.undo().ok).toBe(true);
    expect(texts(e)).toEqual(['Einkaufen ']);
    expect(types(e)).not.toContain('code');
    expect(e.undo().ok).toBe(true);
    expect(texts(e)).toEqual(['Einkaufen']);

    expect(e.redo().ok).toBe(true);
    expect(e.redo().ok).toBe(true);
    expect(texts(e)).toEqual(['Einkaufen ']);
    expect(types(e)).toEqual(['code']);
  });

  it('typing before the slash in the same burst stays one step of its own', async () => {
    const server = new Server([['a', '']]);
    const e = await engineFor(server);
    edit(e, (b) => [{ ...b[0], content: 'Hallo' }]);
    clock += 300;
    edit(e, (b) => [{ ...b[0], content: 'Hallo /h1' }]);
    clock += 300;
    e.slashCommand('a', 'Hallo ', () => edit(e, (b) => [{ ...b[0], content: 'Hallo ', type: 'h1' }]));

    e.undo();
    expect(texts(e)).toEqual(['Hallo ']);
    expect(types(e)).not.toContain('h1');
    e.undo();
    expect(texts(e)).toEqual(['']);
    expect(e.getState().canUndo).toBe(false);
  });

  it('goes straight back when the typed command reached the engine only with the command itself', async () => {
    const server = new Server([['a', 'Notiz']]);
    const e = await engineFor(server);
    // The field's debounce had not sent "/todo" yet
    e.slashCommand('a', 'Notiz', () => edit(e, (b) => [{ ...b[0], content: 'Notiz', type: 'todo' }]));
    e.undo();
    expect(texts(e)).toEqual(['Notiz']);
    expect(types(e)).not.toContain('todo');
    expect(e.getState().canUndo).toBe(false);
  });

  it('a command that only removes the typed text (a dialog follows) leaves no step for the typing', async () => {
    const server = new Server([['a', 'Siehe']]);
    const e = await engineFor(server);
    clock += 2000;
    edit(e, (b) => [{ ...b[0], content: 'Siehe /link' }]);
    clock += 300;
    e.slashCommand('a', 'Siehe ', () => edit(e, (b) => [{ ...b[0], content: 'Siehe ' }]));
    clock += 5000;
    edit(e, (b) => [{ ...b[0], content: 'Siehe [Start](https://example.org)' }]);

    e.undo();
    expect(texts(e)).toEqual(['Siehe ']);
    e.undo();
    expect(texts(e)).toEqual(['Siehe']);
    expect(e.getState().canUndo).toBe(false);
  });
});

describe('conflict copies', () => {
  async function withConflict() {
    const server = new Server([['a', 'Start']]);
    const e = await engineFor(server);
    server.apply({ opId: 'first', kind: 'set_content', blockId: 'a', baseVersion: 1, content: 'Gewinner' }, 'other');
    server.apply({ opId: 'second', kind: 'set_content', blockId: 'a', baseVersion: 1, content: 'Verlierer' }, 'mine');
    await e.syncNow();
    const copy = flat(e).find((b) => b.conflictOf === 'a')!;
    return { server, e, copy };
  }

  it('accepting replaces the original text and removes the copy', async () => {
    const { server, e, copy } = await withConflict();
    expect(e.resolveConflict(copy.id, 'take').ok).toBe(true);
    expect(texts(e)).toEqual(['Verlierer']);
    await e.syncNow();
    expect(server.doc.blocks.get('a')!.content).toBe('Verlierer');
    expect(server.doc.blocks.get(copy.id)!.deleted).toBe(true);
    e.undo();
    expect(texts(e)).toEqual(['Gewinner', 'Verlierer']);
  });

  it('is not started while someone else holds the copy', async () => {
    const { server, e, copy } = await withConflict();
    server.othersLeases = [{ blockId: copy.id, userId: 'u2', name: 'Ben' }];
    await e.syncNow();
    const res = e.resolveConflict(copy.id, 'take');
    expect(res.ok).toBe(false);
    expect(res.message).toMatch(/Ben/);
    expect(texts(e)).toEqual(['Gewinner', 'Verlierer']);
  });

  it('keeping both leaves the original and turns the copy into a normal block right under it', async () => {
    const { server, e, copy } = await withConflict();
    expect(e.resolveConflict(copy.id, 'keep').ok).toBe(true);
    expect(texts(e)).toEqual(['Gewinner', 'Verlierer']);
    expect(flat(e).find((b) => b.id === copy.id)?.conflictOf).toBeUndefined();
    await e.syncNow();
    expect(server.doc.blocks.get('a')!.content).toBe('Gewinner');
    expect(server.doc.blocks.get(copy.id)!.props.conflictOf).toBeFalsy();
  });

  it('keeping both works while someone else holds the original or the copy', async () => {
    const { server, e, copy } = await withConflict();
    server.othersLeases = [
      { blockId: 'a', userId: 'u2', name: 'Ben' },
      { blockId: copy.id, userId: 'u2', name: 'Ben' },
    ];
    await e.syncNow();
    expect(e.resolveConflict(copy.id, 'keep').ok).toBe(true);
    await e.syncNow();
    expect(server.doc.blocks.get(copy.id)!.props.conflictOf).toBeFalsy();
  });

  it('discarding removes only the copy', async () => {
    const { e, copy } = await withConflict();
    e.resolveConflict(copy.id, 'drop');
    expect(texts(e)).toEqual(['Gewinner']);
  });

  it('a copy whose original is gone becomes a normal block', async () => {
    const { server, e, copy } = await withConflict();
    server.apply({ opId: 'del', kind: 'delete', blockId: 'a' }, 'other');
    await e.syncNow();
    e.resolveConflict(copy.id, 'take');
    expect(flat(e).find((b) => b.id === copy.id)?.conflictOf).toBeUndefined();
  });
});

describe('undo history across opening and closing a note', () => {
  const quietPush: PushChannel = { subscribe: () => () => {} };
  const open = async (server: Server, storage: MemoryStorage, userId: string, docId = 'd') => {
    const e = new DocSyncEngine(docId, { transport: server.transport(), storage, push: quietPush, userId, now: () => clock });
    await e.start();
    return e;
  };

  it('keeps undo and redo when the note is closed and opened again, for the same person only', async () => {
    clearUndoHistories();
    const server = new Server([['a', 'Hallo']]);
    const storage = new MemoryStorage();
    const first = await open(server, storage, 'u1');
    edit(first, (b) => [{ ...b[0], content: 'Hallo Welt' }]);
    first.undoExtra = { extract: 'merk dir das' };
    await first.syncNow();
    first.stop();

    // Someone else in the same browser does not get it
    const other = await open(server, storage, 'u2');
    expect(other.getState().canUndo).toBe(false);
    other.stop();

    const again = await open(server, storage, 'u1');
    expect(again.getState().canUndo).toBe(true);
    expect(again.undoExtra).toEqual({ extract: 'merk dir das' });
    expect(again.undo().ok).toBe(true);
    expect(texts(again)).toEqual(['Hallo']);
    expect(again.getState().canRedo).toBe(true);
    again.stop();

    // Logging out forgets it
    clearUndoHistories();
    const afterLogout = await open(server, storage, 'u1');
    expect(afterLogout.getState().canRedo).toBe(false);
    afterLogout.stop();
  });

  it('keeps the last 20 notes', () => {
    clearUndoHistories();
    const step = { inverse: [], checks: [], at: 0 };
    for (let i = 0; i <= UNDO_HISTORY_NOTES; i++) keepUndoHistory('u1', `doc${i}`, { undo: [step], redo: [] });
    expect(takeUndoHistory('u1', 'doc0')).toBeUndefined();
    expect(takeUndoHistory('u1', `doc${UNDO_HISTORY_NOTES}`)?.undo).toHaveLength(1);
  });
});
