import React from 'react';
import { safeHref } from './safeUrl';
import { parseWikiLink, WikiLink, WikiLinkResolver, wikiLinkText } from './wikiLink';
import i18n from '../i18n';
import { SECRET_REF_SOURCE, secretIdOf } from './secretRef';
import { MENTION_REF_SOURCE, mentionIdOf } from './mentions';
import { MentionChip } from '../components/MentionChip';

/**
 * Parses inline markdown:
 * - **bold** or __bold__
 * - *italic* or _italic_
 * - ~~strikethrough~~
 * - ==highlighted== (Obsidian's highlighter, in the theme's --color-highlight)
 * - `code`
 * - [label](url)
 * - #hashtag (only when `options.onTagClick` is given), rendered inline as a clickable chip
 * - [[wiki link]] shown by its own text or the note's current title (`options.resolveWikiLink`), clickable
 *   with `options.onWikiLinkClick`
 * - {{secret:id}} as dots (revealable with `options.renderSecret`)
 * - {{mention:id}} as "@Name" with the person's current name
 */
export interface InlineMarkdownOptions {
  onTagClick?: (tag: string) => void;
  onWikiLinkClick?: (link: WikiLink) => void;
  resolveWikiLink?: WikiLinkResolver;
  renderSecret?: (secretId: string, key: string) => React.ReactNode;
}

// Built once for each of the two variants (with or without hashtags) instead of on every call
const inlineTokenRegex = (withTags: boolean) =>
  new RegExp(
    '(' + SECRET_REF_SOURCE + '|' + MENTION_REF_SOURCE + '|\\[\\[[^\\]]+\\]\\]|https?:\\/\\/[^\\s<>()\\[\\]]+[^\\s<>()\\[\\].,;:!?"\']|`[^`]+`|\\*\\*[^*]+\\*\\*|__[^_]+__|~~[^~]+~~|==[^=\\s](?:[^=]*[^=\\s])?==|\\*[^*]+\\*|_[^_]+_|\\[([^\\]]+)\\]\\(([^)]+)\\)' + (withTags ? '|#[\\p{L}\\p{N}_-]+' : '') + ')',
    'gu'
  );
const INLINE_TOKENS = inlineTokenRegex(false);
const INLINE_TOKENS_WITH_TAGS = inlineTokenRegex(true);
const UNDERSCORE_WORD_CHAR = /[\p{L}\p{N}_]/u;

function renderInlineTokens(text: string, options?: InlineMarkdownOptions): React.ReactNode[] {
  if (!text) return [];

  // Shared instance: bold, italic and struck-through text call this again for their inside, which moves
  // lastIndex, so after each token it is put back to where the token ended
  const regex = options?.onTagClick ? INLINE_TOKENS_WITH_TAGS : INLINE_TOKENS;
  regex.lastIndex = 0;

  const elements: React.ReactNode[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(text)) !== null) {
    const token = match[0];
    const end = match.index + token.length;

    // Underscores inside a word are no emphasis (as in CommonMark): DOCUMENT_STORAGE_KEY or snake_case_name
    // stay plain text. The search goes on one character later, so a real _emphasis_ starting inside the match still counts.
    if (
      token.startsWith('_') &&
      (UNDERSCORE_WORD_CHAR.test(text[match.index - 1] ?? '') || UNDERSCORE_WORD_CHAR.test(text[end] ?? ''))
    ) {
      regex.lastIndex = match.index + 1;
      continue;
    }

    if (match.index > lastIndex) {
      elements.push(text.slice(lastIndex, match.index));
    }
    const key = `${match.index}-${token}`;

    const secretId = secretIdOf(token);
    const mentionId = mentionIdOf(token);
    if (mentionId) {
      elements.push(<MentionChip key={key} userId={mentionId} />);
    } else if (secretId) {
      elements.push(
        options?.renderSecret ? (
          options.renderSecret(secretId, key)
        ) : (
          <span key={key} aria-hidden="true" className="before:content-['••••'] font-mono text-muted" />
        )
      );
    } else if (/^https?:\/\//.test(token)) {
      const href = safeHref(token);
      elements.push(
        href ? (
          <a
            key={key}
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            className="text-accent underline underline-offset-2 decoration-accent/40 hover:decoration-accent break-all"
            onClick={(e) => e.stopPropagation()}
          >
            {token}
          </a>
        ) : (
          token
        )
      );
    } else if (token.startsWith('[[') && token.endsWith(']]')) {
      const link = parseWikiLink(token.slice(2, -2));
      const onClick = options?.onWikiLinkClick;
      const target = options?.resolveWikiLink?.(link);
      const shownTitle = target?.title || link.title;
      elements.push(
        onClick ? (
          <span
            key={key}
            role="button"
            tabIndex={-1}
            onClick={(e) => {
              e.stopPropagation();
              onClick(link);
            }}
            className="text-status-info underline decoration-status-info/40 underline-offset-2 hover:decoration-status-info cursor-pointer"
            title={link.blockId ? i18n.t('common:wikiLink.toBlock', { title: shownTitle }) : i18n.t('common:wikiLink.openNote', { title: shownTitle })}
          >
            {wikiLinkText(link, target)}
          </span>
        ) : (
          <span key={key} className="text-status-info">
            {wikiLinkText(link, target)}
          </span>
        )
      );
    } else if (token.startsWith('#')) {
      const prevChar = match.index > 0 ? text[match.index - 1] : '';
      if (prevChar && !/[\s(]/.test(prevChar)) {
        // e.g. an URL fragment like https://x/#anchor: keep as plain text
        elements.push(token);
      } else {
        const tag = token.slice(1);
        elements.push(
          <span
            key={key}
            role="button"
            tabIndex={-1}
            onClick={(e) => {
              e.stopPropagation();
              options?.onTagClick?.(tag);
            }}
            className="text-accent bg-accent-dim hover:bg-accent/20 rounded-btn px-0.5 cursor-pointer transition-colors"
            title={i18n.t('common:filterTag', { tag })}
          >
            {token}
          </span>
        );
      }
    } else if (token.startsWith('`') && token.endsWith('`')) {
      elements.push(
        <code key={key} className="px-1.5 py-0.5 rounded-sm bg-main/[0.12] text-main font-mono text-[0.9em]">
          {token.slice(1, -1)}
        </code>
      );
    } else if (
      (token.startsWith('**') && token.endsWith('**')) ||
      (token.startsWith('__') && token.endsWith('__'))
    ) {
      elements.push(
        <strong key={key} className="font-semibold text-main">
          {renderInlineTokens(token.slice(2, -2), options)}
        </strong>
      );
    } else if (
      (token.startsWith('*') && token.endsWith('*')) ||
      (token.startsWith('_') && token.endsWith('_'))
    ) {
      elements.push(
        <em key={key} className="italic text-main/90">
          {renderInlineTokens(token.slice(1, -1), options)}
        </em>
      );
    } else if (token.startsWith('==') && token.endsWith('==') && token.length > 4) {
      elements.push(
        <mark key={key} className="mark-highlight">
          {renderInlineTokens(token.slice(2, -2), options)}
        </mark>
      );
    } else if (token.startsWith('~~') && token.endsWith('~~')) {
      elements.push(
        <del key={key} className="line-through text-muted/80">
          {renderInlineTokens(token.slice(2, -2), options)}
        </del>
      );
    } else if (token.startsWith('[') && match[2] && match[3] && safeHref(match[3])) {
      const label = match[2];
      const url = safeHref(match[3]) as string;
      elements.push(
        <a
          key={key}
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          className="text-accent underline hover:opacity-80 transition-opacity"
          onClick={(e) => e.stopPropagation()}
        >
          {label}
        </a>
      );
    } else {
      elements.push(token);
    }

    lastIndex = end;
    regex.lastIndex = end;
  }

  if (lastIndex < text.length) {
    elements.push(text.slice(lastIndex));
  }

  return elements;
}

// Start of a task's note for a one-line preview (Kanban card, task row): whitespace and line breaks
// collapsed, at most `max` characters with "…" after a cut. A mention counts as a short name and is never
// cut in half, so the preview does not carry the whole note into the page.
export const NOTE_PREVIEW_CHARS = 60;
const MENTION_PREVIEW_WEIGHT = 10;
export function notePreview(text: string, max = NOTE_PREVIEW_CHARS): string {
  const flat = (text || '').replace(/\s+/g, ' ').trim();
  let used = 0;
  let pos = 0;
  for (const m of flat.matchAll(new RegExp(MENTION_REF_SOURCE, 'g'))) {
    const before = m.index! - pos;
    if (used + before > max) break;
    used += before;
    if (used + MENTION_PREVIEW_WEIGHT > max) return flat.slice(0, m.index).trimEnd() + '…';
    used += MENTION_PREVIEW_WEIGHT;
    pos = m.index! + m[0].length;
  }
  const rest = flat.length - pos;
  if (used + rest <= max) return flat;
  return flat.slice(0, pos + (max - used)).trimEnd() + '…';
}

// Plain text with only its @-mentions shown as names (subtasks, which have no other formatting)
export function renderMentions(text: string): React.ReactNode[] {
  if (!text || !text.includes('{{mention:')) return [text];
  const out: React.ReactNode[] = [];
  let last = 0;
  for (const m of text.matchAll(new RegExp(MENTION_REF_SOURCE, 'g'))) {
    if (m.index! > last) out.push(text.slice(last, m.index));
    out.push(<MentionChip key={`${m.index}`} userId={mentionIdOf(m[0]) || ''} />);
    last = m.index! + m[0].length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

/**
 * Parses inline markdown and fenced code blocks:
 * - ```lang\ncode\n```
 * - **bold** or __bold__
 * - *italic* or _italic_
 * - ~~strikethrough~~
 * - `code`
 * - [label](url)
 */
export function renderInlineMarkdown(text: string, options?: InlineMarkdownOptions): React.ReactNode[] {
  if (!text) return [];

  if (text.includes('```')) {
    const codeBlockRegex = /(```[a-zA-Z0-9_-]*\r?\n[\s\S]*?```|```[\s\S]*?```)/g;
    const parts = text.split(codeBlockRegex);
    const nodes: React.ReactNode[] = [];

    parts.forEach((part, partIdx) => {
      if (part.startsWith('```') && part.endsWith('```')) {
        const lines = part.split(/\r?\n/);
        const firstLine = lines[0].slice(3).trim();
        const codeLines = lines.slice(1, lines.length - 1);
        const code = codeLines.join('\n');
        nodes.push(
          <div
            key={`fenced-${partIdx}`}
            className="p-2.5 my-2 rounded-sm bg-code text-accent font-mono text-xs overflow-x-auto border select-text"
          >
            {firstLine && (
              <div className="text-[10px] text-faint uppercase font-sans pb-1 select-none">
                {firstLine}
              </div>
            )}
            <pre className="whitespace-pre overflow-x-auto font-mono text-status-ok leading-relaxed">
              <code>{code}</code>
            </pre>
          </div>
        );
      } else if (part) {
        nodes.push(...renderInlineTokens(part, options));
      }
    });

    return nodes;
  }

  return renderInlineTokens(text, options);
}

export function MarkdownViewer({ content, className = '' }: { content: string; className?: string }) {
  if (!content) return null;

  const lines = content.split('\n');
  const renderedNodes: React.ReactNode[] = [];
  let inCodeBlock = false;
  let codeBlockLines: string[] = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];

    if (line.trim().startsWith('```')) {
      if (inCodeBlock) {
        renderedNodes.push(
          <pre key={`code-${i}`} className="p-2.5 my-2 rounded-sm bg-panel-elevated text-accent font-mono text-xs overflow-x-auto border">
            <code>{codeBlockLines.join('\n')}</code>
          </pre>
        );
        codeBlockLines = [];
        inCodeBlock = false;
      } else {
        inCodeBlock = true;
        codeBlockLines = [];
      }
      continue;
    }

    if (inCodeBlock) {
      codeBlockLines.push(line);
      continue;
    }

    const trimmed = line.trim();

    if (trimmed.startsWith('### ')) {
      renderedNodes.push(
        <h3 key={i} className="text-sm font-bold text-main mt-2 mb-1">
          {renderInlineMarkdown(trimmed.slice(4))}
        </h3>
      );
    } else if (trimmed.startsWith('## ')) {
      renderedNodes.push(
        <h2 key={i} className="text-base font-bold text-main mt-3 mb-1">
          {renderInlineMarkdown(trimmed.slice(3))}
        </h2>
      );
    } else if (trimmed.startsWith('# ')) {
      renderedNodes.push(
        <h1 key={i} className="text-lg font-bold text-main mt-3 mb-1.5">
          {renderInlineMarkdown(trimmed.slice(2))}
        </h1>
      );
    } else if (trimmed.startsWith('> ')) {
      renderedNodes.push(
        <blockquote key={i} className="border-l-2 border-accent pl-2.5 my-1 text-muted italic">
          {renderInlineMarkdown(trimmed.slice(2))}
        </blockquote>
      );
    } else if (trimmed.startsWith('- ') || trimmed.startsWith('* ')) {
      renderedNodes.push(
        <div key={i} className="flex items-start gap-1.5 my-0.5">
          <span className="text-accent mt-0.5">•</span>
          <span className="flex-1 text-main">{renderInlineMarkdown(trimmed.slice(2))}</span>
        </div>
      );
    } else if (/^\d+\.\s/.test(trimmed)) {
      const matchNum = trimmed.match(/^(\d+)\.\s(.*)$/);
      renderedNodes.push(
        <div key={i} className="flex items-start gap-1.5 my-0.5">
          <span className="text-muted text-[11px] font-mono mt-0.5">{matchNum ? matchNum[1] + '.' : '•'}</span>
          <span className="flex-1 text-main">{renderInlineMarkdown(matchNum ? matchNum[2] : trimmed)}</span>
        </div>
      );
    } else if (trimmed === '') {
      renderedNodes.push(<div key={i} className="h-2" />);
    } else {
      renderedNodes.push(
        <div key={i} className="my-0.5 text-main leading-relaxed">
          {renderInlineMarkdown(line)}
        </div>
      );
    }
  }

  if (inCodeBlock && codeBlockLines.length > 0) {
    renderedNodes.push(
      <pre key="code-end" className="p-2.5 my-2 rounded-sm bg-panel-elevated text-accent font-mono text-xs overflow-x-auto border">
        <code>{codeBlockLines.join('\n')}</code>
      </pre>
    );
  }

  return <div className={`markdown-body text-xs ${className}`}>{renderedNodes}</div>;
}
