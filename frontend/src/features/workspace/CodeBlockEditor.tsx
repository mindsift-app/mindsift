import React, { useState, useEffect, useLayoutEffect, useMemo, useRef, useCallback } from 'react';
import Prism from 'prismjs';
import { Copy, Check } from 'lucide-react';
import { DocumentBlock } from '../../lib/types';
import { useTranslation } from 'react-i18next';
import i18n from '../../i18n';
import { enterWithIndent, indentUnit } from './codeIndent';
import { SelectMenu } from '../../components/SelectMenu';
import { IndentArrows } from './IndentArrows';
import { ownClipboardText } from '../../lib/outlineMarkdown';
import { maskSecrets, secretPlaceholder } from '../../lib/secretRef';
import codeLanguages from './codeLanguages.json';
import { isCodeLanguageLabel, resolveLanguageId } from '../../lib/codeLanguage';
import { lineRanges } from '../../lib/lineRanges';
import { HeightHandle, LineBands, LineGutter } from './LineMarks';

export { isCodeLanguageLabel, resolveLanguageId };

Prism.manual = true;
if (typeof globalThis !== 'undefined') {
  (globalThis as Record<string, unknown>).Prism = Prism;
}

export interface CodeLanguageOption {
  id: string;
  label: string;
  /** The Prism grammar when it is not the id: a format without its own grammar takes a close one */
  prism?: string;
}

export interface CodeLanguageGroup {
  readonly label: string;
  options: CodeLanguageOption[];
}

// The language list lives in codeLanguages.json: the MCP server accepts the same ids and short names for
// code bullets (internal/api/mcp_code.go; a Go test checks that both agree).
const GROUP_LABELS: Record<string, () => string> = {
  config: () => i18n.t('workspace:code.group.config'),
  shell: () => i18n.t('workspace:code.group.shell'),
  web: () => i18n.t('workspace:code.group.web'),
  scripting: () => i18n.t('workspace:code.group.scripting'),
  system: () => i18n.t('workspace:code.group.system'),
  docs: () => i18n.t('workspace:code.group.docs'),
};

const CODE_LANGUAGE_GROUPS: CodeLanguageGroup[] = codeLanguages.groups.map((g) => ({
  get label() {
    return GROUP_LABELS[g.key]();
  },
  options: g.options,
}));

const CODE_LANGUAGES: CodeLanguageOption[] = CODE_LANGUAGE_GROUPS.flatMap((g) => g.options);

const KNOWN_OPTION_IDS = new Set<string>(CODE_LANGUAGES.map((l) => l.id));

const PRISM_GRAMMAR_OF: Record<string, string> = Object.fromEntries(
  CODE_LANGUAGES.filter((l) => l.prism).map((l) => [l.id, l.prism as string])
);

const SHORT_PREFIX_CANDIDATES = new Set<string>([
  'c',
  'go',
  'js',
  'ts',
  'sh',
  'py',
  'rb',
  'rs',
  'cs',
  'kt',
  'hs',
  'md',
  'ex',
  'pl',
  'tf',
  'tex',
  'htm',
  'yml',
  'doc',
  'docker',
  'git',
  'make',
  'proto',
  'plain',
]);

// True when a language token in `/code <lang>` or ````<lang>` cannot be a prefix of another language user is still typing
export function isUnambiguousLanguageShortcut(raw?: string): boolean {
  if (!raw) return false;
  const key = raw.trim().toLowerCase();
  if (SHORT_PREFIX_CANDIDATES.has(key)) return false;
  return Boolean(resolveLanguageId(key));
}

// On-demand loaders for Prism grammars (Vite code-splits each into its own chunk)
const PRISM_LOADERS: Record<string, () => Promise<unknown>> = {
  yaml: () => import('prismjs/components/prism-yaml'),
  json: () => import('prismjs/components/prism-json'),
  toml: () => import('prismjs/components/prism-toml'),
  ini: () => import('prismjs/components/prism-ini'),
  docker: () => import('prismjs/components/prism-docker'),
  nginx: () => import('prismjs/components/prism-nginx'),
  hcl: () => import('prismjs/components/prism-hcl'),
  csv: () => import('prismjs/components/prism-csv'),
  graphql: () => import('prismjs/components/prism-graphql'),
  protobuf: () => import('prismjs/components/prism-protobuf'),
  bash: () => import('prismjs/components/prism-bash'),
  powershell: () => import('prismjs/components/prism-powershell'),
  makefile: () => import('prismjs/components/prism-makefile'),
  systemd: () => import('prismjs/components/prism-systemd'),
  vim: () => import('prismjs/components/prism-vim'),
  diff: () => import('prismjs/components/prism-diff'),
  git: () => import('prismjs/components/prism-git'),
  log: () => import('prismjs/components/prism-log'),
  typescript: () => import('prismjs/components/prism-typescript'),
  jsx: () => import('prismjs/components/prism-jsx'),
  tsx: () => import('prismjs/components/prism-tsx'),
  scss: () => import('prismjs/components/prism-scss'),
  python: () => import('prismjs/components/prism-python'),
  'markup-templating': () => import('prismjs/components/prism-markup-templating'),
  php: () => import('prismjs/components/prism-php'),
  ruby: () => import('prismjs/components/prism-ruby'),
  lua: () => import('prismjs/components/prism-lua'),
  perl: () => import('prismjs/components/prism-perl'),
  go: () => import('prismjs/components/prism-go'),
  rust: () => import('prismjs/components/prism-rust'),
  sql: () => import('prismjs/components/prism-sql'),
  c: () => import('prismjs/components/prism-c'),
  cpp: () => import('prismjs/components/prism-cpp'),
  csharp: () => import('prismjs/components/prism-csharp'),
  java: () => import('prismjs/components/prism-java'),
  kotlin: () => import('prismjs/components/prism-kotlin'),
  swift: () => import('prismjs/components/prism-swift'),
  dart: () => import('prismjs/components/prism-dart'),
  zig: () => import('prismjs/components/prism-zig'),
  elixir: () => import('prismjs/components/prism-elixir'),
  scala: () => import('prismjs/components/prism-scala'),
  haskell: () => import('prismjs/components/prism-haskell'),
  markdown: () => import('prismjs/components/prism-markdown'),
  latex: () => import('prismjs/components/prism-latex'),
  regex: () => import('prismjs/components/prism-regex'),
  properties: () => import('prismjs/components/prism-properties'),
  apacheconf: () => import('prismjs/components/prism-apacheconf'),
  'dns-zone-file': () => import('prismjs/components/prism-dns-zone-file'),
  ignore: () => import('prismjs/components/prism-ignore'),
};

// Prerequisite grammars that must be loaded in order before the target grammar
const PRISM_DEPENDENCIES: Record<string, string[]> = {
  tsx: ['jsx', 'typescript'],
  cpp: ['c'],
  php: ['markup-templating'],
  scala: ['java'],
};

const inFlightGrammarLoads = new Map<string, Promise<boolean>>();

// A name outside the list (a free label) has no grammar; a grammar's prerequisites load by their own key
function toPrismGrammarKey(lang?: string): string {
  if (!lang) return '';
  const resolved = resolveLanguageId(lang);
  if (!resolved) {
    const key = lang.trim().toLowerCase();
    return PRISM_LOADERS[key] ? key : '';
  }
  if (resolved === 'text') return '';
  return PRISM_GRAMMAR_OF[resolved] ?? resolved;
}

export async function loadPrismLanguage(lang?: string): Promise<boolean> {
  const key = toPrismGrammarKey(lang);
  if (!key) return false;
  if (Prism.languages[key]) return true;

  const existing = inFlightGrammarLoads.get(key);
  if (existing) return existing;

  const task = (async () => {
    try {
      const deps = PRISM_DEPENDENCIES[key];
      if (deps) {
        for (const dep of deps) {
          if (!Prism.languages[dep]) {
            await loadPrismLanguage(dep);
          }
        }
      }
      const loader = PRISM_LOADERS[key];
      if (loader) {
        await loader();
      }
      return Boolean(Prism.languages[key]);
    } catch {
      return false;
    } finally {
      inFlightGrammarLoads.delete(key);
    }
  })();

  inFlightGrammarLoads.set(key, task);
  return task;
}

/**
 * Highlighted HTML of code in a language (loaded on demand), or null when the language has no grammar.
 * Prism escapes the text itself, so the result is safe to set as HTML. Used outside the editor too (the
 * preview of attached files, FilePreview.tsx).
 */
export async function highlightCode(code: string, lang?: string): Promise<string | null> {
  const key = toPrismGrammarKey(lang);
  if (!key || !(await loadPrismLanguage(lang))) return null;
  const grammar = Prism.languages[key];
  return grammar ? Prism.highlight(code, grammar, key) : null;
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

/**
 * The code without its last line when the caret sits at the end of an empty (or only indented) last line,
 * else null: then Enter leaves the code block instead of adding another line.
 */
export function contentWithoutEmptyLastLine(content: string, start: number, end: number): string | null {
  if (start !== end || end !== content.length) return null;
  const nl = content.lastIndexOf('\n');
  if (nl === -1 || content.slice(nl + 1).trim() !== '') return null;
  return content.slice(0, nl);
}

export interface CodeBlockEditorProps {
  block: DocumentBlock;
  content?: string;
  canEdit?: boolean;
  textareaRef?: React.MutableRefObject<HTMLTextAreaElement | null>;
  registerTextareaRef?: (blockId: string, el: HTMLTextAreaElement | null) => void;
  onChangeContent?: (content: string) => void;
  onChangeLang?: (lang: string) => void;
  /** Kept for callers; converting back to text lives in the bullet's action bubble now */
  onConvertToText?: () => void;
  handleFocus?: (e: React.FocusEvent<HTMLTextAreaElement>) => void;
  handleBlur?: (e: React.FocusEvent<HTMLTextAreaElement>) => void;
  handleContentChange?: (e: React.ChangeEvent<HTMLTextAreaElement>) => void;
  handleKeyDown?: (e: React.KeyboardEvent<HTMLTextAreaElement>) => void;
  /** Tab inside the code indents the code, so the bullet moves with these arrows next to the language */
  onIndent?: () => void;
  onOutdent?: () => void;
  canIndent?: boolean;
  canOutdent?: boolean;
  /** Someone else holds the bullet: arrows and language stay in place, greyed out (canEdit is false then) */
  locked?: boolean;
  /** Enter on an empty last line leaves the block: that line goes, a new bullet follows below */
  onExitBelow?: (content: string) => void;
  /** Marks lines (double click on their numbers); without it the marks only show */
  onMarkLines?: (from: number, to: number, mark: boolean) => void;
  /** The height dragged at the bottom edge (0: automatic); without it the edge cannot be dragged */
  onChangeHeight?: (height: number) => void;
}

export const CodeBlockEditor: React.FC<CodeBlockEditorProps> = ({
  block,
  content,
  canEdit = true,
  textareaRef,
  registerTextareaRef,
  onChangeContent,
  onChangeLang,
  handleFocus,
  handleBlur,
  handleContentChange,
  handleKeyDown,
  onIndent,
  onOutdent,
  canIndent = false,
  canOutdent = false,
  locked = false,
  onExitBelow,
  onMarkLines,
  onChangeHeight,
}) => {
  const { t } = useTranslation('workspace');
  const isControlled = content !== undefined;
  const [uncontrolledContent, setUncontrolledContent] = useState<string>(block.content || '');
  const currentContent = isControlled ? content : uncontrolledContent;

  useEffect(() => {
    if (!isControlled) {
      // Uncontrolled: the text follows the block when it changes from outside
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setUncontrolledContent(block.content || '');
    }
  }, [block.content, isControlled]);

  const [copied, setCopied] = useState(false);
  const [loadedGrammar, setLoadedGrammar] = useState<string>('');
  const copyTimerRef = useRef<number | null>(null);
  const localTextareaRef = useRef<HTMLTextAreaElement | null>(null);
  const preRef = useRef<HTMLPreElement | null>(null);
  const lineNumbersRef = useRef<HTMLDivElement | null>(null);
  const bandsRef = useRef<HTMLDivElement | null>(null);
  const ranges = useMemo(() => lineRanges(block.lines), [block.lines]);
  // The height while its handle is dragged; else the bullet's (0: as high as the code)
  const [dragHeight, setDragHeight] = useState<number | null>(null);
  const fixedHeight = dragHeight ?? block.height ?? 0;

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const prismLang = toPrismGrammarKey(block.lang);

  useEffect(() => {
    if (!prismLang) return;
    if (Prism.languages[prismLang]) {
      // A grammar already loaded is used at once, others after loading
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setLoadedGrammar(prismLang);
      return;
    }
    let cancelled = false;
    loadPrismLanguage(prismLang).then((loaded) => {
      if (!cancelled && loaded) {
        setLoadedGrammar(prismLang);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [prismLang]);

  const highlightedHtml = useMemo(() => {
    if (!currentContent) return '';
    const activeLang = prismLang && (Prism.languages[prismLang] || loadedGrammar === prismLang) ? prismLang : '';
    if (!activeLang) return escapeHtml(currentContent);
    const grammar = Prism.languages[activeLang];
    if (!grammar) return escapeHtml(currentContent);
    try {
      return Prism.highlight(currentContent, grammar, activeLang);
    } catch {
      return escapeHtml(currentContent);
    }
  }, [currentContent, prismLang, loadedGrammar]);

  const adjustHeight = useCallback(() => {
    const el = localTextareaRef.current;
    if (!el) return;
    if (fixedHeight > 0) {
      el.style.height = `${fixedHeight}px`;
      return;
    }
    el.style.height = 'auto';
    // A horizontal scrollbar takes its height from the field (then a vertical one appeared too)
    const bar = el.offsetHeight - el.clientHeight;
    el.style.height = `${Math.max(22, el.scrollHeight + bar)}px`;
  }, [fixedHeight]);

  useLayoutEffect(() => {
    adjustHeight();
  }, [currentContent, adjustHeight]);

  // Whether the horizontal scrollbar shows depends on the width too (fonts loading, window resized)
  useEffect(() => {
    const el = localTextareaRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    let lastWidth = el.offsetWidth;
    const observer = new ResizeObserver(() => {
      if (el.offsetWidth === lastWidth) return;
      lastWidth = el.offsetWidth;
      adjustHeight();
    });
    observer.observe(el);
    document.fonts?.ready.then(adjustHeight).catch(() => {});
    return () => observer.disconnect();
  }, [adjustHeight]);

  const handleCopy = (e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      const p = navigator.clipboard?.writeText(currentContent);
      if (p && typeof p.catch === 'function') {
        p.catch(() => {});
      }
    } catch {
      // ignore clipboard errors
    }
    setCopied(true);
    if (copyTimerRef.current !== null) {
      window.clearTimeout(copyTimerRef.current);
    }
    copyTimerRef.current = window.setTimeout(() => {
      copyTimerRef.current = null;
      setCopied(false);
    }, 1500);
  };

  const applyContentUpdate = (newVal: string, target: HTMLTextAreaElement) => {
    if (!isControlled) {
      setUncontrolledContent(newVal);
    }
    if (onChangeContent) {
      onChangeContent(newVal);
    } else if (handleContentChange) {
      target.value = newVal;
      handleContentChange({
        target,
        currentTarget: target,
      } as React.ChangeEvent<HTMLTextAreaElement>);
    }
  };

  const onTextareaChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    if (!canEdit) return;
    if (!isControlled) {
      setUncontrolledContent(e.target.value);
    }
    if (handleContentChange) {
      handleContentChange(e);
    } else if (onChangeContent) {
      onChangeContent(e.target.value);
    }
  };

  // The caret after Enter/Tab: set right away and again once React has rendered the new text (before the
  // next key, which would otherwise land at the end of the field)
  const pendingSelectionRef = useRef<[number, number] | null>(null);
  useLayoutEffect(() => {
    const sel = pendingSelectionRef.current;
    if (!sel || !localTextareaRef.current) return;
    pendingSelectionRef.current = null;
    localTextareaRef.current.setSelectionRange(sel[0], sel[1]);
  }, [currentContent]);
  const setSelectionAfterUpdate = (ta: HTMLTextAreaElement, newStart: number, newEnd: number) => {
    ta.setSelectionRange(newStart, newEnd);
    pendingSelectionRef.current = [newStart, newEnd];
  };

  const onTextareaKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    // Enter keeps the line's indentation (one step deeper after ":" or an opening bracket)
    if (canEdit && e.key === 'Enter' && !e.shiftKey && !e.ctrlKey && !e.metaKey && !e.altKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      e.stopPropagation();
      const ta = e.currentTarget;
      const start = ta.selectionStart ?? 0;
      const end = ta.selectionEnd ?? start;
      // A second Enter on the empty last line leaves the block, as in Markdown editors
      const exitTo = onExitBelow ? contentWithoutEmptyLastLine(currentContent, start, end) : null;
      if (exitTo !== null) {
        onExitBelow?.(exitTo);
        return;
      }
      const { value, caret } = enterWithIndent(currentContent, start, end, block.lang);
      applyContentUpdate(value, ta);
      ta.value = value;
      setSelectionAfterUpdate(ta, caret, caret);
      return;
    }

    if (canEdit && e.key === 'Tab') {
      e.preventDefault();
      e.stopPropagation();
      const ta = e.currentTarget;
      const val = currentContent;
      const start = ta.selectionStart ?? 0;
      const end = ta.selectionEnd ?? start;

      const lineStart = start === 0 ? 0 : val.lastIndexOf('\n', start - 1) + 1;
      const effectiveEnd = end > start && val[end - 1] === '\n' ? end - 1 : end;
      const lineEndIdx = val.indexOf('\n', effectiveEnd);
      const blockEnd = lineEndIdx === -1 ? val.length : lineEndIdx;
      const lines = val.slice(lineStart, blockEnd).split('\n');

      const unit = indentUnit(val, block.lang);
      if (!e.shiftKey) {
        const updatedLines = lines.map((line) => unit + line);
        const newVal = val.slice(0, lineStart) + updatedLines.join('\n') + val.slice(blockEnd);
        const newStart = start + unit.length;
        const newEnd = end + updatedLines.length * unit.length;
        applyContentUpdate(newVal, ta);
        ta.value = newVal;
        setSelectionAfterUpdate(ta, newStart, newEnd);
      } else {
        let removedFirst = 0;
        let removedTotal = 0;
        const updatedLines = lines.map((line, idx) => {
          let removeCount = 0;
          if (line.startsWith('\t')) removeCount = 1;
          else removeCount = Math.min(unit.length, line.length - line.replace(/^ +/, '').length);
          if (idx === 0) removedFirst = removeCount;
          removedTotal += removeCount;
          return line.slice(removeCount);
        });
        if (removedTotal > 0) {
          const newVal = val.slice(0, lineStart) + updatedLines.join('\n') + val.slice(blockEnd);
          const newStart = Math.max(lineStart, start - removedFirst);
          const newEnd = Math.max(newStart, end - removedTotal);
          applyContentUpdate(newVal, ta);
          ta.value = newVal;
          setSelectionAfterUpdate(ta, newStart, newEnd);
        }
      }
      return;
    }

    handleKeyDown?.(e);
  };

  // Bullets copied from a note with hidden values: a code block shows its text as it is and cannot show a
  // hidden value, so neither the reference nor the mask of the plain text ("••••", which looks like a value
  // to reveal) goes in, but the placeholder the server writes where a value is not taken over, in its language
  const onTextareaPaste = (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    if (!canEdit) return;
    const own = ownClipboardText(e.clipboardData);
    if (!own) return;
    e.preventDefault();
    const ta = e.currentTarget;
    const start = ta.selectionStart ?? currentContent.length;
    const end = ta.selectionEnd ?? start;
    const pasted = maskSecrets(own, secretPlaceholder());
    const newVal = currentContent.slice(0, start) + pasted + currentContent.slice(end);
    applyContentUpdate(newVal, ta);
    ta.value = newVal;
    setSelectionAfterUpdate(ta, start + pasted.length, start + pasted.length);
  };

  const handleScroll = (e: React.UIEvent<HTMLTextAreaElement>) => {
    const target = e.currentTarget;
    if (preRef.current) {
      preRef.current.scrollTop = target.scrollTop;
      preRef.current.scrollLeft = target.scrollLeft;
    }
    if (lineNumbersRef.current) {
      lineNumbersRef.current.scrollTop = target.scrollTop;
    }
    if (bandsRef.current) {
      bandsRef.current.style.transform = `translateY(${-target.scrollTop}px)`;
    }
  };

  const handleLineNumbersScroll = (e: React.UIEvent<HTMLDivElement>) => {
    const target = e.currentTarget;
    if (localTextareaRef.current) {
      localTextareaRef.current.scrollTop = target.scrollTop;
    }
    if (preRef.current) {
      preRef.current.scrollTop = target.scrollTop;
    }
    if (bandsRef.current) {
      bandsRef.current.style.transform = `translateY(${-target.scrollTop}px)`;
    }
  };

  const handleLineNumbersWheel = (e: React.WheelEvent) => {
    if (localTextareaRef.current) {
      localTextareaRef.current.scrollTop += e.deltaY;
    }
  };

  const lineCount = useMemo(() => {
    return currentContent.split('\n').length;
  }, [currentContent]);

  const rawLang = block.lang || '';
  const selectValue = rawLang ? resolveLanguageId(rawLang) || rawLang : '';
  const hasCustomUnknownLang = Boolean(selectValue && !KNOWN_OPTION_IDS.has(selectValue));
  // Header controls take the code block's own text colour: light themes with dark code blocks (Classic)
  // would otherwise turn them page-dark on hover
  const headerControl =
    'min-h-[44px] sm:min-h-0 bg-transparent text-faint hover:text-code-fg focus:text-code-fg font-mono text-[11px] font-medium border border-transparent hover:border-code-fg/20 focus:border-accent rounded-btn py-0.5 outline-hidden';
  return (
    <div className="group/code group/height relative bg-code rounded-2xl my-0.5 max-w-full overflow-hidden" data-code-lines={block.lines || undefined}>
      {/* Language at the top left; no header bar */}
      <div className="flex items-center gap-0.5 px-1.5 pt-1 text-[11px] font-mono text-faint">
        {/* Phones indent with the bar above the keyboard (MobileOutlineBar): no arrows there, the language
            takes their place */}
        {(canEdit || locked) && (onIndent || onOutdent) && (
          <IndentArrows
            onIndent={onIndent}
            onOutdent={onOutdent}
            canIndent={canIndent}
            canOutdent={canOutdent}
            locked={locked}
            buttonClassName={`${headerControl} min-w-[44px] sm:min-w-0 px-0.5 hidden sm:flex items-center justify-center`}
          />
        )}
        {canEdit || locked ? (
          <SelectMenu
            ariaLabel={t('code.chooseLanguage')}
            title={t('code.chooseLanguage')}
            disabled={locked}
            value={selectValue}
            onChange={(lang) => onChangeLang?.(lang)}
            buttonClassName={`${headerControl} px-1 gap-1`}
            // Alone in its row: as wide as the language shown, not the longest of the list
            fitLabel
            // A name not in the list is taken as typed: the header shows it, the code stays plain
            extraOption={(typed) => {
              const known = resolveLanguageId(typed);
              const option = known && CODE_LANGUAGES.find((l) => l.id === known);
              if (option) return { value: option.id, label: option.label };
              return isCodeLanguageLabel(typed) ? { value: typed, label: t('code.useTyped', { name: typed }) } : null;
            }}
            options={[
              { value: '', label: t('workspace:code.plain') },
              ...(hasCustomUnknownLang ? [{ value: selectValue, label: selectValue }] : []),
              ...CODE_LANGUAGE_GROUPS.flatMap((group) => group.options.map((opt) => ({ value: opt.id, label: opt.label }))),
            ]}
          />
        ) : (
          <span className="font-mono text-[11px] text-faint px-1">{block.lang || t('workspace:code.plain')}</span>
        )}
      </div>

      {/* Copy: round icon button at the bottom right, shown on hover (always on touch screens) */}
      <button
        type="button"
        onClick={handleCopy}
        className="absolute bottom-2 right-2 z-10 h-9 w-9 sm:h-8 sm:w-8 rounded-full bg-panel border border-border shadow-panel flex items-center justify-center text-muted hover:text-main opacity-100 sm:opacity-0 sm:group-hover/code:opacity-100 focus-visible:opacity-100 transition-opacity cursor-pointer"
        title={copied ? t('code.copied') : t('code.copyTitle')}
        aria-label={copied ? t('code.copied') : t('code.copy')}
      >
        {copied ? <Check className="w-3.5 h-3.5 text-status-ok" /> : <Copy className="w-3.5 h-3.5" />}
      </button>

      {/* Live Highlighted Overlay + Textarea with Line Numbers */}
      <div className="flex relative w-full overflow-hidden">
        {/* Line numbers; a double click on one marks its line */}
        <LineGutter
          gutterRef={lineNumbersRef}
          onScroll={handleLineNumbersScroll}
          onWheel={handleLineNumbersWheel}
          testId="code-line-numbers"
          count={lineCount}
          ranges={ranges}
          onMark={canEdit ? onMarkLines : undefined}
          className="overflow-hidden"
        />

        {/* Code Content (Overlay + Textarea) */}
        <div className="relative flex-1 min-w-0 overflow-hidden">
          <LineBands ranges={ranges} count={lineCount} bandsRef={bandsRef} />
          <pre
            ref={preRef}
            aria-hidden="true"
            className="absolute inset-0 m-0 p-2 font-mono text-xs text-code-fg leading-relaxed whitespace-pre pointer-events-none select-none overflow-hidden"
          >
            <code
              className={prismLang ? `language-${prismLang}` : 'language-none'}
              dangerouslySetInnerHTML={{
                __html: highlightedHtml + (currentContent.endsWith('\n') ? '\n' : ''),
              }}
            />
          </pre>
          <textarea
            ref={(el) => {
              localTextareaRef.current = el;
              if (textareaRef) textareaRef.current = el;
              registerTextareaRef?.(block.id, el);
            }}
            rows={1}
            data-own-height="true"
            value={currentContent}
            readOnly={!canEdit}
            spellCheck={false}
            autoCapitalize="off"
            autoComplete="off"
            autoCorrect="off"
            onFocus={handleFocus}
            onBlur={handleBlur}
            onChange={onTextareaChange}
            onKeyDown={onTextareaKeyDown}
            onPaste={onTextareaPaste}
            onScroll={handleScroll}
            style={{ caretColor: 'var(--text-code)' }}
            className={`relative block w-full m-0 p-2 font-mono text-xs leading-relaxed whitespace-pre bg-transparent text-transparent caret-code-fg selection:bg-accent/25 selection:text-transparent border-0 focus:outline-hidden focus:ring-0 resize-none overflow-x-auto code-scroll ${
              fixedHeight > 0 ? 'overflow-y-auto' : 'overflow-y-hidden'
            }`}
          />
        </div>
      </div>
      {canEdit && onChangeHeight && (
        <HeightHandle
          getHeight={() => fixedHeight || localTextareaRef.current?.offsetHeight || 120}
          onDrag={setDragHeight}
          onDone={(h) => onChangeHeight(h)}
        />
      )}
    </div>
  );
};
