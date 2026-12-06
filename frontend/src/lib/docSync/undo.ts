// Undo/redo of the user's own changes. For every action the engine records the inverse operations plus a
// check of the state the action left behind. Undo only runs if that state is still there, i.e. nobody
// else changed the affected blocks in between; otherwise the step is skipped instead of overwriting.
import { applyOp, cloneDoc, Doc, normProps, Op, propsEqual } from './model';
import { sameGatedText } from './gatedText';

// The text a step left behind is still there. References the server's gates rewrote count as the same:
// pasting a bullet from another note, the server gives it copies of its hidden values under new ids, or
// drops files and values the writer may not show (gatedText.ts).
const sameText = (left: string, now: string) => sameGatedText(left, now); // order matters: left is what was sent

export type UndoCheck =
  | { kind: 'content'; blockId: string; content: string }
  | { kind: 'alive'; blockId: string; content: string }
  | { kind: 'deleted'; ids: string[] }
  | { kind: 'place'; blockId: string; parentId: string; orderKey: string; restoreParent: string }
  | { kind: 'props'; blockId: string; type: string; checked: boolean; collapsed: boolean; lang: string; lines: string; height: number }
  | { kind: 'title'; title: string };

export interface UndoStep {
  inverse: Omit<Op, 'opId'>[]; // already in the order to apply
  checks: UndoCheck[];
  at: number;
  textKey?: string; // set for pure typing steps (block ID or '#title'), used to group keystrokes
}

/** Applies ops to a copy of `before` and records how to revert them. */
export function buildStep(before: Doc, ops: Op[], at: number): UndoStep | null {
  const v = cloneDoc(before);
  const inverse: Omit<Op, 'opId'>[] = [];
  const checks: UndoCheck[] = [];
  // Every set_props of the ops only moved a code block's marked lines (nothing else of its props changed)
  let propsOnlyLines = true;

  for (const raw of ops) {
    const op = { ...raw };
    const pre = op.blockId ? v.blocks.get(op.blockId) : undefined;
    const preCopy = pre ? { ...pre, props: { ...pre.props } } : undefined;
    const preTitle = v.title;
    if (op.kind === 'set_content') op.baseVersion = pre?.version ?? 0;
    if (op.kind === 'set_title') op.baseVersion = v.titleVersion;
    const { effects } = applyOp(v, op);
    if (effects.length === 0) continue;
    const post = op.blockId ? v.blocks.get(op.blockId) : undefined;

    switch (op.kind) {
      case 'insert':
        if (post && !post.deleted) {
          inverse.push({ kind: 'delete', blockId: post.id });
          checks.push({ kind: 'alive', blockId: post.id, content: post.content });
        }
        break;
      case 'set_content':
        if (preCopy && post) {
          inverse.push({ kind: 'set_content', blockId: post.id, content: preCopy.content });
          checks.push({ kind: 'content', blockId: post.id, content: post.content });
        }
        break;
      case 'set_props':
        if (preCopy && post) {
          const p = normProps(preCopy.props);
          inverse.push({
            kind: 'set_props',
            blockId: post.id,
            patch: {
              type: preCopy.type,
              checked: !!p.checked,
              collapsed: !!p.collapsed,
              lang: p.lang || '',
              lines: p.lines || '',
              height: p.height || 0,
            },
          });
          const q = normProps(post.props);
          if (preCopy.type !== post.type || !!p.checked !== !!q.checked || !!p.collapsed !== !!q.collapsed || (p.lang || '') !== (q.lang || '') || (p.height || 0) !== (q.height || 0)) {
            propsOnlyLines = false;
          }
          checks.push({
            kind: 'props',
            blockId: post.id,
            type: post.type,
            checked: !!q.checked,
            collapsed: !!q.collapsed,
            lang: q.lang || '',
            lines: q.lines || '',
            height: q.height || 0,
          });
        }
        break;
      case 'move':
        if (preCopy && post) {
          inverse.push({ kind: 'move', blockId: post.id, parentId: preCopy.parentId, orderKey: preCopy.orderKey });
          checks.push({ kind: 'place', blockId: post.id, parentId: post.parentId, orderKey: post.orderKey, restoreParent: preCopy.parentId });
        }
        break;
      case 'delete': {
        const ids = effects.flatMap((e) => (e.kind === 'delete' ? e.ids || [] : []));
        if (ids.length > 0) {
          inverse.push({ kind: 'restore', ids });
          checks.push({ kind: 'deleted', ids });
        }
        break;
      }
      case 'restore': {
        const ids = effects.flatMap((e) => (e.kind === 'restore' ? e.ids || [] : []));
        for (const id of ids) inverse.push({ kind: 'delete', blockId: id });
        for (const id of ids) checks.push({ kind: 'alive', blockId: id, content: v.blocks.get(id)?.content || '' });
        break;
      }
      case 'set_title':
        inverse.push({ kind: 'set_title', title: preTitle });
        checks.push({ kind: 'title', title: v.title });
        break;
    }
  }
  if (inverse.length === 0) return null;
  inverse.reverse();
  // Typing: text of one block, also when it moves that code block's marked lines along (useBlockEditing.ts,
  // a set_props with only `lines` in the same change), so the keystrokes still form one step
  const onlyText =
    ops.some((o) => o.kind === 'set_content') &&
    ops.every((o) => o.kind === 'set_content' || (o.kind === 'set_props' && propsOnlyLines)) &&
    new Set(ops.map((o) => o.blockId)).size === 1;
  const onlyTitle = ops.every((o) => o.kind === 'set_title');
  return { inverse, checks, at, textKey: onlyText ? ops[0].blockId : onlyTitle ? '#title' : undefined };
}

/** Returns the IDs of blocks the step touches whose state no longer matches, or [] if undo is safe. */
export function failedChecks(d: Doc, step: UndoStep): string[] {
  const failed: string[] = [];
  // Blocks the step deleted itself: undoing it restores them, so they may serve as the old parent of a
  // moved block (deleting a selection moves the last bullet's children up and deletes that bullet)
  const restoredByStep = new Set(step.checks.flatMap((c) => (c.kind === 'deleted' ? c.ids : [])));
  for (const c of step.checks) {
    switch (c.kind) {
      case 'content': {
        const b = d.blocks.get(c.blockId);
        if (!b || b.deleted || !sameText(c.content, b.content)) failed.push(c.blockId);
        break;
      }
      case 'alive': {
        const b = d.blocks.get(c.blockId);
        if (!b || b.deleted || !sameText(c.content, b.content)) failed.push(c.blockId);
        break;
      }
      case 'deleted':
        for (const id of c.ids) if (!d.blocks.get(id)?.deleted) failed.push(id);
        break;
      case 'place': {
        const b = d.blocks.get(c.blockId);
        const parent = c.restoreParent ? d.blocks.get(c.restoreParent) : null;
        const parentGone = c.restoreParent && (!parent || (parent.deleted && !restoredByStep.has(c.restoreParent)));
        if (!b || b.deleted || b.parentId !== c.parentId || b.orderKey !== c.orderKey || parentGone) {
          failed.push(c.blockId);
        }
        break;
      }
      case 'props': {
        const b = d.blocks.get(c.blockId);
        if (
          !b ||
          b.deleted ||
          b.type !== c.type ||
          !propsEqual(
            normProps({ ...b.props, conflictOf: undefined, conflictAuthor: undefined }),
            normProps({ checked: c.checked, collapsed: c.collapsed, lang: c.lang, lines: c.lines, height: c.height })
          )
        ) {
          failed.push(c.blockId);
        }
        break;
      }
      case 'title':
        if (d.title !== c.title) failed.push('#title');
        break;
    }
  }
  return failed;
}

/** Block IDs an inverse step would modify (for lease checks). */
export function touchedBlocks(step: UndoStep): string[] {
  const ids = new Set<string>();
  for (const op of step.inverse) {
    if (op.blockId) ids.add(op.blockId);
    for (const id of op.ids || []) ids.add(id);
  }
  return [...ids];
}
