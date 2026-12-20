import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  CheckSquare,
  Code2,
  CornerDownRight,
  Heading1,
  Info,
  List,
  Lock,
  Minus,
  Plus,
  Quote,
  Sparkles,
  Trash2,
  Type,
  Workflow,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { markdownToRichHtml, richElementToMarkdown } from '@/lib/richFormat';
import { formatOrderedMarker } from '@/lib/listFormat';
import { DEFAULT_MERMAID_CODE, MermaidDiagram } from '@/components/MermaidDiagram';
import { ASTNode, ASTNodeProps, ASTNodeType, BlockLock, UserPresence } from '@/types/ast';
import { Badge } from '@/components/ui/badge';

interface BlockItemProps {
  node: ASTNode;
  depth?: number;
  index: number;
  orderedNumber?: number;
  totalSiblings: number;
  mySocketId: string | null;
  readOnly?: boolean;
  locks: BlockLock[];
  presence: UserPresence[];
  recentDeltaIds: Record<string, number>;
  onUpdateContent: (blockId: string, content: string) => void;
  onUpdateProps: (blockId: string, props: Partial<ASTNodeProps>) => void;
  onChangeType: (blockId: string, type: ASTNodeType) => void;
  onInsertAfter: (blockId: string, type: ASTNodeType, props?: Partial<ASTNodeProps>) => void;
  onAddChild: (blockId: string) => void;
  onDelete: (blockId: string) => void;
  onMove: (blockId: string, dir: 'up' | 'down') => void;
  onFocusBlock: (blockId: string, editorEl?: HTMLElement | null) => void;
  onBlurBlock: (blockId: string) => void;
  onCursorChange: (blockId: string, start: number, end: number) => void;
}

interface SlashCommandOption {
  id: string;
  label: string;
  desc: string;
  type: ASTNodeType;
  props?: Partial<ASTNodeProps>;
}

const SLASH_COMMANDS: SlashCommandOption[] = [
  { id: 'h1', label: 'Heading 1', desc: 'Large section title', type: 'heading', props: { level: 1 } },
  { id: 'h2', label: 'Heading 2', desc: 'Medium section heading', type: 'heading', props: { level: 2 } },
  { id: 'h3', label: 'Heading 3', desc: 'Small subsection heading', type: 'heading', props: { level: 3 } },
  { id: 'p', label: 'Text', desc: 'Plain paragraph block', type: 'paragraph' },
  { id: 'bullet', label: 'Bulleted list', desc: 'Simple bullet list item', type: 'list', props: { listType: 'bullet' } },
  { id: 'ordered', label: 'Numbered list', desc: 'Ordered list item', type: 'list', props: { listType: 'ordered' } },
  { id: 'check', label: 'Checklist', desc: 'Interactive to-do checkbox', type: 'list', props: { listType: 'check', checked: false } },
  { id: 'code', label: 'Code block', desc: 'Monospace syntax block', type: 'code' },
  { id: 'quote', label: 'Quote', desc: 'Highlighted blockquote', type: 'blockquote' },
  { id: 'callout', label: 'Callout', desc: 'Info notice banner', type: 'callout' },
  { id: 'diagram', label: 'Diagram', desc: 'Live Mermaid flowchart', type: 'diagram' },
  { id: 'divider', label: 'Divider', desc: 'Horizontal page separator', type: 'divider' },
];

const BLOCK_TYPE_OPTIONS: Array<{ type: ASTNodeType; label: string; icon: React.ReactNode }> = [
  { type: 'paragraph', label: 'Text', icon: <Type className="h-3.5 w-3.5" /> },
  { type: 'heading', label: 'Heading', icon: <Heading1 className="h-3.5 w-3.5" /> },
  { type: 'code', label: 'Code', icon: <Code2 className="h-3.5 w-3.5" /> },
  { type: 'list', label: 'List', icon: <List className="h-3.5 w-3.5" /> },
  { type: 'blockquote', label: 'Quote', icon: <Quote className="h-3.5 w-3.5" /> },
  { type: 'callout', label: 'Callout', icon: <Info className="h-3.5 w-3.5" /> },
  { type: 'diagram', label: 'Diagram', icon: <Workflow className="h-3.5 w-3.5" /> },
  { type: 'divider', label: 'Divider', icon: <Minus className="h-3.5 w-3.5" /> },
];

function isCaretAtStart(el: HTMLElement): boolean {
  const sel = window.getSelection();
  if (!sel || sel.rangeCount === 0 || !sel.isCollapsed) return false;
  const range = sel.getRangeAt(0);
  if (!el.contains(range.startContainer)) return false;
  const preRange = document.createRange();
  preRange.selectNodeContents(el);
  preRange.setEnd(range.startContainer, range.startOffset);
  return preRange.toString().length === 0;
}

export const BlockItem = React.memo(function BlockItem({
  node,
  depth = 0,
  index,
  orderedNumber,
  totalSiblings,
  mySocketId,
  readOnly = false,
  locks,
  presence,
  recentDeltaIds,
  onUpdateContent,
  onUpdateProps,
  onChangeType,
  onInsertAfter,
  onAddChild,
  onDelete,
  onMove,
  onFocusBlock,
  onBlurBlock,
  onCursorChange,
}: BlockItemProps) {
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const richRef = useRef<HTMLDivElement | null>(null);
  const lastSyncedMdRef = useRef<string>(node.content);
  const [slashQuery, setSlashQuery] = useState<string | null>(null);
  const [slashIndex, setSlashIndex] = useState(0);
  const [diagramEditOpen, setDiagramEditOpen] = useState(true);

  const filteredSlashCommands = useMemo(() => {
    if (slashQuery === null) return [];
    const q = slashQuery.toLowerCase();
    return SLASH_COMMANDS.filter(
      (c) => c.label.toLowerCase().includes(q) || c.desc.toLowerCase().includes(q)
    );
  }, [slashQuery]);

  const lock = locks.find((l) => l.blockId === node.id);
  const isLockedByOther = Boolean(lock && lock.socketId !== mySocketId);
  const isDisabled = readOnly || isLockedByOther;
  const isLockedByMe = Boolean(lock && lock.socketId === mySocketId);

  const activeUsersHere = presence.filter(
    (u) => u.activeBlockId === node.id && u.socketId !== mySocketId
  );
  const hasRecentDelta = Boolean(recentDeltaIds[node.id]);

  // Auto-resize textarea height cleanly without causing layout jitter
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight}px`;
  }, [node.content, node.type, node.props?.level]);

  // Sync Markdown -> Rich HTML into contentEditable when not actively typing or on remote CRDT updates
  useEffect(() => {
    const el = richRef.current;
    if (!el) return;
    const isFocused = document.activeElement === el;
    if (!isFocused || lastSyncedMdRef.current !== node.content) {
      if (isFocused && lastSyncedMdRef.current === node.content) return;
      const currentDomMd = richElementToMarkdown(el);
      if (currentDomMd !== node.content) {
        el.innerHTML = markdownToRichHtml(node.content);
      }
      lastSyncedMdRef.current = node.content;
    }
  }, [node.content, node.type]);

  const handleSelectOrKey = (e: React.SyntheticEvent<HTMLTextAreaElement>) => {
    const target = e.currentTarget;
    onCursorChange(node.id, target.selectionStart || 0, target.selectionEnd || 0);
  };

  const handleRichSelect = () => {
    const el = richRef.current;
    if (!el) return;
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0 || !el.contains(sel.anchorNode)) return;
    onCursorChange(node.id, sel.anchorOffset, sel.focusOffset);
  };

  const applySlashCommand = (cmd: SlashCommandOption) => {
    const cleaned = node.content.replace(/(?:^|\s)\/[a-zA-Z0-9]*$/, '');
    lastSyncedMdRef.current = cleaned;
    if (richRef.current) {
      richRef.current.innerHTML = markdownToRichHtml(cleaned);
    }
    onUpdateContent(node.id, cleaned);
    onChangeType(node.id, cmd.type);
    if (cmd.props) {
      onUpdateProps(node.id, cmd.props);
    }
    setSlashQuery(null);
    setSlashIndex(0);
    requestAnimationFrame(() => {
      if (cmd.type === 'code') {
        textareaRef.current?.focus();
      } else {
        richRef.current?.focus();
      }
    });
  };

  const handleTextareaChange = (nextValue: string) => {
    lastSyncedMdRef.current = nextValue;
    onUpdateContent(node.id, nextValue);
    const match = nextValue.match(/(?:^|\s)\/([a-zA-Z0-9]*)$/);
    if (match && !readOnly) {
      setSlashQuery(match[1]);
      setSlashIndex(0);
    } else if (slashQuery !== null) {
      setSlashQuery(null);
    }
  };

  const handleRichInput = () => {
    const el = richRef.current;
    if (!el) return;
    const md = richElementToMarkdown(el);
    lastSyncedMdRef.current = md;
    onUpdateContent(node.id, md);
    const match = md.match(/(?:^|\s)\/([a-zA-Z0-9]*)$/);
    if (match && !readOnly) {
      setSlashQuery(match[1]);
      setSlashIndex(0);
    } else if (slashQuery !== null) {
      setSlashQuery(null);
    }
  };

  const handleRichKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (slashQuery !== null && filteredSlashCommands.length > 0) {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSlashIndex((i) => (i + 1) % filteredSlashCommands.length);
        return;
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSlashIndex((i) => (i - 1 + filteredSlashCommands.length) % filteredSlashCommands.length);
        return;
      }
      if (e.key === 'Enter') {
        e.preventDefault();
        applySlashCommand(filteredSlashCommands[slashIndex] || filteredSlashCommands[0]);
        return;
      }
      if (e.key === 'Escape') {
        e.preventDefault();
        setSlashQuery(null);
        return;
      }
    }

    // Google Docs-style Enter in lists & headings
    if (e.key === 'Enter' && !e.shiftKey && !readOnly && !isLockedByOther) {
      if (node.type === 'list') {
        e.preventDefault();
        if (!node.content.trim()) {
          onChangeType(node.id, 'paragraph');
        } else {
          onInsertAfter(node.id, 'list', {
            listType: (node.props?.listType as 'bullet' | 'ordered' | 'check') || 'bullet',
            listStyle: node.props?.listStyle,
            checked: false,
          });
        }
        return;
      }
      if (node.type === 'heading') {
        e.preventDefault();
        onInsertAfter(node.id, 'paragraph');
        return;
      }
    }

    // Backspace at start of a list item removes the list marker (converts to paragraph)
    if (
      e.key === 'Backspace' &&
      node.type === 'list' &&
      !readOnly &&
      !isLockedByOther &&
      (!node.content || isCaretAtStart(e.currentTarget))
    ) {
      e.preventDefault();
      onChangeType(node.id, 'paragraph');
      return;
    }

    // Backspace on an empty non-list block removes it cleanly (when siblings exist)
    if (
      e.key === 'Backspace' &&
      !node.content &&
      totalSiblings > 1 &&
      !readOnly &&
      !isLockedByOther
    ) {
      e.preventDefault();
      onDelete(node.id);
      return;
    }

    if ((e.ctrlKey || e.metaKey) && !readOnly && !isLockedByOther) {
      const key = e.key.toLowerCase();
      if (key === 'b') {
        e.preventDefault();
        document.execCommand('bold');
        handleRichInput();
      } else if (key === 'i') {
        e.preventDefault();
        document.execCommand('italic');
        handleRichInput();
      }
    }
  };

  const handleTextareaKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (slashQuery !== null && filteredSlashCommands.length > 0) {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSlashIndex((i) => (i + 1) % filteredSlashCommands.length);
        return;
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSlashIndex((i) => (i - 1 + filteredSlashCommands.length) % filteredSlashCommands.length);
        return;
      }
      if (e.key === 'Enter') {
        e.preventDefault();
        applySlashCommand(filteredSlashCommands[slashIndex] || filteredSlashCommands[0]);
        return;
      }
      if (e.key === 'Escape') {
        e.preventDefault();
        setSlashQuery(null);
        return;
      }
    }

    // Backspace on an empty code block removes it cleanly (when siblings exist)
    if (
      e.key === 'Backspace' &&
      !node.content &&
      totalSiblings > 1 &&
      !readOnly &&
      !isLockedByOther
    ) {
      e.preventDefault();
      onDelete(node.id);
    }
  };

  const renderEditorBody = () => {
    if (node.type === 'divider') {
      return (
        <div className="py-3">
          <hr className="border-t-2 border-border" />
        </div>
      );
    }

    if (node.type === 'diagram') {
      const diagramCode = node.content || DEFAULT_MERMAID_CODE;
      return (
        <div className="overflow-hidden rounded-xl border border-slate-800 bg-slate-950 text-slate-100 shadow-xs">
          <div className="flex items-center justify-between border-b border-slate-800/80 bg-slate-900/90 px-3 py-1.5 text-xs text-slate-400">
            <span className="flex items-center gap-1.5 font-mono">
              <Workflow className="h-3.5 w-3.5 text-emerald-400" />
              Mermaid Diagram
            </span>
            {!readOnly && (
              <button
                type="button"
                onClick={() => setDiagramEditOpen((v) => !v)}
                className="rounded bg-slate-800 px-2 py-0.5 text-[11px] font-medium text-slate-200 hover:bg-slate-700 cursor-pointer"
              >
                {diagramEditOpen ? 'Hide Source' : 'Edit Source'}
              </button>
            )}
          </div>
          <div className="p-4 bg-slate-950/80">
            <MermaidDiagram code={diagramCode} />
          </div>
          {diagramEditOpen && !readOnly && (
            <textarea
              ref={textareaRef}
              data-block-id={node.id}
              value={node.content}
              readOnly={isDisabled}
              onFocus={(e) => !readOnly && onFocusBlock(node.id, e.currentTarget)}
              onBlur={() => {
                setSlashQuery(null);
                onBlurBlock(node.id);
              }}
              onSelect={handleSelectOrKey}
              onKeyUp={handleSelectOrKey}
              onKeyDown={handleTextareaKeyDown}
              onChange={(e) => handleTextareaChange(e.target.value)}
              placeholder={DEFAULT_MERMAID_CODE}
              rows={3}
              spellCheck={false}
              className="w-full resize-none border-t border-slate-800/80 bg-slate-900/60 p-3 font-mono text-xs leading-relaxed text-slate-200 placeholder:text-slate-500 focus:outline-none"
            />
          )}
        </div>
      );
    }

    if (node.type === 'code') {
      const lang = String(node.props?.language || 'typescript');
      return (
        <div className="overflow-hidden rounded-xl border border-slate-800 bg-slate-950 text-slate-100 shadow-xs">
          <div className="flex items-center justify-between border-b border-slate-800/80 bg-slate-900/90 px-3 py-1.5 text-xs text-slate-400">
            <span className="flex items-center gap-1.5 font-mono">
              <Code2 className="h-3.5 w-3.5 text-indigo-400" />
              Code Block
            </span>
            <select
              aria-label="Code language"
              value={lang}
              disabled={isDisabled}
              onChange={(e) => onUpdateProps(node.id, { language: e.target.value })}
              className="rounded bg-slate-800 px-2 py-0.5 font-mono text-xs text-slate-200 outline-none focus:ring-1 focus:ring-indigo-400"
            >
              <option value="typescript">typescript</option>
              <option value="javascript">javascript</option>
              <option value="python">python</option>
              <option value="json">json</option>
              <option value="bash">bash</option>
            </select>
          </div>
          <textarea
            ref={textareaRef}
            data-block-id={node.id}
            value={node.content}
            readOnly={isDisabled}
            onFocus={(e) => !readOnly && onFocusBlock(node.id, e.currentTarget)}
            onBlur={() => {
              setSlashQuery(null);
              onBlurBlock(node.id);
            }}
            onSelect={handleSelectOrKey}
            onKeyUp={handleSelectOrKey}
            onKeyDown={handleTextareaKeyDown}
            onChange={(e) => handleTextareaChange(e.target.value)}
            placeholder="// Write code..."
            rows={2}
            spellCheck={false}
            className="w-full resize-none bg-transparent p-3.5 font-mono text-[13px] leading-relaxed text-slate-100 placeholder:text-slate-500 focus:outline-none"
          />
        </div>
      );
    }

    const headingLevel = Number(node.props?.level || 2);
    const isHeading = node.type === 'heading';
    const isQuote = node.type === 'blockquote';
    const isCallout = node.type === 'callout';
    const isList = node.type === 'list';
    const listType = node.props?.listType || 'bullet';

    const align = node.props?.align;
    const alignClass =
      align === 'center' ? 'text-center' : align === 'right' ? 'text-right' : 'text-left';

    const textClass = cn(
      'w-full resize-none bg-transparent focus:outline-none placeholder:text-muted-foreground/50',
      alignClass,
      isHeading && headingLevel === 1 && 'text-2xl sm:text-3xl font-bold tracking-tight',
      isHeading && headingLevel === 2 && 'text-xl font-semibold tracking-tight',
      isHeading && headingLevel === 3 && 'text-lg font-semibold',
      !isHeading && 'text-[15px] leading-relaxed'
    );

    const wrapperClass = cn(
      isQuote && 'border-l-4 border-primary/70 bg-muted/40 pl-4 py-2 rounded-r-lg italic text-muted-foreground',
      isCallout &&
        'rounded-xl border border-primary/20 bg-accent/60 px-4 py-3 text-accent-foreground flex items-start gap-3',
      isList && 'flex items-start gap-2.5'
    );

    return (
      <div className={wrapperClass}>
        {isCallout && <Info className="mt-1 h-4 w-4 shrink-0 text-primary" />}

        {isList && (
          <div className="mt-1 shrink-0">
            {listType === 'check' ? (
              <button
                type="button"
                disabled={isDisabled}
                onClick={() => onUpdateProps(node.id, { checked: !node.props?.checked })}
                className={cn(
                  'flex h-4 w-4 items-center justify-center rounded border transition-colors cursor-pointer',
                  node.props?.checked
                    ? 'border-primary bg-primary text-primary-foreground'
                    : 'border-input bg-card hover:border-primary'
                )}
                aria-label="Toggle checklist item"
              >
                {node.props?.checked && <CheckSquare className="h-3 w-3" />}
              </button>
            ) : listType === 'ordered' ? (
              <span className="inline-block min-w-[1.25rem] text-sm font-semibold tabular-nums text-muted-foreground">
                {formatOrderedMarker(orderedNumber ?? index + 1, node.props?.listStyle)}
              </span>
            ) : node.props?.listStyle === 'circle' ? (
              <span className="mt-2 block h-1.5 w-1.5 rounded-full border-[1.5px] border-primary/80 bg-transparent" />
            ) : node.props?.listStyle === 'square' ? (
              <span className="mt-2 block h-1.5 w-1.5 rounded-[1px] bg-primary/80" />
            ) : (
              <span className="mt-2 block h-1.5 w-1.5 rounded-full bg-primary/80" />
            )}
          </div>
        )}

        <div
          ref={richRef}
          data-block-id={node.id}
          contentEditable={!isDisabled}
          suppressContentEditableWarning
          role="textbox"
          aria-multiline="true"
          data-placeholder={isHeading ? 'Heading...' : isCodePlaceholder(node.type)}
          onFocus={(e) => !readOnly && onFocusBlock(node.id, e.currentTarget)}
          onBlur={() => {
            setSlashQuery(null);
            onBlurBlock(node.id);
          }}
          onInput={handleRichInput}
          onPaste={(e) => {
            e.preventDefault();
            const plain = e.clipboardData.getData('text/plain');
            if (plain) {
              document.execCommand('insertText', false, plain);
              handleRichInput();
            }
          }}
          onKeyUp={handleRichSelect}
          onMouseUp={handleRichSelect}
          onKeyDown={handleRichKeyDown}
          className={cn(
            textClass,
            'min-h-[1.5em] whitespace-pre-wrap break-words empty:before:content-[attr(data-placeholder)] empty:before:text-muted-foreground/50 empty:before:pointer-events-none',
            isList && listType === 'check' && node.props?.checked && 'line-through opacity-60'
          )}
        />
      </div>
    );
  };

  return (
    <div
      className={cn(
        'group relative rounded-xl border transition-all duration-150 px-3 py-2',
        depth > 0 && 'ml-6 border-l-2 border-l-primary/30',
        isLockedByOther
          ? 'border-amber-500/60 bg-amber-500/10 backdrop-blur-md'
          : isLockedByMe
          ? 'border-primary/40 bg-primary/[0.03]'
          : hasRecentDelta
          ? 'border-emerald-500/60 bg-emerald-500/10 backdrop-blur-md'
          : 'border-transparent hover:bg-muted/25'
      )}
    >
      {/* Floating "/" Slash Command Palette */}
      {slashQuery !== null && filteredSlashCommands.length > 0 && !readOnly && (
        <div
          onMouseDown={(e) => e.preventDefault()}
          className="absolute left-3 top-full z-40 mt-1 w-64 rounded-xl border border-border/80 bg-card/95 p-1.5 shadow-2xl backdrop-blur-xl"
        >
          <div className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
            Insert / Convert Block
          </div>
          <div className="max-h-56 overflow-y-auto space-y-0.5">
            {filteredSlashCommands.map((cmd, idx) => (
              <button
                key={cmd.id}
                type="button"
                onClick={() => applySlashCommand(cmd)}
                className={cn(
                  'flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs transition-colors cursor-pointer',
                  idx === slashIndex
                    ? 'bg-primary text-primary-foreground'
                    : 'hover:bg-muted/70 text-foreground'
                )}
              >
                <span className="font-medium">{cmd.label}</span>
                <span
                  className={cn(
                    'text-[10px]',
                    idx === slashIndex ? 'text-primary-foreground/80' : 'text-muted-foreground'
                  )}
                >
                  {cmd.desc}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}
      {/* Top status bar: Presence, Lock, and Network Delta badges */}
      {(isLockedByOther || activeUsersHere.length > 0 || hasRecentDelta) && (
        <div className="mb-2 flex flex-wrap items-center gap-1.5">
          {isLockedByOther && lock && (
            <Badge variant="warning" className="text-[11px]">
              <Lock className="h-3 w-3" />
              {lock.userName} is editing
            </Badge>
          )}
          {activeUsersHere.map((u) => (
            <span
              key={u.socketId}
              className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium text-white shadow-xs"
              style={{ backgroundColor: u.color }}
            >
              <span className="h-1.5 w-1.5 rounded-full bg-white animate-pulse" />
              {u.userName} (pos {u.cursorOffset})
            </span>
          ))}
          {hasRecentDelta && (
            <Badge variant="success" className="text-[11px]">
              <Sparkles className="h-3 w-3" />
              CRDT synced
            </Badge>
          )}
        </div>
      )}

      {/* Block Controls Header (hidden in Read-Only mode) */}
      {!readOnly && (
        <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2 opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100">
        <div className="flex items-center gap-1">
          <select
            aria-label="Block type"
            value={node.type}
            disabled={isLockedByOther}
            onChange={(e) => onChangeType(node.id, e.target.value as ASTNodeType)}
            className="rounded-md border border-border bg-background px-2 py-0.5 text-xs font-medium text-foreground focus:outline-none focus:ring-1 focus:ring-ring"
          >
            {BLOCK_TYPE_OPTIONS.map((opt) => (
              <option key={opt.type} value={opt.type}>
                {opt.label}
              </option>
            ))}
          </select>

          {node.type === 'heading' && (
            <select
              aria-label="Heading level"
              value={Number(node.props?.level || 2)}
              disabled={isLockedByOther}
              onChange={(e) =>
                onUpdateProps(node.id, { level: Number(e.target.value) as 1 | 2 | 3 })
              }
              className="rounded-md border border-border bg-background px-1.5 py-0.5 text-xs text-muted-foreground"
            >
              <option value={1}>H1</option>
              <option value={2}>H2</option>
              <option value={3}>H3</option>
            </select>
          )}

          {node.type === 'list' && (
            <select
              aria-label="List style"
              value={String(node.props?.listType || 'bullet')}
              disabled={isLockedByOther}
              onChange={(e) =>
                onUpdateProps(node.id, {
                  listType: e.target.value as 'bullet' | 'ordered' | 'check',
                })
              }
              className="rounded-md border border-border bg-background px-1.5 py-0.5 text-xs text-muted-foreground"
            >
              <option value="bullet">Bullet</option>
              <option value="ordered">Ordered</option>
              <option value="check">Checklist</option>
            </select>
          )}

          <span className="hidden sm:inline-block font-mono text-[10px] text-muted-foreground/70 pl-1">
            #{node.id.slice(0, 6)}
          </span>
        </div>

        <div className="flex items-center gap-0.5">
          <button
            type="button"
            title="Insert block below"
            onClick={() => onInsertAfter(node.id, 'paragraph')}
            className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
          </button>
          {depth < 3 && (
            <button
              type="button"
              title="Add nested child block"
              onClick={() => onAddChild(node.id)}
              className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground cursor-pointer"
            >
              <CornerDownRight className="h-3.5 w-3.5" />
            </button>
          )}
          <button
            type="button"
            title="Move up"
            disabled={index === 0 || isLockedByOther}
            onClick={() => onMove(node.id, 'up')}
            className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-30 cursor-pointer"
          >
            <ArrowUp className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            title="Move down"
            disabled={index === totalSiblings - 1 || isLockedByOther}
            onClick={() => onMove(node.id, 'down')}
            className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-30 cursor-pointer"
          >
            <ArrowDown className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            title="Delete block"
            disabled={isLockedByOther}
            onClick={() => onDelete(node.id)}
            className="rounded p-1 text-muted-foreground hover:bg-destructive/10 hover:text-destructive disabled:opacity-30 cursor-pointer"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
      )}

      {/* Block Content */}
      {renderEditorBody()}

      {/* Recursive Children AST Nodes */}
      {Array.isArray(node.children) && node.children.length > 0 && (
        <div className="mt-2 space-y-2">
          {node.children.map((child, childIdx) => (
            <BlockItem
              key={child.id}
              node={child}
              depth={depth + 1}
              index={childIdx}
              totalSiblings={node.children.length}
              mySocketId={mySocketId}
              readOnly={readOnly}
              locks={locks}
              presence={presence}
              recentDeltaIds={recentDeltaIds}
              onUpdateContent={onUpdateContent}
              onUpdateProps={onUpdateProps}
              onChangeType={onChangeType}
              onInsertAfter={onInsertAfter}
              onAddChild={onAddChild}
              onDelete={onDelete}
              onMove={onMove}
              onFocusBlock={onFocusBlock}
              onBlurBlock={onBlurBlock}
              onCursorChange={onCursorChange}
            />
          ))}
        </div>
      )}
    </div>
  );
});

function isCodePlaceholder(type: ASTNodeType): string {
  switch (type) {
    case 'blockquote':
      return 'Write a quote...';
    case 'callout':
      return 'Write a callout note...';
    case 'list':
      return 'List item...';
    default:
      return 'Type content here...';
  }
}

// BlockItem: supports slash commands, soft locks, and list Enter/Backspace flow.

// Keyboard Ergonomics: handles slash-menu navigation, list continuation, and Backspace unwrapping.
