import React, { useEffect, useRef } from 'react';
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
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { ASTNode, ASTNodeProps, ASTNodeType, BlockLock, UserPresence } from '@/types/ast';
import { Badge } from '@/components/ui/badge';

interface BlockItemProps {
  node: ASTNode;
  depth?: number;
  index: number;
  totalSiblings: number;
  mySocketId: string | null;
  readOnly?: boolean;
  locks: BlockLock[];
  presence: UserPresence[];
  recentDeltaIds: Record<string, number>;
  onUpdateContent: (blockId: string, content: string) => void;
  onUpdateProps: (blockId: string, props: Partial<ASTNodeProps>) => void;
  onChangeType: (blockId: string, type: ASTNodeType) => void;
  onInsertAfter: (blockId: string, type: ASTNodeType) => void;
  onAddChild: (blockId: string) => void;
  onDelete: (blockId: string) => void;
  onMove: (blockId: string, dir: 'up' | 'down') => void;
  onFocusBlock: (blockId: string) => void;
  onBlurBlock: (blockId: string) => void;
  onCursorChange: (blockId: string, start: number, end: number) => void;
}

const BLOCK_TYPE_OPTIONS: Array<{ type: ASTNodeType; label: string; icon: React.ReactNode }> = [
  { type: 'paragraph', label: 'Text', icon: <Type className="h-3.5 w-3.5" /> },
  { type: 'heading', label: 'Heading', icon: <Heading1 className="h-3.5 w-3.5" /> },
  { type: 'code', label: 'Code', icon: <Code2 className="h-3.5 w-3.5" /> },
  { type: 'list', label: 'List', icon: <List className="h-3.5 w-3.5" /> },
  { type: 'blockquote', label: 'Quote', icon: <Quote className="h-3.5 w-3.5" /> },
  { type: 'callout', label: 'Callout', icon: <Info className="h-3.5 w-3.5" /> },
  { type: 'divider', label: 'Divider', icon: <Minus className="h-3.5 w-3.5" /> },
];

export const BlockItem = React.memo(function BlockItem({
  node,
  depth = 0,
  index,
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

  const handleSelectOrKey = (e: React.SyntheticEvent<HTMLTextAreaElement>) => {
    const target = e.currentTarget;
    onCursorChange(node.id, target.selectionStart || 0, target.selectionEnd || 0);
  };

  const renderEditorBody = () => {
    if (node.type === 'divider') {
      return (
        <div className="py-3">
          <hr className="border-t-2 border-border" />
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
            value={node.content}
            readOnly={isDisabled}
            onFocus={() => !readOnly && onFocusBlock(node.id)}
            onBlur={() => onBlurBlock(node.id)}
            onSelect={handleSelectOrKey}
            onKeyUp={handleSelectOrKey}
            onChange={(e) => onUpdateContent(node.id, e.target.value)}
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

    const textClass = cn(
      'w-full resize-none bg-transparent focus:outline-none placeholder:text-muted-foreground/60',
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
              <span className="text-sm font-semibold text-muted-foreground">{index + 1}.</span>
            ) : (
              <span className="mt-2 block h-1.5 w-1.5 rounded-full bg-primary/80" />
            )}
          </div>
        )}

        <textarea
          ref={textareaRef}
          value={node.content}
          readOnly={isDisabled}
          onFocus={() => !readOnly && onFocusBlock(node.id)}
          onBlur={() => onBlurBlock(node.id)}
          onSelect={handleSelectOrKey}
          onKeyUp={handleSelectOrKey}
          onChange={(e) => onUpdateContent(node.id, e.target.value)}
          placeholder={
            isHeading
              ? 'Heading...'
              : isCodePlaceholder(node.type)
          }
          rows={1}
          className={cn(
            textClass,
            isList && listType === 'check' && node.props?.checked && 'line-through opacity-60'
          )}
        />
      </div>
    );
  };

  return (
    <div
      className={cn(
        'group relative rounded-xl border transition-all duration-150 p-3',
        depth > 0 && 'ml-6 border-l-2 border-l-primary/30',
        isLockedByOther
          ? 'border-amber-500/60 bg-amber-500/10 backdrop-blur-md'
          : isLockedByMe
          ? 'border-primary/50 glass-surface'
          : hasRecentDelta
          ? 'border-emerald-500/60 bg-emerald-500/10 backdrop-blur-md'
          : 'border-transparent hover:border-border bg-card/50 hover:glass-surface'
      )}
    >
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
