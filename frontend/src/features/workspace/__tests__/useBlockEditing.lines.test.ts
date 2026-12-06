import { describe, it, expect } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useBlockEditing } from '../useBlockEditing';
import { DocumentBlock } from '../../../lib/types';

const code = (content: string, lines: string) => ({ id: 'c', type: 'code', content, lines, level: 0, position: 1 }) as DocumentBlock;

const setup = (initial: DocumentBlock[]) => {
  const current = { current: initial };
  const { result } = renderHook(() =>
    useBlockEditing({
      docId: 'd1',
      canEdit: true,
      inTrash: false,
      embedded: false,
      zoomedBlockId: null,
      childBlocks: initial,
      scrollRef: { current: null },
      outlinerTreeRef: { current: null },
      currentBlocksRef: current,
      applyLocalBlocks: (update) => {
        current.current = typeof update === 'function' ? update(current.current) : update;
      },
    })
  );
  return { result, current };
};

describe('useBlockEditing: marked lines of a code block follow its text', () => {
  it('moves the marks with lines typed above them, in the same change', () => {
    const { result, current } = setup([code('a\nb\nc', '2-3')]);
    act(() => result.current.handleUpdateBlock(code('neu\na\nb\nc', '2-3')));
    expect(current.current[0].lines).toBe('3-4');
    // A field that has not rendered the shift yet sends the old marks: the bullet's own count
    act(() => result.current.handleUpdateBlock(code('neu\na\nb\nc!', '2-3')));
    expect(current.current[0].lines).toBe('3-4');
  });

  it('takes a mark change as it is when the text stays', () => {
    const { result, current } = setup([code('a\nb', '1')]);
    act(() => result.current.handleUpdateBlocks([code('a\nb', '1-2')]));
    expect(current.current[0].lines).toBe('1-2');
  });
});
