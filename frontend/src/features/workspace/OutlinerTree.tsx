import React, { useState, useRef, useEffect, useCallback, useMemo, forwardRef, useImperativeHandle } from 'react';
import { guideCounts } from './outlineGuides';
import type { WikiLinkClickHandler } from '../../lib/wikiLink';
import { DocumentBlock, BlockType } from '../../lib/types';
import { OutlinerBlock, BlockLock, PastingImagesNotice } from './OutlinerBlock';
import { OutlinerActionsContext, type OutlinerActions } from './OutlinerActionsContext';
import { mapRenderedOffsetToRaw, rawOffsetAtPoint } from '../../lib/caret';
import { parsePastedLines } from '../../lib/pasteOutline';
import { blocksToClipboard, putOnClipboard, rememberCopied, type OutlineClipboard } from '../../lib/outlineMarkdown';
import { branchEnd, dropLevelRange, OutlineRow, outlineRows, sameOutlineShape, shiftRangeLevels, type BranchDrop } from '../../lib/outlineList';
import { useLatestCallback } from '../../lib/useLatestCallback';
import { flushSync } from 'react-dom';
import { MobileOutlineBar, isTouchOnly } from './MobileOutlineBar';
import { startBranchDragGhost } from './branchDragImage';
import { setBlockDragSingle } from './moveBranchEvent';
import type { ConflictChoice } from '../../lib/docSync/engine';
import { templateBlocks } from '../../lib/noteTemplate';
import { TemplateChoice, TemplatePicker } from './NoteTemplates';
import { useLatestRef } from '../../lib/useLatestRef';
import { useDismiss } from '../../lib/useDismiss';
import { showError } from '../../components/ErrorNotice';
import { errorMessage } from '../../lib/errorMessage';
import { draggedFiles, droppedImages, insertAttachments, insertImages, type PastedImages } from '../../lib/pasteImages';
import { draggedText, droppedText, textDropEffect, transferText } from '../../lib/dropText';
import i18n from '../../i18n';

export interface OutlinerTreeHandle {
  focusFirstBlock: (cursor?: 'start' | 'end') => void;
  focusBlock: (blockId: string, cursor?: 'start' | 'end') => void;
  /** Image files dragged over the note outside the bullets (title, margins): dropped, they go to the end of
   * the note. Takes the drag events (dragenter, dragover, dragleave, drop) of the area around the tree. */
  fileDragAtEnd: (e: React.DragEvent) => void;
}

/** What /vorlage needs: the person's templates, how to load one's bullets, the note's title ({{titel}}) */
export interface TemplateSource {
  templates: TemplateChoice[];
  load: (templateId: string) => Promise<DocumentBlock[]>;
  noteTitle: string;
}

// Bullets a template copy replaces when the slash command was typed into an empty one of these
const REPLACEABLE_EMPTY = ['text', 'bullet', 'todo', 'numbered', 'h1', 'h2', 'h3', 'callout', 'warning', 'error'];
// Indent per level when the CSS variable cannot be read (dropLevelAt)
const DEFAULT_INDENT = 22;
// Auto-scroll while a bullet is dragged: the zone at the note's top and bottom edge (px) and the top speed (px per frame)
const DRAG_SCROLL_ZONE = 90;
const DRAG_SCROLL_MAX_SPEED = 18;
// Where dragged image files go when not onto a bullet: the end of the note (fileDropAt)
const FILE_DROP_END = '\u0000end';
// Bullets with a text field the cursor can go to
const TEXT_FIELD_TYPES = [...REPLACEABLE_EMPTY, 'paragraph', 'code'];
// Bullets without a field for text: text dragged onto one goes into new bullets after it (dropTextOnto)
const TEXTLESS_DROP_TARGETS = ['image', 'drawing', 'audio', 'file', 'divider'];

export interface OutlinerTreeProps {
  docId: string;
  /** Smaller click area below the last bullet (journal days) */
  compact?: boolean;
  blocks: DocumentBlock[];
  canEdit: boolean;
  levelOffset?: number;
  onZoomBlock?: (blockId: string) => void;
  /** at: where the extract button was clicked, to ask there where the branch should go */
  onExtractBlock?: (blockId: string, at?: { x: number; y: number; align?: 'left' | 'right' }) => void;
  onInlineBlock?: (blockId: string) => void;
  onUpdateBlock: (updated: DocumentBlock, immediate?: boolean) => void;
  /** A slash command changes a bullet in `apply`: one undo takes it back with the typed "/command" */
  onSlashCommand?: (blockId: string, textBefore: string, apply: () => void) => void;
  onUpdateBlocks?: (updated: DocumentBlock[]) => void;
  /** before: the new bullet goes directly above the given one (Enter at the start of a bullet) */
  onCreateBlock: (newBlock: DocumentBlock, afterBlockId?: string, placement?: 'after' | 'before') => void;
  onInsertBlocks?: (afterBlockId: string, updatedCurrent: DocumentBlock, newBlocks: DocumentBlock[]) => void;
  onDeleteBlock: (blockId: string) => void;
  /** Deleting several bullets at once (a bullet with its children): one change, undone in one step */
  onDeleteBlocks?: (blockIds: string[]) => void;
  /** The last bullet of the note was deleted (it stays as an empty bullet); the journal removes the day then */
  onDeleteLastBlock?: () => void;
  /** A bullet dragged to `drop` on `level`: with its children, or alone (single, its children move up) */
  onMoveBlock: (blockId: string, drop: BranchDrop, level: number, single?: boolean) => void;
  /** Swap a bullet (with children) with its previous / next sibling (phone bar ↑ ↓) */
  onMoveSibling?: (blockId: string, direction: -1 | 1) => void;
  onOpenTask?: (taskId: string) => void;
  onTagClick?: (tag: string) => void;
  onWikiLinkClick?: WikiLinkClickHandler;
  onCopyBlockLink?: (blockId: string) => void;
  initialFocusedBlockId?: string | null;
  onFocusedBlockChange?: (blockId: string | null) => void;
  /** Work in the focused block that does not change its text yet (drawing editor open) */
  onBlockActivity?: (blockId: string) => void;
  /** The focused field took over the block's text from elsewhere (engine.fieldShows) */
  onFieldShows?: (blockId: string, content: string) => void;
  lockedBlocks?: Map<string, BlockLock>; // blockId -> the user editing it (someone else)
  /** A change was refused because someone (or the same person elsewhere) holds a bullet it touches */
  onLockedAction?: (holder: BlockLock) => void;
  /** A double-click on a drawing someone else is editing */
  onLockedDrawing?: (lock: BlockLock) => void;
  onResolveConflict?: (blockId: string, choice: ConflictChoice) => void;
  onUndo?: () => void;
  onRedo?: () => void;
  /** Deleting a selection over several bullets in one step: the first bullet with its new text, the
   *  bullets to delete, and children of the last bullet that move under the first */
  onReplaceRange?: (first: DocumentBlock, deleteIds: string[], movedChildren: DocumentBlock[]) => void;
  /** The empty area below the last bullet (click adds one); off where several trees stack (hashtag page) */
  trailingArea?: boolean;
  /** Offers /vorlage: a template's bullets go in at the bullet (lib/noteTemplate.ts) */
  templateSource?: TemplateSource;
}

// Pasted blocks that never take the text around the cursor
const PASTED_OWN_BLOCKS = ['table', 'code', 'drawing'];

// Blocks that a selection over several bullets copies whole, never cut at the selection's edge
const WHOLE_IN_SELECTION = ['code', 'divider', 'table', 'progress'];

// Puts text on the clipboard from a key press: through the browser's copy event, which works on plain
// HTTP too (navigator.clipboard needs HTTPS or localhost); the clipboard API only as a fallback (plain
// text only: references of hidden values are kept in this tab, rememberCopied)
function writeClipboard(clip: OutlineClipboard) {
  const onCopy = (e: ClipboardEvent) => {
    if (e.clipboardData) putOnClipboard(e.clipboardData, clip);
    e.preventDefault();
  };
  document.addEventListener('copy', onCopy);
  let copied = false;
  try {
    copied = document.execCommand('copy');
  } catch {
    // not supported: fall back below
  }
  document.removeEventListener('copy', onCopy);
  if (!copied) {
    rememberCopied(clip);
    void navigator.clipboard?.writeText(clip.text).catch(() => {});
  }
}

// A table registers its first cell as its text field; coming from below (cursor at the end) the cursor goes
// into its last cell instead
function focusTarget(el: HTMLTextAreaElement, cursor: 'start' | 'end' | 'select' | number): HTMLTextAreaElement {
  if (cursor !== 'end' || !el.hasAttribute('data-table-cell')) return el;
  const cells = el.closest('[data-table-block]')?.querySelectorAll<HTMLTextAreaElement>('textarea[data-table-cell]');
  return cells && cells.length > 0 ? cells[cells.length - 1] : el;
}

// The bullets' elements with the values each was made from (rowElements in OutlinerTree)
type RowCache = Map<string, { values: unknown[]; element: React.ReactElement }>;
const sameValues = (a: unknown[], b: unknown[]) => a.length === b.length && a.every((v, i) => Object.is(v, b[i]));


export const OutlinerTree = forwardRef<OutlinerTreeHandle, OutlinerTreeProps>(({
  docId,
  compact = false,
  blocks,
  canEdit,
  levelOffset = 0,
  onZoomBlock,
  onExtractBlock,
  onInlineBlock,
  onUpdateBlock,
  onSlashCommand,
  onUpdateBlocks,
  onCreateBlock,
  onInsertBlocks,
  onDeleteBlock,
  onDeleteBlocks,
  onDeleteLastBlock,
  onMoveBlock,
  onMoveSibling,
  onOpenTask,
  onTagClick,
  onWikiLinkClick,
  onCopyBlockLink,
  initialFocusedBlockId,
  onFocusedBlockChange,
  onBlockActivity,
  onFieldShows,
  lockedBlocks,
  onLockedAction,
  onLockedDrawing,
  onResolveConflict,
  onUndo,
  onRedo,
  onReplaceRange,
  trailingArea = true,
  templateSource,
}, ref) => {
  const [focusedBlockId, setFocusedBlockId] = useState<string | null>(null);

  const onFocusedBlockChangeRef = useRef(onFocusedBlockChange);
  onFocusedBlockChangeRef.current = onFocusedBlockChange;
  useEffect(() => {
    onFocusedBlockChangeRef.current?.(focusedBlockId);
  }, [focusedBlockId]);
  const [highlightedBlockId, setHighlightedBlockId] = useState<string | null>(
    initialFocusedBlockId || null
  );
  const [draggedIndex, setDraggedIndex] = useState<number | null>(null);
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);
  // The level the dragged bullet would take at dragOverIndex (chosen with the pointer, dropLevelAt)
  const [dragOverLevel, setDragOverLevel] = useState(0);
  const dragOverRef = useRef<{ index: number; level: number } | null>(null);
  // Where the pointer was when the drag started: moving right of it chooses a deeper level (dropLevelAt)
  const dragStartXRef = useRef<number | null>(null);
  // The dragged bullet goes without its children (they are shown, it is not collapsed)
  const dragSingleRef = useRef(false);

  // Leaving a block (click into empty space) must drop its focus highlight; a focus move to
  // another block has already set the new id, so only clear if it's still this one
  const handleBlurBlock = useCallback((blockId: string) => {
    setFocusedBlockId((cur) => (cur === blockId ? null : cur));
  }, []);

  const textareaMapRef = useRef<Map<string, HTMLTextAreaElement>>(new Map());
  const pendingFocusRef = useRef<{ blockId: string; cursor: 'start' | 'end' | 'select' | number } | null>(null);

  const focusBlockInput = useCallback(
    (blockId: string, cursor: 'start' | 'end' | 'select' | number = 'end', now = false) => {
      setFocusedBlockId(blockId);
      const registered = textareaMapRef.current.get(blockId);
      if (registered) {
        const apply = () => {
          const el = focusTarget(registered, cursor);
          el.focus();
          try {
            if (cursor === 'select') {
              el.select();
            } else {
              const pos =
                typeof cursor === 'number'
                  ? Math.min(cursor, el.value.length)
                  : cursor === 'end'
                  ? el.value.length
                  : 0;
              el.setSelectionRange(pos, pos);
            }
          } catch {
            // ignore
          }
          el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        };
        // Moving between rendered blocks (arrow keys) focuses at once, so keys typed right after it land in the
        // new block; otherwise the next frame, and a numeric position refers to content that was just changed, so
        // wait one extra frame for it to render
        if (now && typeof cursor !== 'number') apply();
        else requestAnimationFrame(() => (typeof cursor === 'number' ? requestAnimationFrame(apply) : apply()));
      } else {
        pendingFocusRef.current = { blockId, cursor };
      }
    },
    []
  );

  // Image files dragged over the note outside the bullets (set further down, with the drop onto bullets)
  const fileDragAtEndRef = useRef<(e: React.DragEvent) => void>(() => {});

  useImperativeHandle(
    ref,
    () => ({
      fileDragAtEnd: (e: React.DragEvent) => fileDragAtEndRef.current(e),
      focusFirstBlock: (cursor: 'start' | 'end' = 'end') => {
        if (blocks.length > 0) {
          focusBlockInput(blocks[0].id, cursor);
        } else {
          const firstBlock: DocumentBlock = {
            id: `blk_${Date.now().toString(36)}_0`,
            documentId: docId,
            type: 'text',
            content: '',
            level: levelOffset || 0,
            position: 1000,
          };
          pendingFocusRef.current = { blockId: firstBlock.id, cursor: 'end' };
          onCreateBlock(firstBlock);
        }
      },
      focusBlock: (blockId: string, cursor: 'start' | 'end' = 'end') => {
        focusBlockInput(blockId, cursor);
      },
    }),
    [blocks, docId, levelOffset, onCreateBlock, focusBlockInput]
  );

  const registerTextareaRef = useCallback((blockId: string, el: HTMLTextAreaElement | null) => {
    if (el) {
      textareaMapRef.current.set(blockId, el);
      if (pendingFocusRef.current && pendingFocusRef.current.blockId === blockId) {
        const target = pendingFocusRef.current;
        pendingFocusRef.current = null;
        // Focus right away (the element is already in the DOM): keystrokes typed directly after Enter
        // must land in the new block, not in the previous one
        setFocusedBlockId(blockId);
        // (Refs come after the whole table is in the page, so a table's last cell is there too)
        const field = focusTarget(el, target.cursor);
        field.focus();
        try {
          if (target.cursor === 'select') {
            field.select();
          } else {
            const pos =
              typeof target.cursor === 'number'
                ? Math.min(target.cursor, field.value.length)
                : target.cursor === 'end'
                ? field.value.length
                : 0;
            field.setSelectionRange(pos, pos);
          }
        } catch {
          // ignore
        }
        field.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    } else {
      textareaMapRef.current.delete(blockId);
    }
  }, []);

  // Jump target (search, a link to a bullet, a mention in the notification center, a task): scrolled to and
  // lit up once, as soon as its block is loaded. No cursor goes into it: that would lock the bullet for
  // everyone else although nobody types. Running again on later block changes would pull the view back.
  const focusedTargetRef = useRef<string | null>(null);
  const targetLoaded = !!initialFocusedBlockId && blocks.some((b) => b.id === initialFocusedBlockId);
  useEffect(() => {
    if (!initialFocusedBlockId) focusedTargetRef.current = null;
    if (initialFocusedBlockId && targetLoaded && focusedTargetRef.current !== initialFocusedBlockId) {
      focusedTargetRef.current = initialFocusedBlockId;
      setHighlightedBlockId(initialFocusedBlockId);
      // Again a little later: images and the layout above it may still move the bullet
      const scrollTo = () =>
        document
          .querySelector(`[data-outline-block="${CSS.escape(initialFocusedBlockId)}"]`)
          ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      scrollTo();
      const timer = setTimeout(scrollTo, 70);
      const timer2 = setTimeout(scrollTo, 200);
      const fadeTimer = setTimeout(() => {
        setHighlightedBlockId(null);
      }, 2800);
      // In a long note the bullets passed on the way get their real height only once shown (content-visibility,
      // index.css), which moves the target while the smooth scroll runs: centred again where the scrolling ends
      // when it is off, for a few seconds and only until the user scrolls, taps or types
      let corrections = 0;
      const userInput = ['wheel', 'touchstart', 'keydown', 'pointerdown'];
      const stopCorrecting = () => {
        document.removeEventListener('scrollend', recenter, true);
        userInput.forEach((type) => window.removeEventListener(type, stopCorrecting, true));
      };
      const recenter = () => {
        const el = document.querySelector(`[data-outline-block="${CSS.escape(initialFocusedBlockId)}"]`);
        if (!el || ++corrections > 3) return stopCorrecting();
        const r = el.getBoundingClientRect();
        const height = window.visualViewport?.height ?? window.innerHeight;
        if (Math.abs((r.top + r.bottom) / 2 - height / 2) > height * 0.2) scrollTo();
      };
      document.addEventListener('scrollend', recenter, true);
      userInput.forEach((type) => window.addEventListener(type, stopCorrecting, { capture: true, passive: true }));
      const stopTimer = setTimeout(stopCorrecting, 4000);
      return () => {
        clearTimeout(timer);
        clearTimeout(timer2);
        clearTimeout(fadeTimer);
        clearTimeout(stopTimer);
        stopCorrecting();
      };
    }
  }, [initialFocusedBlockId, targetLoaded]);

  // The bullets shown (not below a folded one) with their place in the outline (lib/outlineList.ts). That
  // depends only on the outline's shape, so a pause in typing (new text in one bullet) keeps the rows of
  // before instead of walking every bullet of the note again.
  const shapeRef = useRef<{ blocks: DocumentBlock[]; levelOffset: number; rows: OutlineRow[] } | null>(null);
  const rows = useMemo(() => {
    const prev = shapeRef.current;
    const kept = prev && prev.levelOffset === levelOffset && sameOutlineShape(prev.blocks, blocks) ? prev.rows : null;
    const next = kept || outlineRows(blocks, levelOffset);
    shapeRef.current = { blocks, levelOffset, rows: next };
    return next;
  }, [blocks, levelOffset]);
  const visibleEntries = useMemo(() => rows.map((row) => ({ ...row, block: blocks[row.index] })), [rows, blocks]);
  // The bullets' elements of the last render (see rowElements below)
  const rowCacheRef = useRef<RowCache>(new Map());

  const handleCreateBlockBelow = useCallback(
    (afterBlockId: string, newContent: string = '', type?: BlockType) => {
      if (!canEdit) return;
      const idx = blocks.findIndex((b) => b.id === afterBlockId);
      const currentBlock = idx >= 0 ? blocks[idx] : null;
      const isHeading =
        (currentBlock?.type === 'h1' || currentBlock?.type === 'h2' || currentBlock?.type === 'h3') &&
        !currentBlock.collapsed;
      const currentLevel = currentBlock ? Math.max(0, currentBlock.level || 0) : 0;
      const nextBlock = idx >= 0 ? blocks[idx + 1] : undefined;
      // Enter on an open bullet with children puts the new one first among them (Tab would take the
      // other children along); likewise an open heading starts its section
      const opensChildren =
        !!currentBlock && !currentBlock.collapsed && !!nextBlock && Math.max(0, nextBlock.level || 0) > currentLevel;
      const level = currentBlock ? currentLevel + (isHeading || opensChildren ? 1 : 0) : 0;
      // Numbered lists and to-dos continue on Enter (an empty item ends them, see OutlinerBlock). The new
      // to-do is not linked to a task itself; the server's rules for linked to-dos apply as for any other.
      const inheritedType: BlockType =
        type ?? (currentBlock?.type === 'numbered' || currentBlock?.type === 'todo' ? currentBlock.type : 'text');

      const newBlock: DocumentBlock = {
        id: `blk_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
        documentId: docId,
        type: inheritedType,
        content: newContent,
        level,
        checked: false,
        collapsed: false,
        position: ((idx >= 0 ? idx + 2 : blocks.length + 1) * 1000),
      };

      pendingFocusRef.current = { blockId: newBlock.id, cursor: 'start' };
      setFocusedBlockId(newBlock.id);
      onCreateBlock(newBlock, afterBlockId);
    },
    [blocks, canEdit, docId, onCreateBlock]
  );

  // Enter at the very start of a bullet with text: a new empty bullet on the same level goes directly above
  // it. The bullet keeps its text, type, children and the cursor, it just moves down one line (splitting it
  // would leave its type on the empty part and put the text into a new bullet, under its children's level).
  const handleCreateBlockAbove = useCallback(
    (beforeBlockId: string) => {
      if (!canEdit) return;
      const idx = blocks.findIndex((b) => b.id === beforeBlockId);
      if (idx < 0) return;
      const currentBlock = blocks[idx];
      // Numbered lists and to-dos get one more item in front, as with Enter at the end
      const type: BlockType = currentBlock.type === 'numbered' || currentBlock.type === 'todo' ? currentBlock.type : 'text';
      const newBlock: DocumentBlock = {
        id: `blk_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
        documentId: docId,
        type,
        content: '',
        level: Math.max(0, currentBlock.level || 0),
        checked: false,
        collapsed: false,
        position: (idx + 1) * 1000,
      };
      onCreateBlock(newBlock, beforeBlockId, 'before');
    },
    [blocks, canEdit, docId, onCreateBlock]
  );

  const handlePasteMultiLines = useCallback(
    (blockId: string, textBefore: string, textAfter: string, rawLines: string[]) => {
      if (!canEdit || rawLines.length === 0) return;
      const idx = blocks.findIndex((b) => b.id === blockId);
      if (idx === -1) return;

      const currentBlock = blocks[idx];
      const baseLevel = Math.max(0, currentBlock.level || 0);

      const parsed = parsePastedLines(rawLines);

      if (parsed.length === 0) return;
      // A pasted table, code block or drawing is a block of its own: text around the cursor stays in a bullet
      // before or after it
      const isOwnBlock = (item: (typeof parsed)[number]) => PASTED_OWN_BLOCKS.includes(item.type);
      if (isOwnBlock(parsed[0]) && textBefore.trim() !== '') {
        parsed.unshift({ type: 'text', content: '', indent: parsed[0].indent });
      }
      if (isOwnBlock(parsed[parsed.length - 1]) && textAfter.trim() !== '') {
        parsed.push({ type: 'text', content: '', indent: parsed[parsed.length - 1].indent });
      }
      const around = (item: (typeof parsed)[number], text: string) => (isOwnBlock(item) ? '' : text);

      const line0 = parsed[0];
      const baseIndent = line0.indent;
      const isSingle = parsed.length === 1;
      const line0Content = around(line0, textBefore) + line0.content + (isSingle ? around(line0, textAfter) : '');

      const isCurrentEmpty = (currentBlock.content || '').trim() === '';
      const adoptedType = line0.type !== 'text' ? line0.type : (isCurrentEmpty ? 'text' : currentBlock.type);
      const adoptedChecked = line0.type === 'todo' ? (line0.checked ?? false) : currentBlock.checked;

      const updatedCurrentBlock: DocumentBlock = {
        ...currentBlock,
        content: line0Content,
        type: adoptedType,
        checked: adoptedChecked,
        // A table's lang is its line mode (a code language would not be one)
        ...(adoptedType === 'table' && currentBlock.type !== 'table' ? { lang: '' } : {}),
        // A pasted code block brings the language of its fence, code and files their marked lines
        ...(line0.type === 'code' ? { lang: line0.lang || '' } : {}),
        ...(line0.lines ? { lines: line0.lines } : {}),
      };

      const newBlocks: DocumentBlock[] = [];
      const nowBase = Date.now().toString(36);

      for (let j = 1; j < parsed.length; j++) {
        const p = parsed[j];
        const isLastLine = j === parsed.length - 1;
        const lineContent = isLastLine ? p.content + around(p, textAfter) : p.content;
        const lineLevel = Math.max(0, baseLevel + (p.indent - baseIndent));

        newBlocks.push({
          id: `blk_${nowBase}_${j}_${Math.random().toString(36).slice(2, 6)}`,
          documentId: docId,
          type: p.type,
          checked: p.checked || false,
          content: lineContent,
          ...(p.type === 'code' ? { lang: p.lang || '' } : {}),
          ...(p.lines ? { lines: p.lines } : {}),
          level: lineLevel,
          collapsed: false,
          position: (currentBlock.position || 1000) + j * 10,
        });
      }

      const lastTargetId = newBlocks.length > 0 ? newBlocks[newBlocks.length - 1].id : currentBlock.id;
      const existingEl = textareaMapRef.current.get(lastTargetId);
      if (existingEl) {
        pendingFocusRef.current = null;
        focusBlockInput(lastTargetId, 'end');
      } else {
        pendingFocusRef.current = { blockId: lastTargetId, cursor: 'end' };
      }
      setFocusedBlockId(lastTargetId);

      if (onInsertBlocks) {
        onInsertBlocks(currentBlock.id, updatedCurrentBlock, newBlocks);
      } else {
        onUpdateBlock(updatedCurrentBlock, true);
        for (let k = 0; k < newBlocks.length; k++) {
          const afterId = k === 0 ? currentBlock.id : newBlocks[k - 1].id;
          onCreateBlock(newBlocks[k], afterId);
        }
      }
      return lastTargetId;
    },
    [blocks, canEdit, docId, focusBlockInput, onCreateBlock, onInsertBlocks, onUpdateBlock]
  );

  // Pasted images, once uploaded (lib/pasteImages.ts): an empty bullet becomes the first image, otherwise they
  // go below the bullet on its level, all in one change (one step for Ctrl+Z). anchor: the bullet as its
  // field has it right now (text typed during the upload may not have reached the note yet). A bullet
  // deleted during the upload: the images go to the end of the note instead of being lost.
  // When the empty bullet became an image, its text field is gone, so the cursor goes below the image(s):
  // to the start of the bullet that follows within the branch (the place right after the image when
  // reading), or, when nothing follows there, to a new empty text bullet on the image's level, added in
  // the same change. Only while the cursor was still in that bullet, so a slow upload does not pull it
  // away from where the person went meanwhile. focus: from the /image picker, which turns the empty bullet
  // into the image whatever its type and always hands the cursor on.
  // An empty to-do linked to a task becomes the image too (its task is unlinked and stays, as with any type change).
  const handlePasteImages = useCallback(
    (anchorId: string, contents: string[], anchor?: DocumentBlock, focus?: boolean) => {
      if (!canEdit || contents.length === 0 || blocks.length === 0) return;
      const idx = blocks.findIndex((b) => b.id === anchorId);
      const current = idx >= 0 ? (anchor ?? blocks[idx]) : blocks[blocks.length - 1];
      const replace =
        idx >= 0 && (focus || REPLACEABLE_EMPTY.includes(current.type)) && !(current.content || '').trim();
      // Image bullets ("![…](media:…)") or attached files ("[name](media:…)", dropped files that are no images)
      const typeOf = (content: string): DocumentBlock['type'] => (content.startsWith('!') ? 'image' : 'file');
      const updated: DocumentBlock = replace ? { ...current, type: typeOf(contents[0]), content: contents[0], checked: false } : current;
      const level = Math.max(0, current.level || 0);
      const nowBase = Date.now().toString(36);
      const newBlocks: DocumentBlock[] = contents.slice(replace ? 1 : 0).map((content, j) => ({
        id: `blk_${nowBase}_img${j}_${Math.random().toString(36).slice(2, 6)}`,
        documentId: docId,
        type: typeOf(content),
        content,
        level,
        checked: false,
        collapsed: false,
        position: (current.position || 1000) + (j + 1) * 10,
      }));
      const active = typeof document !== 'undefined' ? document.activeElement : null;
      const cursorWasHere = !active || active === document.body || active === textareaMapRef.current.get(current.id);
      if (replace && (focus || cursorWasHere)) {
        const next = blocks[idx + 1];
        let target: string;
        let cursor: 'start' | 'end' = 'end';
        if (next && (next.level || 0) >= level && TEXT_FIELD_TYPES.includes(next.type)) {
          target = next.id;
          cursor = 'start';
        } else {
          const last = newBlocks[newBlocks.length - 1] ?? updated;
          const empty: DocumentBlock = {
            id: `blk_${nowBase}_txt_${Math.random().toString(36).slice(2, 6)}`,
            documentId: docId,
            type: 'text',
            content: '',
            level,
            checked: false,
            collapsed: false,
            position: (last.position || 1000) + 5,
          };
          newBlocks.push(empty);
          target = empty.id;
        }
        if (textareaMapRef.current.get(target)) focusBlockInput(target, cursor);
        else pendingFocusRef.current = { blockId: target, cursor };
        setFocusedBlockId(target);
      }
      if (onInsertBlocks) {
        onInsertBlocks(current.id, updated, newBlocks);
      } else {
        if (replace) onUpdateBlock(updated, true);
        newBlocks.forEach((b, k) => onCreateBlock(b, k === 0 ? current.id : newBlocks[k - 1].id));
      }
    },
    [blocks, canEdit, docId, focusBlockInput, onCreateBlock, onInsertBlocks, onUpdateBlock]
  );

  // /vorlage: the picker opens at the bullet; the chosen template's bullets go in like pasted bullets (with
  // their types, see lib/noteTemplate.ts): an empty bullet becomes the template's first bullet, otherwise
  // the copy follows the bullet's branch on its level
  const [templatePick, setTemplatePick] = useState<{ blockId: string; anchor: HTMLElement } | null>(null);
  const blocksRef = useLatestRef(blocks);
  const templateSourceRef = useLatestRef(templateSource);
  const handleTemplateCommand = useCallback((blockId: string, anchor: HTMLElement | null) => {
    if (anchor) setTemplatePick({ blockId, anchor });
  }, []);
  const insertTemplate = useCallback(
    async (blockId: string, templateId: string) => {
      const src = templateSourceRef.current;
      if (!canEdit || !src) return;
      let source: DocumentBlock[];
      try {
        source = await src.load(templateId);
      } catch (err) {
        showError(errorMessage(err));
        focusBlockInput(blockId, 'end');
        return;
      }
      const current = blocksRef.current.find((b) => b.id === blockId);
      if (!current) return;
      const copies = templateBlocks(source, {
        docId,
        baseLevel: Math.max(0, current.level || 0),
        title: src.noteTitle,
      });
      if (copies.length === 0) {
        focusBlockInput(blockId, 'end');
        return;
      }
      const replace = (current.content || '').trim() === '' && REPLACEABLE_EMPTY.includes(current.type);
      let updatedCurrent = current;
      let newBlocks = copies;
      if (replace) {
        const [first, ...rest] = copies;
        updatedCurrent = {
          ...current,
          type: first.type,
          content: first.content,
          checked: false,
          taskId: '',
          lang: first.lang ?? '',
        };
        newBlocks = rest;
      }
      const lastId = newBlocks.length > 0 ? newBlocks[newBlocks.length - 1].id : current.id;
      pendingFocusRef.current = { blockId: lastId, cursor: 'end' };
      setFocusedBlockId(lastId);
      if (onInsertBlocks) {
        onInsertBlocks(current.id, updatedCurrent, newBlocks);
      } else {
        if (replace) onUpdateBlock(updatedCurrent, true);
        newBlocks.forEach((b, k) => onCreateBlock(b, k === 0 ? current.id : newBlocks[k - 1].id));
      }
      if (textareaMapRef.current.has(lastId)) {
        pendingFocusRef.current = null;
        focusBlockInput(lastId, 'end');
      }
    },
    [blocksRef, canEdit, docId, focusBlockInput, onCreateBlock, onInsertBlocks, onUpdateBlock, templateSourceRef]
  );

  // Name of the other user holding the block (or, withBranch, any block below it); structural actions on
  // such blocks are not started at all, so they cannot end up half applied
  const lockHolder = useCallback(
    (blockId: string, withBranch = false): BlockLock | undefined => {
      if (!lockedBlocks || lockedBlocks.size === 0) return undefined;
      const direct = lockedBlocks.get(blockId);
      if (direct || !withBranch) return direct;
      const idx = blocks.findIndex((b) => b.id === blockId);
      if (idx < 0) return undefined;
      const level = blocks[idx].level || 0;
      for (let i = idx + 1; i < blocks.length && (blocks[i].level || 0) > level; i++) {
        const lock = lockedBlocks.get(blocks[i].id);
        if (lock) return lock;
      }
      return undefined;
    },
    [blocks, lockedBlocks]
  );

  const onDeleteLastBlockRef = useRef(onDeleteLastBlock);
  onDeleteLastBlockRef.current = onDeleteLastBlock;
  const handleDeleteBlock = useCallback(
    (blockId: string, deleteSubtree = false) => {
      if (!canEdit) return;
      const holder = lockHolder(blockId, true);
      if (holder) {
        onLockedAction?.(holder);
        return;
      }
      const idx = blocks.findIndex((b) => b.id === blockId);
      if (idx === -1) return;

      // If this is the only block in the document (and not in an isolated zoom subtree), clear instead of deleting
      if (blocks.length <= 1 && !levelOffset) {
        const only = blocks[0];
        onUpdateBlock(
          {
            ...only,
            content: '',
            type: 'text',
            level: 0,
            checked: false,
          },
          true
        );
        onDeleteLastBlockRef.current?.();
        return;
      }

      const targetFocusBlock = idx > 0 ? blocks[idx - 1] : blocks[idx + 1];
      if (targetFocusBlock) {
        focusBlockInput(targetFocusBlock.id, 'end');
      }

      if (deleteSubtree) {
        const rootLevel = blocks[idx].level || 0;
        const idsToDelete = [blockId];
        for (let j = idx + 1; j < blocks.length; j++) {
          if ((blocks[j].level || 0) > rootLevel) {
            idsToDelete.push(blocks[j].id);
          } else {
            break;
          }
        }
        if (onDeleteBlocks) {
          onDeleteBlocks(idsToDelete);
        } else {
          for (const id of idsToDelete) {
            onDeleteBlock(id);
          }
        }
        if (idsToDelete.length === blocks.length && !levelOffset) onDeleteLastBlockRef.current?.();
      } else {
        onDeleteBlock(blockId);
      }
    },
    [blocks, canEdit, focusBlockInput, levelOffset, onDeleteBlock, onDeleteBlocks, onUpdateBlock, lockHolder, onLockedAction]
  );

  // Backspace at the start of a non-empty block: append its text to the previous visible block
  const handleMergeWithPrevious = useCallback(
    (blockId: string, content: string) => {
      if (!canEdit) return false;
      const notMergeable = ['code', 'divider', 'table', 'progress'];
      const visIdx = visibleEntries.findIndex((e) => e.block.id === blockId);
      if (visIdx <= 0) return false;
      const prev = visibleEntries[visIdx - 1].block;
      const idx = blocks.findIndex((b) => b.id === blockId);
      const cur = blocks[idx];
      if (!cur || notMergeable.includes(prev.type) || notMergeable.includes(cur.type)) return false;
      const holder = lockHolder(cur.id, true) || lockHolder(prev.id);
      if (holder) {
        onLockedAction?.(holder);
        return true;
      }

      // Children of the merged block move up so they become children of the previous block
      const curLevel = Math.max(0, cur.level || 0);
      const delta = Math.max(0, prev.level || 0) - curLevel;
      const movedChildren: DocumentBlock[] = [];
      for (let j = idx + 1; j < blocks.length; j++) {
        const lvl = Math.max(0, blocks[j].level || 0);
        if (lvl <= curLevel) break;
        movedChildren.push({ ...blocks[j], level: Math.max(levelOffset || 0, lvl + delta) });
      }

      const joinPos = (prev.content || '').length;
      const mergedPrev: DocumentBlock = { ...prev, content: (prev.content || '') + content };
      if (movedChildren.length > 0 && onUpdateBlocks) {
        onUpdateBlocks([mergedPrev, ...movedChildren]);
      } else {
        onUpdateBlock(mergedPrev, true);
        movedChildren.forEach((c) => onUpdateBlock(c));
      }
      onDeleteBlock(cur.id);
      focusBlockInput(prev.id, joinPos);
      return true;
    },
    [blocks, canEdit, focusBlockInput, levelOffset, onDeleteBlock, onUpdateBlock, onUpdateBlocks, visibleEntries, lockHolder, onLockedAction]
  );

  const handleIndentBlock = useCallback(
    (blockId: string, delta: 1 | -1) => {
      if (!canEdit) return;
      const idx = blocks.findIndex((b) => b.id === blockId);
      if (idx === -1) return;
      const holder = lockHolder(blockId);
      if (holder) {
        onLockedAction?.(holder);
        return;
      }

      const current = blocks[idx];
      const currentLevel = Math.max(0, current.level || 0);
      const prevLevel = idx > 0 ? Math.max(0, blocks[idx - 1].level || 0) : 0;
      const minLevel = levelOffset || 0;
      const maxLevel = idx === 0 ? minLevel : prevLevel + 1;

      const nextLevel =
        delta === 1
          ? Math.min(maxLevel, currentLevel + 1)
          : Math.max(minLevel, currentLevel - 1);

      if (nextLevel === currentLevel) return;

      const actualDelta = nextLevel - currentLevel;

      // The block with its descendants and its conflict copies, which move along
      const count = branchEnd(blocks, idx) - idx;

      const updatedBlocks: DocumentBlock[] = [];
      for (let i = idx; i < idx + count; i++) {
        const b = blocks[i];
        const newLvl = Math.max(minLevel, (b.level || 0) + actualDelta);
        updatedBlocks.push({
          ...b,
          level: newLvl,
        });
      }

      if (onUpdateBlocks) {
        onUpdateBlocks(updatedBlocks);
      } else {
        for (const b of updatedBlocks) {
          onUpdateBlock(b, true);
        }
      }
    },
    [blocks, canEdit, levelOffset, onUpdateBlock, onUpdateBlocks, lockHolder, onLockedAction]
  );

  // Ctrl/Cmd + click on a bullet's arrow: every bullet of the branch that has children folds with it (one edit)
  const handleToggleBranch = useCallback(
    (updated: DocumentBlock) => {
      const idx = blocks.findIndex((b) => b.id === updated.id);
      if (idx === -1) return;
      const level = Math.max(0, updated.level || 0);
      const changed: DocumentBlock[] = [updated];
      for (let i = idx + 1; i < blocks.length && Math.max(0, blocks[i].level || 0) > level; i++) {
        const b = blocks[i];
        const want = !!updated.collapsed && i + 1 < blocks.length && Math.max(0, blocks[i + 1].level || 0) > Math.max(0, b.level || 0);
        if (!!b.collapsed !== want) changed.push({ ...b, collapsed: want });
      }
      if (onUpdateBlocks) {
        onUpdateBlocks(changed);
      } else {
        for (const b of changed) {
          onUpdateBlock(b, true);
        }
      }
    },
    [blocks, onUpdateBlock, onUpdateBlocks]
  );

  const handleNavigateFocus = useCallback(
    (blockId: string, direction: 'up' | 'down') => {
      const visIdx = visibleEntries.findIndex((e) => e.block.id === blockId);
      if (visIdx === -1) return;
      const targetEntry =
        direction === 'up' ? visibleEntries[visIdx - 1] : visibleEntries[visIdx + 1];
      if (targetEntry) {
        focusBlockInput(targetEntry.block.id, direction === 'up' ? 'end' : 'start', true);
      }
    },
    [focusBlockInput, visibleEntries]
  );

  // Dragging a bullet by its handle (desktop): it lands in front of the row it is dropped on, by default on
  // that row's level, so it becomes its sibling; with the pointer moved right it goes deeper, up to a child of the
  // bullet above (dropLevelRange: no bullet around it changes parents). Its children keep their depth below
  // it if it is collapsed; open, it moves alone and its children move up into its old place.
  const clearDrag = useCallback(() => {
    setDraggedIndex(null);
    setDragOverIndex(null);
    dragOverRef.current = null;
    dragStartXRef.current = null;
    dragSingleRef.current = false;
    setBlockDragSingle(false);
  }, []);

  const handleDragStartBlock = useCallback((index: number, e: React.DragEvent) => {
    setDraggedIndex(index);
    e.dataTransfer.effectAllowed = 'move';
    // Alone only with children shown; a bullet without children counts as a whole branch
    const single = !blocks[index]?.collapsed && branchEnd(blocks, index) > index + 1;
    dragSingleRef.current = single;
    setBlockDragSingle(single);
    dragStartXRef.current = Number.isFinite(e.clientX) ? e.clientX : null;
    startBranchDragGhost(e, single ? blocks.slice(index, index + 1) : blocks.slice(index, branchEnd(blocks, index)));
  }, [blocks]);

  // The level for a drop in front of the row at index (blocks.length: below the last one): the lowest allowed
  // (the level of the bullet it lands in front of) as long as the pointer has not moved right since the drag
  // started; from half an indent step further right one deeper per step, up to the deepest allowed. Measured
  // from the start, not from the row, so dragging over the middle of a text or grabbing a deep bullet does
  // not drop it deeper by itself.
  const dropLevelAt = useCallback(
    (e: React.DragEvent, index: number, single: boolean): number | null => {
      if (draggedIndex === null) return null;
      const range = dropLevelRange(blocks, draggedIndex, index, single, levelOffset || 0);
      if (!range) return null;
      const startX = dragStartXRef.current;
      if (startX === null || !Number.isFinite(e.clientX)) return range.min;
      const root = treeRootRef.current;
      const indent = (root && parseFloat(getComputedStyle(root).getPropertyValue('--outline-indent'))) || DEFAULT_INDENT;
      const steps = Math.round((e.clientX - startX) / indent);
      return Math.min(range.max, range.min + Math.max(0, steps));
    },
    [blocks, draggedIndex, levelOffset]
  );

  const handleDragOverBlock = useCallback(
    (e: React.DragEvent, index: number) => {
      if (draggedIndex === null && draggedText(e.dataTransfer)) {
        // Text over the field with the cursor stays the browser's: Chromium and WebKit drop nothing into a
        // field when the page took the dragover, and text dragged within the field still moves. Elsewhere on
        // the row it is copied in (OutlinerBlock); moved away from the other program only when that one allows
        // nothing else (textDropEffect).
        if (e.target instanceof HTMLTextAreaElement) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = textDropEffect(e.dataTransfer);
        return;
      }
      e.preventDefault();
      if (draggedIndex === null) return;
      e.dataTransfer.dropEffect = 'move';
      const single = dragSingleRef.current;
      const level = dropLevelAt(e, index, single);
      dragOverRef.current = level === null ? null : { index, level };
      setDragOverIndex(level === null ? null : index);
      if (level !== null) setDragOverLevel(level);
    },
    [draggedIndex, dropLevelAt]
  );

  const handleDropBlock = useCallback(
    (targetIndex: number) => {
      const from = draggedIndex;
      const single = dragSingleRef.current;
      const over = dragOverRef.current;
      clearDrag();
      const movingBlock = from === null ? undefined : blocks[from];
      if (from === null || !movingBlock) return;
      const range = dropLevelRange(blocks, from, targetIndex, single, levelOffset || 0);
      if (!range) return;
      // The level shown while dragging over it; without one (no dragover first), the lowest allowed
      const level = over?.index === targetIndex ? Math.max(range.min, Math.min(range.max, over.level)) : range.min;
      // Below the last bullet: at the end (by default on the top level of what is shown)
      const drop: BranchDrop =
        targetIndex >= blocks.length ? { afterId: blocks[blocks.length - 1].id } : { beforeId: blocks[targetIndex].id };
      // Moved alone, its children get a new parent too: someone typing in one of them holds it
      let holder = lockHolder(movingBlock.id);
      const own = Math.max(0, movingBlock.level || 0);
      for (let i = from + 1; single && !holder && i < blocks.length && Math.max(0, blocks[i].level || 0) > own; i++) {
        if (Math.max(0, blocks[i].level || 0) === own + 1) holder = lockHolder(blocks[i].id);
      }
      if (holder) {
        onLockedAction?.(holder);
        return;
      }
      onMoveBlock(movingBlock.id, drop, level, single);
    },
    [blocks, draggedIndex, levelOffset, clearDrag, onMoveBlock, lockHolder, onLockedAction]
  );

  // Text dragged in below the last bullet (lib/dropText.ts): its lines become bullets at the end, on the top
  // level of what is shown, as if pasted into a new bullet there; an empty last text bullet takes them itself
  const dropTextAtEnd = (e: React.DragEvent): boolean => {
    const last = blocks[blocks.length - 1];
    return !!last && dropTextAfter(e, last, levelOffset || 0, true);
  };

  // Text dragged onto a bullet without a text field to put it in (an image, a drawing, a sound, a line;
  // OutlinerBlock takes it on text bullets itself): its lines become bullets after that one (and its
  // children), on its level, as pasting into a new bullet below it would make them
  const dropTextOnto = (e: React.DragEvent, blockId: string): boolean => {
    const target = blocks[indexOf(blockId)];
    if (!target || !TEXTLESS_DROP_TARGETS.includes(target.type) || lockedBlocks?.has(blockId)) return false;
    return dropTextAfter(e, target, Math.max(0, target.level || 0), false);
  };

  const dropTextAfter = (e: React.DragEvent, anchor: DocumentBlock, baseLevel: number, fillEmpty: boolean): boolean => {
    if (!canEdit || !droppedText(e.dataTransfer)) return false;
    const { text } = transferText(e.dataTransfer);
    if (!text) return false;
    e.preventDefault();
    const rawLines = text.split(/\r?\n/);
    if (fillEmpty && anchor.type === 'text' && !(anchor.content || '').trim()) {
      handlePasteMultiLines(anchor.id, '', '', rawLines);
      return true;
    }
    const parsed = parsePastedLines(rawLines);
    if (parsed.length === 0) return true;
    const nowBase = Date.now().toString(36);
    const newBlocks: DocumentBlock[] = parsed.map((p, j) => ({
      id: `blk_${nowBase}_${j}_${Math.random().toString(36).slice(2, 6)}`,
      documentId: docId,
      type: p.type,
      checked: p.checked || false,
      content: p.content,
      ...(p.type === 'code' ? { lang: p.lang || '' } : {}),
      ...(p.lines ? { lines: p.lines } : {}),
      level: Math.max(baseLevel, baseLevel + p.indent - parsed[0].indent),
      collapsed: false,
      position: (anchor.position || 1000) + (j + 1) * 10,
    }));
    const lastNew = newBlocks[newBlocks.length - 1];
    pendingFocusRef.current = { blockId: lastNew.id, cursor: 'end' };
    setFocusedBlockId(lastNew.id);
    if (onInsertBlocks) {
      onInsertBlocks(anchor.id, anchor, newBlocks);
    } else {
      newBlocks.forEach((b, k) => onCreateBlock(b, k === 0 ? anchor.id : newBlocks[k - 1].id));
    }
    return true;
  };

  // Phone bar: runs the action at once and puts the focus back into the same bullet within the same tap
  // (React may move the field in the DOM, which drops the focus; iOS reopens the keyboard only inside a tap)
  const runOnFocused = (action: (blockId: string) => void) => {
    const id = focusedBlockId;
    if (!id) return;
    const holder = lockHolder(id);
    if (holder) {
      onLockedAction?.(holder);
      return;
    }
    // In a table the cursor may sit in any of its cells: it stays in that one
    const active = document.activeElement;
    const cell = active instanceof HTMLTextAreaElement && active.hasAttribute('data-table-cell') ? active : null;
    // A media block has no field of its own: the cursor sits in its caption (voice note)
    const caption = !textareaMapRef.current.has(id) && active instanceof HTMLTextAreaElement ? active : null;
    const before = cell ?? caption ?? textareaMapRef.current.get(id);
    const caret = before ? before.selectionStart : null;
    flushSync(() => action(id));
    const el = cell?.isConnected ? cell : caption?.isConnected ? caption : textareaMapRef.current.get(id);
    if (!el) return;
    if (document.activeElement !== el) {
      el.focus({ preventScroll: true });
      if (caret !== null) {
        try {
          el.setSelectionRange(caret, caret);
        } catch {
          // ignore
        }
      }
    }
    // Keep the bullet visible above the bar (about 56 px) and the keyboard
    const vv = window.visualViewport;
    const visibleBottom = (vv ? vv.height + vv.offsetTop : window.innerHeight) - 64;
    const rect = el.getBoundingClientRect();
    if (rect.bottom > visibleBottom || rect.top < 0) el.scrollIntoView({ block: 'center' });
  };
  const showMobileBar = isTouchOnly && canEdit && !!focusedBlockId && blocks.some((b) => b.id === focusedBlockId);

  useEffect(() => {
    window.addEventListener('dragend', clearDrag);
    return () => window.removeEventListener('dragend', clearDrag);
  }, [clearDrag]);

  // While a bullet is dragged the note scrolls by itself near its top or bottom edge: the browser's own
  // scrolling only starts in a thin strip right at the edge, which is hard to hit. The zone is wider, the
  // closer to the edge the faster, and past the edge (over the tab bar above the note) it keeps scrolling.
  const dragging = draggedIndex !== null;
  useEffect(() => {
    if (!dragging) return;
    const root = treeRootRef.current;
    const scroller = root?.closest<HTMLElement>('[data-outline-scroll]');
    if (!scroller) return;
    let point: { x: number; y: number; at: number } | null = null;
    let frame = 0;
    const onOver = (e: DragEvent) => {
      point = { x: e.clientX, y: e.clientY, at: performance.now() };
    };
    const tick = () => {
      frame = requestAnimationFrame(tick);
      // dragover keeps coming while the pointer rests; none for a moment means it left the window
      if (!point || performance.now() - point.at > 250) return;
      const rect = scroller.getBoundingClientRect();
      if (point.x < rect.left || point.x > rect.right) return;
      const zone = Math.min(DRAG_SCROLL_ZONE, rect.height / 4);
      const top = Math.max(rect.top, 0);
      const bottom = Math.min(rect.bottom, window.innerHeight);
      const depth = point.y < top + zone ? point.y - (top + zone) : point.y > bottom - zone ? point.y - (bottom - zone) : 0;
      if (depth === 0) return;
      const speed = Math.min(1, Math.abs(depth) / zone) * DRAG_SCROLL_MAX_SPEED;
      scroller.scrollBy({ top: Math.sign(depth) * Math.max(2, speed), behavior: 'instant' });
    };
    window.addEventListener('dragover', onOver, true);
    frame = requestAnimationFrame(tick);
    return () => {
      window.removeEventListener('dragover', onOver, true);
      cancelAnimationFrame(frame);
    };
  }, [dragging]);

  // --- Selection over several bullets ---
  // Each bullet is a text field of its own, so the browser cannot select across them. Dragging from one
  // bullet into another is tracked here instead: start (anchor) and end (focus) as bullet + position in
  // its raw text. The start bullet keeps the browser's own selection; the others are highlighted with the
  // CSS Highlight API (rows are tinted where it is missing). Delete/Backspace removes the selected text
  // like a text editor in one step (Strg+Z brings it back), a typed character replaces it, Strg+C copies
  // it as Markdown. A second Strg+A in a bullet selects the whole note.
  type RangeSel = { anchorId: string; anchorOffset: number; focusId: string; focusOffset: number; focusNode?: Node; focusNodeOffset?: number };
  const [rangeSel, setRangeSel] = useState<RangeSel | null>(null);
  const rangeSelRef = useRef<RangeSel | null>(null);
  rangeSelRef.current = rangeSel;
  const treeRootRef = useRef<HTMLDivElement>(null);
  const dragAnchorRef = useRef<{ id: string; offset: number } | null>(null);
  const highlightSupported = typeof CSS !== 'undefined' && 'highlights' in CSS && typeof window.Highlight === 'function';

  // Position in the raw text of a bullet for a point in its rendered text (outside it: start or end; inside it where
  // WebKit's hit test stops at the row: the nearest character).
  // Blocks without a text layer (code, tables …) count whole when `whole` says from which side
  const rowOffsetAtPoint = (
    row: HTMLElement,
    id: string,
    x: number,
    y: number,
    whole?: 'start' | 'end'
  ): { offset: number; node?: Node; nodeOffset?: number } => {
    const raw = textareaMapRef.current.get(id)?.value ?? blocks.find((b) => b.id === id)?.content ?? '';
    const span = row.querySelector<HTMLElement>('[data-outline-text]');
    if (!span && whole) return { offset: whole === 'start' ? 0 : raw.length };
    const at = span && rawOffsetAtPoint(span, raw, x, y, true);
    if (at) return at;
    const rect = (span || row).getBoundingClientRect();
    const before = y < rect.top || (y <= rect.bottom && x < rect.left);
    return { offset: before ? 0 : raw.length };
  };

  const clearRangeSel = useCallback(() => {
    dragAnchorRef.current = null;
    setRangeSel(null);
  }, []);

  // Selected blocks without a text layer to highlight (code, images …): tinted as a whole row
  const [wholeRowIds, setWholeRowIds] = useState<Set<string> | null>(null);

  // Highlight the selected text of the bullets other than the start one
  useEffect(() => {
    if (!highlightSupported) return;
    const registry = CSS.highlights;
    const setWholeRows = (ids: string[]) =>
      setWholeRowIds((prev) => (ids.length === 0 ? null : prev && prev.size === ids.length && ids.every((id) => prev.has(id)) ? prev : new Set(ids)));
    if (!rangeSel || !treeRootRef.current) {
      registry.delete('outline-range');
      setWholeRows([]);
      return;
    }
    const order = visibleEntries.map((e) => e.block.id);
    const a = order.indexOf(rangeSel.anchorId);
    const f = order.indexOf(rangeSel.focusId);
    if (a < 0 || f < 0) {
      registry.delete('outline-range');
      setWholeRows([]);
      return;
    }
    const ranges: Range[] = [];
    const whole: string[] = [];
    const spanOf = (id: string) =>
      treeRootRef.current!.querySelector<HTMLElement>(`[data-outline-block="${id}"] [data-outline-text]`);
    for (let i = Math.min(a, f); i <= Math.max(a, f); i++) {
      const id = order[i];
      const span = spanOf(id);
      if (!span) {
        whole.push(id);
        continue;
      }
      if (id === rangeSel.anchorId) continue; // shown by the browser in its text field
      const r = document.createRange();
      r.selectNodeContents(span);
      if (id === rangeSel.focusId && rangeSel.focusNode && span.contains(rangeSel.focusNode)) {
        if (f > a) r.setEnd(rangeSel.focusNode, rangeSel.focusNodeOffset ?? 0);
        else r.setStart(rangeSel.focusNode, rangeSel.focusNodeOffset ?? 0);
      }
      ranges.push(r);
    }
    registry.set('outline-range', new Highlight(...ranges));
    setWholeRows(whole);
    return () => {
      registry.delete('outline-range');
    };
  }, [rangeSel, visibleEntries, highlightSupported]);

  // Mouse: a drag that leaves its bullet becomes a selection over several bullets
  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      const start = dragAnchorRef.current;
      if (!start || !(e.buttons & 1)) return;
      const root = treeRootRef.current;
      if (!root) return;
      let row = (document.elementFromPoint(e.clientX, e.clientY) as HTMLElement | null)?.closest<HTMLElement>('[data-outline-block]');
      let edge: 'start' | 'end' | null = null;
      if (!row || !root.contains(row)) {
        // Above the first bullet (e.g. on the title) the selection reaches its start, below the last its end,
        // as in a text editor
        const rows = root.querySelectorAll<HTMLElement>('[data-outline-block]');
        if (rows.length === 0) return;
        if (e.clientY < rows[0].getBoundingClientRect().top) [row, edge] = [rows[0], 'start'];
        else if (e.clientY > rows[rows.length - 1].getBoundingClientRect().bottom) [row, edge] = [rows[rows.length - 1], 'end'];
        else return;
      }
      const id = row.dataset.outlineBlock!;
      if (id === start.id) {
        if (rangeSelRef.current) setRangeSel(null);
        return;
      }
      // Dragging upwards the bullet under the pointer is the selection's first one, else its last
      const startRow = root.querySelector(`[data-outline-block="${start.id}"]`);
      const upwards = !!startRow && !!(row.compareDocumentPosition(startRow) & Node.DOCUMENT_POSITION_FOLLOWING);
      const raw = textareaMapRef.current.get(id)?.value ?? blocks.find((b) => b.id === id)?.content ?? '';
      const at = edge
        ? { offset: edge === 'start' ? 0 : raw.length }
        : rowOffsetAtPoint(row, id, e.clientX, e.clientY, upwards ? 'start' : 'end');
      setRangeSel({ anchorId: start.id, anchorOffset: start.offset, focusId: id, focusOffset: at.offset, focusNode: at.node, focusNodeOffset: at.nodeOffset });
    };
    const onUp = () => {
      dragAnchorRef.current = null;
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    return () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
    // rowOffsetAtPoint only reads refs and blocks
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [blocks]);

  const handleTreeMouseDownCapture = (e: React.MouseEvent) => {
    if (e.button !== 0) return;
    // After a selection over several bullets (e.g. Ctrl+A twice) the start bullet's text is still selected;
    // pressing on it would make the browser drag that text instead of starting a new selection
    if (rangeSelRef.current) {
      const active = document.activeElement as HTMLTextAreaElement | null;
      if (active?.tagName === 'TEXTAREA' && active.selectionStart !== active.selectionEnd) {
        active.setSelectionRange(active.selectionStart, active.selectionStart);
      }
    }
    setRangeSel(null);
    const target = e.target as HTMLElement;
    const row = target.closest<HTMLElement>('[data-outline-block]');
    // Not on a bullet (e.g. the empty area below the last one): the press below the note handles it
    if (!row) return;
    // Buttons (e.g. the action bubble that shows on hover at the row's right) may start a selection too;
    // a plain click on them still works, only a drag into another bullet turns into a selection
    if (!row || target.closest('a, input, select, [contenteditable="true"]')) {
      dragAnchorRef.current = null;
      return;
    }
    const id = row.dataset.outlineBlock!;
    // The bullet's own handler places the caret first; read it right after
    dragAnchorRef.current = { id, offset: rowOffsetAtPoint(row, id, e.clientX, e.clientY).offset };
    requestAnimationFrame(() => {
      const ta = textareaMapRef.current.get(id);
      if (dragAnchorRef.current?.id === id && ta && document.activeElement === ta) {
        dragAnchorRef.current = { id, offset: ta.selectionStart };
      }
    });
  };

  // A press in the empty space below the last bullet (inside the note or just below it) starts at the end
  // of that bullet, so dragging upwards from "nothing" selects like in a text editor
  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (e.button !== 0) return;
      const root = treeRootRef.current;
      const target = e.target as HTMLElement | null;
      if (!root || !target || target.closest('[data-outline-block], a, input, select, textarea, button, [contenteditable="true"]')) return;
      const area = root.closest<HTMLElement>('[data-sync-channel]') ?? root.parentElement;
      if (!area?.contains(target)) return;
      const rows = root.querySelectorAll<HTMLElement>('[data-outline-block]');
      const last = rows[rows.length - 1];
      if (!last) return;
      const rowRect = last.getBoundingClientRect();
      const rootRect = root.getBoundingClientRect();
      if (e.clientY <= rowRect.bottom || e.clientX < rootRect.left || e.clientX > rootRect.right) return;
      const id = last.dataset.outlineBlock!;
      const raw = textareaMapRef.current.get(id)?.value ?? blocks.find((b) => b.id === id)?.content ?? '';
      dragAnchorRef.current = { id, offset: raw.length };
      setRangeSel(null);
    };
    document.addEventListener('mousedown', onDown, true);
    return () => document.removeEventListener('mousedown', onDown, true);
  }, [blocks]);

  // The selection in text order: first bullet + offset, last bullet + offset, bullets in between
  const resolveRangeSel = (sel: RangeSel) => {
    const order = visibleEntries.map((en) => en.block.id);
    const a = order.indexOf(sel.anchorId);
    const f = order.indexOf(sel.focusId);
    if (a < 0 || f < 0 || a === f) return null;
    const [firstId, firstOffset, lastId, lastOffset] =
      a < f ? [sel.anchorId, sel.anchorOffset, sel.focusId, sel.focusOffset] : [sel.focusId, sel.focusOffset, sel.anchorId, sel.anchorOffset];
    const fIdx = blocks.findIndex((b) => b.id === firstId);
    const lIdx = blocks.findIndex((b) => b.id === lastId);
    if (fIdx < 0 || lIdx < 0 || lIdx <= fIdx) return null;
    return { first: blocks[fIdx], firstOffset, last: blocks[lIdx], lastOffset, fIdx, lIdx };
  };

  // The selection as Markdown (lib/outlineMarkdown.ts): pasted elsewhere it is a proper list, pasted
  // back into a note it becomes the same bullets again. Code blocks (and other blocks that are not plain
  // text) at either end come whole: half a code block from where the drag started is no use. Hidden values
  // are masked in the Markdown and keep their references in the app's own format (blocksToClipboard)
  const selectedText = (sel: RangeSel): OutlineClipboard | null => {
    const r = resolveRangeSel(sel);
    if (!r) return null;
    const whole = (b: DocumentBlock) => WHOLE_IN_SELECTION.includes(b.type);
    return blocksToClipboard([
      whole(r.first) ? r.first : { ...r.first, content: (r.first.content || '').slice(r.firstOffset) },
      ...blocks.slice(r.fIdx + 1, r.lIdx),
      whole(r.last) ? r.last : { ...r.last, content: (r.last.content || '').slice(0, r.lastOffset) },
    ]);
  };

  // Ctrl/Cmd+A a second time (the bullet's own text is selected already): the whole note, ready for
  // Ctrl+C as Markdown
  const handleTreeKeyDownCapture = (e: React.KeyboardEvent) => {
    if (!(e.ctrlKey || e.metaKey) || e.shiftKey || e.altKey || e.key.toLowerCase() !== 'a') return;
    const ta = e.target as HTMLTextAreaElement;
    if (ta.tagName !== 'TEXTAREA' || ta.selectionStart !== 0 || ta.selectionEnd !== ta.value.length) return;
    if (visibleEntries.length < 2) return;
    e.preventDefault();
    const first = visibleEntries[0].block;
    const last = visibleEntries[visibleEntries.length - 1].block;
    focusBlockInput(first.id, 'select');
    setRangeSel({ anchorId: first.id, anchorOffset: 0, focusId: last.id, focusOffset: (last.content || '').length });
  };

  const deleteRangeSel = (sel: RangeSel, insert = '') => {
    const r = resolveRangeSel(sel);
    if (!r || !canEdit) return false;
    const notMergeable = ['code', 'divider', 'table', 'progress'];
    if (notMergeable.includes(r.first.type) || notMergeable.includes(r.last.type)) return false;
    const deleted = blocks.slice(r.fIdx + 1, r.lIdx + 1);
    const holder = [r.first, ...deleted].map((b) => lockHolder(b.id)).find(Boolean);
    if (holder) {
      onLockedAction?.(holder);
      return true;
    }
    // Children of the last bullet stay and move under the first, like merging two bullets
    const lastLevel = Math.max(0, r.last.level || 0);
    const delta = Math.max(0, r.first.level || 0) - lastLevel;
    const moved: DocumentBlock[] = [];
    for (let j = r.lIdx + 1; j < blocks.length; j++) {
      const lvl = Math.max(0, blocks[j].level || 0);
      if (lvl <= lastLevel) break;
      moved.push({ ...blocks[j], level: Math.max(levelOffset || 0, lvl + delta) });
    }
    const merged: DocumentBlock = {
      ...r.first,
      content: (r.first.content || '').slice(0, r.firstOffset) + insert + (r.last.content || '').slice(r.lastOffset),
    };
    const deleteIds = deleted.map((b) => b.id);
    if (onReplaceRange) {
      onReplaceRange(merged, deleteIds, moved);
    } else {
      if (onUpdateBlocks) onUpdateBlocks([merged, ...moved]);
      else [merged, ...moved].forEach((b) => onUpdateBlock(b, true));
      deleteIds.forEach((id) => onDeleteBlock(id));
    }
    clearRangeSel();
    focusBlockInput(r.first.id, r.firstOffset + insert.length);
    return true;
  };

  // Tab / Shift+Tab: every selected bullet one level deeper or up, with its children (one edit); the
  // selection stays, so Tab again moves them on
  const indentRangeSel = (sel: RangeSel, delta: 1 | -1) => {
    const r = resolveRangeSel(sel);
    if (!r || !canEdit) return;
    const changed = shiftRangeLevels(blocks, r.fIdx, r.lIdx, delta, levelOffset || 0);
    if (!changed) return;
    const holder = changed.map((b) => lockHolder(b.id)).find(Boolean);
    if (holder) {
      onLockedAction?.(holder);
      return;
    }
    if (onUpdateBlocks) onUpdateBlocks(changed);
    else changed.forEach((b) => onUpdateBlock(b, true));
  };

  // Keys while a selection over several bullets exists
  const deleteRangeSelRef = useRef(deleteRangeSel);
  deleteRangeSelRef.current = deleteRangeSel;
  const indentRangeSelRef = useRef(indentRangeSel);
  indentRangeSelRef.current = indentRangeSel;
  const selectedTextRef = useRef(selectedText);
  selectedTextRef.current = selectedText;
  useEffect(() => {
    if (!rangeSel) return;
    const onKey = (e: KeyboardEvent) => {
      const sel = rangeSelRef.current;
      if (!sel) return;
      const mod = e.ctrlKey || e.metaKey;
      const stop = () => {
        e.preventDefault();
        e.stopPropagation();
      };
      if (mod && (e.key === 'c' || e.key === 'x')) {
        stop();
        writeClipboard(selectedTextRef.current(sel) ?? { text: '', own: null });
        if (e.key === 'x') deleteRangeSelRef.current(sel);
        return;
      }
      if (e.key === 'Backspace' || e.key === 'Delete') {
        stop();
        deleteRangeSelRef.current(sel);
        return;
      }
      if (e.key === 'Tab' && !mod && !e.altKey) {
        stop();
        indentRangeSelRef.current(sel, e.shiftKey ? -1 : 1);
        return;
      }
      if (!mod && !e.altKey && e.key.length === 1) {
        stop();
        deleteRangeSelRef.current(sel, e.key);
        return;
      }
      // Escape is left to the layer (useDismiss below): cleared here, the render would take the layer off the stack
      // before the Escape reaches it (a microtask between the listeners), and focus mode would end too
      if (!['Shift', 'Control', 'Meta', 'Alt', 'Escape'].includes(e.key)) clearRangeSel();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [rangeSel, clearRangeSel]);
  // The selection is a layer of the dismiss stack (Doku/ui-patterns.md): a press outside the note ends it, so
  // Ctrl+C there does not copy it, and the press still reaches its target; Escape ends only the selection,
  // not a dialog or focus mode below
  useDismiss(treeRootRef, clearRangeSel, { active: rangeSel !== null, passThrough: true });

  // The browser's own selection over several bullets (e.g. started outside the note or on its title)
  // as a selection here, so copying it gives Markdown too instead of the rendered text
  const nativeRangeSel = (root: HTMLElement): RangeSel | null => {
    const s = document.getSelection();
    if (!s || s.isCollapsed || s.rangeCount === 0) return null;
    const range = s.getRangeAt(0); // start and end in document order
    const rows = Array.from(root.querySelectorAll<HTMLElement>('[data-outline-block]'));
    if (rows.length < 2 || !range.intersectsNode(root)) return null;
    // The bullet a boundary lies in; one outside every bullet (on the note itself, its title, the page)
    // stands for the first bullet at the start and the last at the end
    const rowOf = (n: Node, side: 'start' | 'end') => {
      const el = n.nodeType === Node.ELEMENT_NODE ? (n as Element) : n.parentElement;
      const row = el?.closest<HTMLElement>('[data-outline-block]');
      if (row && root.contains(row)) return row;
      return side === 'start' ? rows[0] : rows[rows.length - 1];
    };
    const offsetIn = (row: HTMLElement, node: Node, nodeOffset: number, side: 'start' | 'end') => {
      const id = row.dataset.outlineBlock!;
      const raw = textareaMapRef.current.get(id)?.value ?? blocks.find((b) => b.id === id)?.content ?? '';
      const span = row.querySelector<HTMLElement>('[data-outline-text]');
      if (!span || !span.contains(node)) return side === 'start' ? 0 : raw.length;
      const r = document.createRange();
      r.setStart(span, 0);
      r.setEnd(node, nodeOffset);
      return mapRenderedOffsetToRaw(raw, span.textContent || '', r.toString().length);
    };
    const startRow = rowOf(range.startContainer, 'start');
    const endRow = rowOf(range.endContainer, 'end');
    if (startRow === endRow) return null;
    return {
      anchorId: startRow.dataset.outlineBlock!,
      anchorOffset: offsetIn(startRow, range.startContainer, range.startOffset, 'start'),
      focusId: endRow.dataset.outlineBlock!,
      focusOffset: offsetIn(endRow, range.endContainer, range.endOffset, 'end'),
    };
  };
  const nativeRangeSelRef = useRef(nativeRangeSel);
  nativeRangeSelRef.current = nativeRangeSel;

  // Copying through the menu or a native selection: the same Markdown as Ctrl+C on a selection here
  useEffect(() => {
    const onCopy = (e: ClipboardEvent) => {
      const root = treeRootRef.current;
      if (!root || e.defaultPrevented) return;
      // A selection here counts while the note has the focus; otherwise only what the browser selected
      const own = rangeSelRef.current && root.contains(document.activeElement) ? rangeSelRef.current : null;
      const sel = own ?? nativeRangeSelRef.current(root);
      const clip = sel ? selectedTextRef.current(sel) : null;
      if (!clip?.text) return;
      if (e.clipboardData) putOnClipboard(e.clipboardData, clip);
      e.preventDefault();
    };
    document.addEventListener('copy', onCopy);
    return () => document.removeEventListener('copy', onCopy);
  }, []);

  const rangeRowIds = useMemo(() => {
    if (!rangeSel || highlightSupported) return null;
    const order = visibleEntries.map((e) => e.block.id);
    const a = order.indexOf(rangeSel.anchorId);
    const f = order.indexOf(rangeSel.focusId);
    if (a < 0 || f < 0) return null;
    return new Set(order.slice(Math.min(a, f), Math.max(a, f) + 1));
  }, [rangeSel, visibleEntries, highlightSupported]);

  // The bullets are memoized (OutlinerBlock) and take their handlers from OutlinerActionsContext: every
  // function there keeps its identity, so typing or Enter renders the bullets that changed and not every
  // bullet of the note.
  const noop = () => {};
  const stableResolveConflict = useLatestCallback(onResolveConflict ?? noop);
  const stableUndo = useLatestCallback(onUndo ?? noop);
  const stableRedo = useLatestCallback(onRedo ?? noop);
  const stableZoomBlock = useLatestCallback(onZoomBlock ?? noop);
  const stableExtractBlock = useLatestCallback(onExtractBlock ?? noop);
  const stableInlineBlock = useLatestCallback(onInlineBlock ?? noop);
  const stableUpdateBlock = useLatestCallback(onUpdateBlock);
  const stableSlashCommand = useLatestCallback(onSlashCommand ?? ((_id: string, _text: string, apply: () => void) => apply()));
  const stableCreateBlockBelow = useLatestCallback(handleCreateBlockBelow);
  const stableCreateBlockAbove = useLatestCallback(handleCreateBlockAbove);
  const stablePasteMultiLines = useLatestCallback(handlePasteMultiLines);
  const stablePasteImages = useLatestCallback(handlePasteImages);
  const offersTemplates = Boolean(canEdit && templateSource);
  const stableDeleteBlock = useLatestCallback(handleDeleteBlock);
  const stableMergeWithPrevious = useLatestCallback(handleMergeWithPrevious);
  const stableIndentBlock = useLatestCallback(handleIndentBlock);
  const stableToggleBranch = useLatestCallback(handleToggleBranch);
  const stableNavigateFocus = useLatestCallback(handleNavigateFocus);
  const stableBlockActivity = useLatestCallback(onBlockActivity ?? noop);
  const stableFieldShows = useLatestCallback(onFieldShows ?? noop);
  const stableLockedDrawing = useLatestCallback(onLockedDrawing ?? noop);
  const stableOpenTask = useLatestCallback(onOpenTask ?? noop);
  const stableTagClick = useLatestCallback(onTagClick ?? noop);
  const stableWikiLinkClick = useLatestCallback(onWikiLinkClick ?? noop);
  const stableCopyBlockLink = useLatestCallback(onCopyBlockLink ?? noop);
  // Dragging: a bullet names itself by its ID; its place in the list changes with every bullet added above
  const indexOf = (blockId: string) => blocks.findIndex((b) => b.id === blockId);
  const stableDragStartBlock = useLatestCallback((blockId: string, e: React.DragEvent) => handleDragStartBlock(indexOf(blockId), e));
  const stableDragOverBlock = useLatestCallback((e: React.DragEvent, blockId: string) => handleDragOverBlock(e, indexOf(blockId)));
  const stableDropBlock = useLatestCallback((blockId: string, e?: React.DragEvent) => {
    if (draggedIndex === null && e && dropTextOnto(e, blockId)) return;
    handleDropBlock(indexOf(blockId));
  });
  // What every bullet shares (OutlinerActionsContext). It keeps its identity while only the bullets change: it
  // changes when a handler comes or goes or a value of the whole tree changes, and then every bullet renders.
  // Optional handlers stay undefined when missing (a bullet shows its buttons only for the ones it has).
  const hasZoomBlock = Boolean(onZoomBlock);
  const hasExtractBlock = Boolean(onExtractBlock);
  const hasInlineBlock = Boolean(onInlineBlock);
  const hasSlashCommand = Boolean(onSlashCommand);
  const hasBlockActivity = Boolean(onBlockActivity);
  const hasFieldShows = Boolean(onFieldShows);
  const hasOpenTask = Boolean(onOpenTask);
  const hasTagClick = Boolean(onTagClick);
  const hasWikiLinkClick = Boolean(onWikiLinkClick);
  const hasCopyBlockLink = Boolean(onCopyBlockLink);
  const hasLockedDrawing = Boolean(onLockedDrawing);
  const hasResolveConflict = Boolean(canEdit && onResolveConflict);
  const hasUndo = Boolean(onUndo);
  const hasRedo = Boolean(onRedo);
  const actions = useMemo<OutlinerActions>(
    () => ({
      docId,
      levelOffset,
      canAppendBelow: canEdit,
      onZoomBlock: hasZoomBlock ? stableZoomBlock : undefined,
      onExtractBlock: hasExtractBlock ? stableExtractBlock : undefined,
      onInlineBlock: hasInlineBlock ? stableInlineBlock : undefined,
      onTemplateCommand: offersTemplates ? handleTemplateCommand : undefined,
      onUpdateBlock: stableUpdateBlock,
      onSlashCommand: hasSlashCommand ? stableSlashCommand : undefined,
      onCreateBlockBelow: stableCreateBlockBelow,
      onCreateBlockAbove: stableCreateBlockAbove,
      onDeleteBlock: stableDeleteBlock,
      onMergeWithPrevious: stableMergeWithPrevious,
      onIndentBlock: stableIndentBlock,
      onToggleBranch: stableToggleBranch,
      onNavigateFocus: stableNavigateFocus,
      onFocusBlock: setFocusedBlockId,
      onBlurBlock: handleBlurBlock,
      onBlockActivity: hasBlockActivity ? stableBlockActivity : undefined,
      onFieldShows: hasFieldShows ? stableFieldShows : undefined,
      onOpenTask: hasOpenTask ? stableOpenTask : undefined,
      onTagClick: hasTagClick ? stableTagClick : undefined,
      onWikiLinkClick: hasWikiLinkClick ? stableWikiLinkClick : undefined,
      onCopyBlockLink: hasCopyBlockLink ? stableCopyBlockLink : undefined,
      onDragStartBlock: stableDragStartBlock,
      onDragOverBlock: stableDragOverBlock,
      onDropBlock: stableDropBlock,
      registerTextareaRef,
      onPasteMultiLines: stablePasteMultiLines,
      onPasteImages: stablePasteImages,
      onLockedDrawing: hasLockedDrawing ? stableLockedDrawing : undefined,
      onResolveConflict: hasResolveConflict ? stableResolveConflict : undefined,
      onUndo: hasUndo ? stableUndo : undefined,
      onRedo: hasRedo ? stableRedo : undefined,
    }),
    // Only what decides the value: the stable… functions and the others here keep their identity
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      docId, levelOffset, canEdit, offersTemplates, hasZoomBlock, hasExtractBlock, hasInlineBlock, hasSlashCommand,
      hasBlockActivity, hasFieldShows, hasOpenTask, hasTagClick, hasWikiLinkClick, hasCopyBlockLink, hasLockedDrawing,
      hasResolveConflict, hasUndo, hasRedo,
    ]
  );

  // --- Image files dragged onto the note (desktop, file manager, an image out of a browser tab) ---
  // They become image bullets like pasted images (lib/pasteImages.ts, handlePasteImages): dropped onto a
  // bullet's row they go there (an empty bullet becomes the image, otherwise they follow it on its level),
  // between two rows below the upper one, below the last bullet and outside the bullets (fileDragAtEnd) at the
  // end of the note. Only drags with files count while dragging: a bullet dragged by its handle or text
  // dragged within a field carry none and stay as they were. An image out of a browser tab without a file
  // is only known on the drop (its HTML or address). Files without an image get a short hint.
  const [fileDropAt, setFileDropAt] = useState<string | null>(null);
  // Uploads on their way below a bullet: images and attached files counted apart, so the notice names them
  const [droppingImages, setDroppingImages] = useState<{ anchorId: string; count: number; files: number } | null>(null);
  const fileDropRow = (e: React.DragEvent): string | null => {
    const root = treeRootRef.current;
    if (!root) return null;
    const hit = (e.target as HTMLElement | null)?.closest?.('[data-outline-block]');
    let id = hit && root.contains(hit) ? hit.getAttribute('data-outline-block') : null;
    if (!id) {
      // Between rows (or below them): the row above the pointer; below the last one is the end of the note
      const rows = Array.from(root.querySelectorAll<HTMLElement>(':scope > [data-outline-block]'));
      const last = rows[rows.length - 1];
      if (!last || e.clientY > last.getBoundingClientRect().bottom) return FILE_DROP_END;
      const above = rows.filter((r) => r.getBoundingClientRect().top <= e.clientY).pop() ?? rows[0];
      id = above.getAttribute('data-outline-block');
    }
    return id && !lockedBlocks?.has(id) ? id : null;
  };
  const dropImagesAt = (target: string, images: PastedImages) => {
    const anchorId = target === FILE_DROP_END ? blocks[blocks.length - 1]?.id : target;
    if (!anchorId) return;
    const count = images.files.length + images.urls.length;
    void insertImages(
      docId,
      images,
      (contents) => {
        // The bullet as its field has it right now, when the cursor is in it (typing not saved yet)
        const field = textareaMapRef.current.get(anchorId);
        const current = blocksRef.current.find((b) => b.id === anchorId);
        const anchor = current && field && document.activeElement === field ? { ...current, content: field.value } : undefined;
        stablePasteImages(anchorId, contents, anchor);
      },
      (delta) =>
        setDroppingImages((cur) => {
          const same = cur?.anchorId === anchorId;
          const n = (same ? cur.count : 0) + delta;
          const files = same ? cur.files : 0;
          return n > 0 || files > 0 ? { anchorId, count: Math.max(0, n), files } : null;
        })
    );
    return count;
  };
  const dropAttachmentsAt = (target: string, files: File[]) => {
    const anchorId = target === FILE_DROP_END ? blocks[blocks.length - 1]?.id : target;
    if (!anchorId) return;
    void insertAttachments(
      docId,
      files,
      (contents) => {
        const field = textareaMapRef.current.get(anchorId);
        const current = blocksRef.current.find((b) => b.id === anchorId);
        const anchor = current && field && document.activeElement === field ? { ...current, content: field.value } : undefined;
        stablePasteImages(anchorId, contents, anchor);
      },
      (delta) =>
        setDroppingImages((cur) => {
          const same = cur?.anchorId === anchorId;
          const files = (same ? cur.files : 0) + delta;
          const count = same ? cur.count : 0;
          return files > 0 || count > 0 ? { anchorId, count, files: Math.max(0, files) } : null;
        })
    );
  };
  const handleFileDrag = (e: React.DragEvent, atEnd = false) => {
    if (!canEdit) return;
    if (e.type === 'dragleave') {
      if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setFileDropAt(null);
      return;
    }
    if (e.type === 'drop') {
      setFileDropAt(null);
      const { images, otherFiles, attachments } = droppedImages(e.dataTransfer);
      if (!images && otherFiles === 0) return;
      e.preventDefault();
      e.stopPropagation();
      const target = atEnd ? FILE_DROP_END : fileDropRow(e);
      if (images && target) dropImagesAt(target, images);
      // Other files become attached files (or a hint while the administration has switched them off)
      if (attachments.length > 0 && target) dropAttachmentsAt(target, attachments);
      else if (otherFiles > 0) showError(i18n.t('workspace:media.dropOnlyImages'));
      return;
    }
    // dragenter, dragover: only file drags; their drop must reach the note (or the browser opens the file)
    const kind = draggedFiles(e.dataTransfer);
    if (!kind) return;
    e.preventDefault();
    e.stopPropagation();
    e.dataTransfer.dropEffect = 'copy';
    setFileDropAt(kind === 'images' ? (atEnd ? FILE_DROP_END : fileDropRow(e)) : null);
  };
  fileDragAtEndRef.current = (e) => handleFileDrag(e, true);
  // The row the files would go to gets an outline; set on the element itself, so the bullets do not render
  // again while the pointer moves over them
  useEffect(() => {
    if (!fileDropAt || fileDropAt === FILE_DROP_END) return;
    const rows = treeRootRef.current?.querySelectorAll(':scope > [data-outline-block]') ?? [];
    const row = Array.from(rows).find((r) => r.getAttribute('data-outline-block') === fileDropAt);
    row?.setAttribute('data-file-drop', '');
    return () => row?.removeAttribute('data-file-drop');
  }, [fileDropAt]);
  // The drag left the page or ended somewhere else
  useEffect(() => {
    if (!fileDropAt) return;
    const clear = () => setFileDropAt(null);
    window.addEventListener('drop', clear);
    window.addEventListener('dragend', clear);
    return () => {
      window.removeEventListener('drop', clear);
      window.removeEventListener('dragend', clear);
    };
  }, [fileDropAt]);

  // Each bullet's element is kept with the values it was made from: a bullet whose values are unchanged gets
  // the same element again, and React passes over it without comparing its props one by one. With thousands
  // of bullets, making and comparing them all was most of the time after Enter or a pause in typing. Every
  // value a bullet's props come from is in its row values; the handlers and the values of the whole tree come
  // from OutlinerActionsContext (when that changes, the context renders every bullet).
  const guides = guideCounts(visibleEntries, levelOffset || 0, focusedBlockId);
  const prevRows = rowCacheRef.current;
  const nextRows: RowCache = new Map();
  const rowElements = visibleEntries.map(({ block, index, hasChildren, maxAllowedLevel, siblingFollows, listMarker }, entryIdx) => {
    const isLast = entryIdx === visibleEntries.length - 1;
    const isFocused = focusedBlockId === block.id;
    const rowCanEdit = canEdit && !lockedBlocks?.has(block.id);
    const lockedBy = lockedBlocks?.get(block.id);
    const originalLockedBy = block.conflictOf && block.conflictOf !== 'title' ? lockedBlocks?.get(block.conflictOf) : undefined;
    // The line in front of the row a dragged bullet would land at, indented to the level it would take
    const dropIndent =
      dragOverIndex === index && draggedIndex !== null && draggedIndex !== index
        ? Math.max(0, dragOverLevel - (levelOffset || 0))
        : null;
    const isTargeted = highlightedBlockId === block.id;
    const inRangeSelection = rangeRowIds?.has(block.id) || wholeRowIds?.has(block.id);
    const values = [block, isLast, siblingFollows, maxAllowedLevel, hasChildren, isFocused, rowCanEdit, lockedBy, originalLockedBy, listMarker, dropIndent, isTargeted, inRangeSelection, guides[entryIdx]];
    const cached = prevRows.get(block.id);
    const element =
      cached && sameValues(cached.values, values) ? cached.element : (
        <OutlinerBlock
          key={block.id}
          block={block}
          isLast={isLast}
          siblingFollows={siblingFollows}
          guides={guides[entryIdx]}
          maxAllowedLevel={maxAllowedLevel}
          hasChildren={hasChildren}
          isFocused={isFocused}
          canEdit={rowCanEdit}
          lockedBy={lockedBy}
          originalLockedBy={originalLockedBy}
          listMarker={listMarker}
          dropIndent={dropIndent}
          isTargeted={isTargeted}
          inRangeSelection={inRangeSelection}
        />
      );
    nextRows.set(block.id, { values, element });
    // Dropped images on their way: below the bullet they go to
    if (droppingImages?.anchorId === block.id) {
      return (
        <React.Fragment key={block.id}>
          {element}
          <div style={{ paddingLeft: `calc(var(--outline-indent) * ${Math.max(0, (block.level || 0) - levelOffset)} + 28px)` }}>
            <PastingImagesNotice count={droppingImages.count} files={droppingImages.files} />
          </div>
        </React.Fragment>
      );
    }
    return element;
  });
  rowCacheRef.current = nextRows;

  return (
    // The rows space themselves (mt-0.5 first:mt-0): space-y's sibling rule (`> * ~ *`) made Chrome restyle
    // every bullet below an inserted or removed one
    <div
      ref={treeRootRef}
      onMouseDownCapture={handleTreeMouseDownCapture}
      onKeyDownCapture={handleTreeKeyDownCapture}
      onDragEnter={handleFileDrag}
      onDragOver={handleFileDrag}
      onDragLeave={handleFileDrag}
      onDrop={handleFileDrag}
    >
      <OutlinerActionsContext.Provider value={actions}>{rowElements}</OutlinerActionsContext.Provider>

      {canEdit && trailingArea && (
        <div
          className={`${compact ? 'min-h-10' : 'min-h-56'} relative mt-0.5 first:mt-0 pt-2 pl-2 transition-colors cursor-text ${
            fileDropAt === FILE_DROP_END ? 'border-t-2 border-accent bg-accent/10 rounded-sm' : dragOverIndex === blocks.length ? 'bg-accent/10 rounded-sm' : ''
          }`}
          onClick={(e) => {
            if (e.target !== e.currentTarget && (e.target as HTMLElement).closest('button, a, input, textarea, select')) {
              return;
            }
            if (blocks.length === 0) {
              const firstBlock: DocumentBlock = {
                id: `blk_${Date.now().toString(36)}_0`,
                documentId: docId,
                type: 'text',
                content: '',
                level: levelOffset || 0,
                position: 1000,
              };
              pendingFocusRef.current = { blockId: firstBlock.id, cursor: 'start' };
              onCreateBlock(firstBlock);
            } else {
              const lastBlock = blocks[blocks.length - 1];
              if (lastBlock.content && lastBlock.content.trim() !== '') {
                // A click below the note starts a plain bullet, even after a to-do
                handleCreateBlockBelow(lastBlock.id, '', 'text');
              } else {
                focusBlockInput(lastBlock.id, 'end');
              }
            }
          }}
          onDragOver={(e) => {
            e.preventDefault();
            if (draggedIndex !== null) handleDragOverBlock(e, blocks.length);
            else if (draggedText(e.dataTransfer)) e.dataTransfer.dropEffect = textDropEffect(e.dataTransfer);
          }}
          onDrop={(e) => {
            if (draggedIndex !== null || !dropTextAtEnd(e)) handleDropBlock(blocks.length);
          }}
        >
          {/* Where a bullet dragged below the last one lands, indented to the level it would take (like the
              line in a row, OutlinerBlock) */}
          {dragOverIndex === blocks.length && draggedIndex !== null && (
            <span
              aria-hidden="true"
              data-drop-line={Math.max(0, dragOverLevel - (levelOffset || 0))}
              className="absolute top-0 right-1 h-1.5 pointer-events-none"
              style={{ left: `calc(var(--outline-indent) * ${Math.max(0, dragOverLevel - (levelOffset || 0))} + 25px)` }}
            >
              <span className="absolute left-0 top-0 w-1.5 h-1.5 rounded-full bg-accent" />
              <span className="absolute left-1 right-0 top-0.5 h-0.5 rounded-full bg-accent" />
            </span>
          )}
        </div>
      )}
      {templatePick && templateSource && (
        <TemplatePicker
          anchor={templatePick.anchor}
          templates={templateSource.templates}
          onPick={(tpl) => {
            const { blockId } = templatePick;
            setTemplatePick(null);
            void insertTemplate(blockId, tpl.id);
          }}
          onClose={() => {
            const { blockId } = templatePick;
            setTemplatePick(null);
            focusBlockInput(blockId, 'end');
          }}
        />
      )}
      {showMobileBar && (
        <MobileOutlineBar
          onOutdent={() => runOnFocused((id) => handleIndentBlock(id, -1))}
          onIndent={() => runOnFocused((id) => handleIndentBlock(id, 1))}
          onMoveUp={() => runOnFocused((id) => onMoveSibling?.(id, -1))}
          onMoveDown={() => runOnFocused((id) => onMoveSibling?.(id, 1))}
        />
      )}
    </div>
  );
});
