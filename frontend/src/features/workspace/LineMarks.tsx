import React, { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { isMarked, MAX_BLOCK_HEIGHT, MIN_BLOCK_HEIGHT, type LineRange } from '../../lib/lineRanges';

// Marked lines of a code block or a file preview (the bullet's `lines`, lib/lineRanges.ts): the line
// numbers take a double click (a double tap on touch screens) to mark a line or take its mark off, and a
// click with Shift marks the range from the line marked last. The marks show as bands behind the text.

/** Two taps on the same number within this time count as a double tap (ms) */
const DOUBLE_TAP = 450;

export interface LineGutterProps {
  /** Lines shown */
  count: number;
  /** Number of the first line shown */
  start?: number;
  ranges: LineRange[];
  /** Marks lines from..to or takes the mark off them; without it the numbers only show the marks */
  onMark?: (from: number, to: number, mark: boolean) => void;
  gutterRef?: React.Ref<HTMLDivElement>;
  onScroll?: React.UIEventHandler<HTMLDivElement>;
  onWheel?: React.WheelEventHandler<HTMLDivElement>;
  className?: string;
  testId?: string;
}

export const LineGutter: React.FC<LineGutterProps> = ({ count, start = 1, ranges, onMark, gutterRef, onScroll, onWheel, className = '', testId }) => {
  const { t } = useTranslation('workspace');
  const lastTap = useRef<{ line: number; at: number } | null>(null);
  const anchor = useRef<number | null>(null);
  const click = (e: React.MouseEvent, line: number) => {
    if (!onMark) return;
    e.preventDefault();
    const now = Date.now();
    if (e.shiftKey && anchor.current !== null) {
      onMark(anchor.current, line, true);
      lastTap.current = null;
      return;
    }
    const prev = lastTap.current;
    if (prev && prev.line === line && now - prev.at < DOUBLE_TAP) {
      lastTap.current = null;
      anchor.current = line;
      onMark(line, line, !isMarked(ranges, line));
      return;
    }
    lastTap.current = { line, at: now };
  };
  return (
    <div
      ref={gutterRef}
      aria-hidden="true"
      onScroll={onScroll}
      onWheel={onWheel}
      data-testid={testId}
      data-line-gutter
      title={onMark ? t('code.markHint') : undefined}
      // Wide enough to hit on a phone; a double tap must not zoom the page there
      className={`select-none py-2 font-mono text-xs leading-relaxed text-right shrink-0 ${
        onMark ? 'min-w-11 sm:min-w-0 cursor-pointer touch-manipulation' : ''
      } ${className}`}
    >
      {Array.from({ length: count }, (_, i) => {
        const line = start + i;
        const marked = isMarked(ranges, line);
        return (
          <div
            key={line}
            data-line-number={line}
            data-marked={marked || undefined}
            // Mouse down would take the focus out of the code and select text: the click alone marks
            onMouseDown={onMark ? (e) => e.preventDefault() : undefined}
            onClick={onMark ? (e) => click(e, line) : undefined}
            className={`pl-2.5 pr-2 ${marked ? 'line-highlight text-code-fg font-semibold' : 'text-faint'} ${onMark ? 'hover:text-code-fg' : ''}`}
          >
            {line}
          </div>
        );
      })}
    </div>
  );
};

/**
 * Bands behind the marked lines of the text next to a LineGutter: absolute in a box with the same font and
 * the same top padding (py-2) as the gutter. A text that scrolls moves them with a transform of their own
 * (bandsRef), like its line numbers.
 */
export const LineBands: React.FC<{ ranges: LineRange[]; start?: number; count: number; bandsRef?: React.Ref<HTMLDivElement> }> = ({
  ranges,
  start = 1,
  count,
  bandsRef,
}) => {
  const end = start + count - 1;
  const shown = ranges.filter(([a, b]) => b >= start && a <= end);
  if (shown.length === 0) return null;
  return (
    <div
      ref={bandsRef}
      aria-hidden="true"
      className="absolute inset-x-0 top-0 pointer-events-none font-mono text-xs leading-relaxed"
    >
      {shown.map(([a, b]) => {
        const from = Math.max(a, start);
        const to = Math.min(b, end);
        return (
          <div
            key={a}
            data-line-band={`${from}-${to}`}
            className="absolute inset-x-0 line-highlight"
            style={{ top: `calc(0.5rem + ${from - start} * 1.625em)`, height: `calc(${to - from + 1} * 1.625em)` }}
          />
        );
      })}
    </div>
  );
};

/**
 * The handle at the bottom edge of a code block or file preview: dragging sets its height for everyone
 * (the bullet's `height`), a double click gives it back its automatic height. getHeight: the height shown
 * when dragging starts; onDrag shows the height while dragging, onDone stores it.
 */
export const HeightHandle: React.FC<{ getHeight: () => number; onDrag: (h: number | null) => void; onDone: (h: number) => void }> = ({
  getHeight,
  onDrag,
  onDone,
}) => {
  const { t } = useTranslation('workspace');
  const [dragging, setDragging] = useState(false);
  const down = (e: React.PointerEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const startY = e.clientY;
    const height = getHeight();
    const target = e.currentTarget as Element;
    target.setPointerCapture?.(e.pointerId);
    let h = height;
    setDragging(true);
    const move = (ev: PointerEvent) => {
      h = Math.round(Math.min(MAX_BLOCK_HEIGHT, Math.max(MIN_BLOCK_HEIGHT, height + ev.clientY - startY)));
      onDrag(h);
    };
    const up = () => {
      target.removeEventListener('pointermove', move as EventListener);
      target.removeEventListener('pointerup', up);
      target.removeEventListener('pointercancel', up);
      setDragging(false);
      onDrag(null);
      if (Math.abs(h - height) > 1) onDone(h);
    };
    target.addEventListener('pointermove', move as EventListener);
    target.addEventListener('pointerup', up);
    target.addEventListener('pointercancel', up);
  };
  return (
    <div
      className={`absolute left-0 right-0 bottom-0 h-4 sm:h-2 z-10 cursor-ns-resize flex items-end justify-center transition-opacity ${
        dragging ? 'opacity-100' : 'opacity-100 sm:opacity-0 sm:group-hover/height:opacity-100'
      }`}
      style={{ touchAction: 'none' }}
      onPointerDown={down}
      onDoubleClick={(e) => {
        e.stopPropagation();
        onDone(0);
      }}
      title={t('code.resizeHint')}
      data-height-handle
    >
      <span className="mb-0.5 block w-10 h-1 rounded-full bg-border" />
    </div>
  );
};
