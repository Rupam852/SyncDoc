import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Bold,
  Check,
  CheckSquare,
  ChevronDown,
  Code,
  FileSpreadsheet,
  GitBranch,
  Heading1,
  Heading2,
  Heading3,
  Italic,
  Link2,
  List,
  ListOrdered,
  Maximize2,
  MessageSquare,
  Minus,
  Quote,
  Redo2,
  Strikethrough,
  Type,
  Undo2,
} from 'lucide-react';
import { ASTNode, ASTNodeProps, ASTNodeType } from '@/types/ast';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export type InlineFormatType = 'bold' | 'italic' | 'strikeThrough' | 'code' | 'link';

export interface ActiveFormats {
  bold: boolean;
  italic: boolean;
  strikeThrough: boolean;
  code: boolean;
  link: boolean;
}

interface DocsToolbarProps {
  activeBlock: ASTNode | null;
  activeFormats: ActiveFormats;
  readOnly: boolean;
  canUndo: boolean;
  canRedo: boolean;
  pageMode: 'pages' | 'pageless';
  wordCount: number;
  onUndo: () => void;
  onRedo: () => void;
  onChangeBlockStyle: (type: ASTNodeType, props?: Partial<ASTNodeProps>) => void;
  onApplyFormat: (format: InlineFormatType) => void;
  onPrepareLink: () => string;
  onCommitLink: (url: string, label: string) => void;
  onAlignBlock: (align: 'left' | 'center' | 'right') => void;
  onInsertBlock: (type: ASTNodeType, props?: ASTNodeProps) => void;
  onTogglePageMode: () => void;
}

function getStyleKey(block: ASTNode | null): string {
  if (!block) return 'paragraph';
  if (block.type === 'heading') {
    const level = Number(block.props?.level || 2);
    return `heading-${level}`;
  }
  if (block.type === 'list') {
    const listType = String(block.props?.listType || 'bullet');
    return `list-${listType}`;
  }
  return block.type;
}

export function DocsToolbar({
  activeBlock,
  activeFormats,
  readOnly,
  canUndo,
  canRedo,
  pageMode,
  wordCount,
  onUndo,
  onRedo,
  onChangeBlockStyle,
  onApplyFormat,
  onPrepareLink,
  onCommitLink,
  onAlignBlock,
  onInsertBlock,
  onTogglePageMode,
}: DocsToolbarProps) {
  const styleKey = getStyleKey(activeBlock);
  const currentAlign = (activeBlock?.props?.align as 'left' | 'center' | 'right' | undefined) || 'left';
  const isCodeBlock = activeBlock?.type === 'code' || activeBlock?.type === 'diagram';
  const disableInlineFormat = readOnly || !activeBlock || isCodeBlock;
  const [linkOpen, setLinkOpen] = useState(false);
  const [linkText, setLinkText] = useState('');
  const [linkUrl, setLinkUrl] = useState('https://');
  const linkPopoverRef = useRef<HTMLDivElement | null>(null);
  const [styleMenuPos, setStyleMenuPos] = useState<{ top: number; left: number } | null>(null);
  const styleTriggerRef = useRef<HTMLButtonElement | null>(null);
  const styleMenuRef = useRef<HTMLDivElement | null>(null);

  const [listMenu, setListMenu] = useState<{
    kind: 'bullet' | 'ordered';
    top: number;
    left: number;
  } | null>(null);
  const listMenuRef = useRef<HTMLDivElement | null>(null);
  const listCloseTimerRef = useRef<number | null>(null);

  const cancelListMenuClose = () => {
    if (listCloseTimerRef.current !== null) {
      window.clearTimeout(listCloseTimerRef.current);
      listCloseTimerRef.current = null;
    }
  };

  const scheduleListMenuClose = () => {
    cancelListMenuClose();
    listCloseTimerRef.current = window.setTimeout(() => {
      setListMenu(null);
      listCloseTimerRef.current = null;
    }, 180);
  };

  const openListMenuFor = (kind: 'bullet' | 'ordered', el: HTMLElement) => {
    cancelListMenuClose();
    const rect = el.getBoundingClientRect();
    setListMenu({
      kind,
      top: rect.bottom + 6,
      left: Math.min(rect.left, window.innerWidth - 216),
    });
  };

  const bulletStyleOptions = [
    { value: 'disc', label: 'Filled Disc', preview: '•  •  •' },
    { value: 'circle', label: 'Hollow Circle', preview: '◦  ◦  ◦' },
    { value: 'square', label: 'Square', preview: '▪  ▪  ▪' },
  ] as const;

  const orderedStyleOptions = [
    { value: 'decimal', label: 'Numbers', preview: '1.  2.  3.' },
    { value: 'lower-alpha', label: 'Lowercase Letters', preview: 'a.  b.  c.' },
    { value: 'upper-alpha', label: 'Uppercase Letters', preview: 'A.  B.  C.' },
    { value: 'lower-roman', label: 'Lowercase Roman', preview: 'i.  ii.  iii.' },
    { value: 'upper-roman', label: 'Uppercase Roman', preview: 'I.  II.  III.' },
  ] as const;

  const currentListStyle = activeBlock?.props?.listStyle;

  useEffect(() => {
    if (!listMenu) return;
    const onDown = (e: MouseEvent | TouchEvent) => {
      const target = e.target as Element | null;
      if (target?.closest('[data-list-trigger="true"]')) return;
      if (listMenuRef.current?.contains(target)) return;
      setListMenu(null);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setListMenu(null);
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('touchstart', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('touchstart', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [listMenu]);

  const styleGroups = [
    {
      label: 'Text',
      items: [
        { value: 'paragraph', label: 'Normal text', icon: Type, previewClass: 'text-xs font-medium' },
        { value: 'heading-1', label: 'Heading 1', icon: Heading1, previewClass: 'text-sm font-bold' },
        { value: 'heading-2', label: 'Heading 2', icon: Heading2, previewClass: 'text-[13px] font-semibold' },
        { value: 'heading-3', label: 'Heading 3', icon: Heading3, previewClass: 'text-xs font-semibold' },
      ],
    },
    {
      label: 'Lists',
      items: [
        { value: 'list-bullet', label: 'Bulleted list', icon: List, previewClass: 'text-xs font-medium' },
        { value: 'list-ordered', label: 'Numbered list', icon: ListOrdered, previewClass: 'text-xs font-medium' },
        { value: 'list-check', label: 'Checklist', icon: CheckSquare, previewClass: 'text-xs font-medium' },
      ],
    },
    {
      label: 'Blocks',
      items: [
        { value: 'blockquote', label: 'Quote', icon: Quote, previewClass: 'text-xs font-medium' },
        { value: 'callout', label: 'Callout', icon: MessageSquare, previewClass: 'text-xs font-medium' },
        { value: 'code', label: 'Code block', icon: Code, previewClass: 'text-xs font-medium' },
        { value: 'diagram', label: 'Mermaid diagram', icon: GitBranch, previewClass: 'text-xs font-medium' },
        { value: 'divider', label: 'Divider', icon: Minus, previewClass: 'text-xs font-medium' },
      ],
    },
  ];
  const currentStyleItem =
    styleGroups.flatMap((g) => g.items).find((item) => item.value === styleKey) ||
    styleGroups[0].items[0];
  const CurrentStyleIcon = currentStyleItem.icon;

  useEffect(() => {
    if (!styleMenuPos) return;
    const onDown = (e: MouseEvent | TouchEvent) => {
      const target = e.target as Node;
      if (
        styleMenuRef.current?.contains(target) ||
        styleTriggerRef.current?.contains(target)
      ) {
        return;
      }
      setStyleMenuPos(null);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setStyleMenuPos(null);
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('touchstart', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('touchstart', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [styleMenuPos]);

  useEffect(() => {
    if (!linkOpen) return;
    const onDown = (e: MouseEvent) => {
      if (linkPopoverRef.current && !linkPopoverRef.current.contains(e.target as Node)) {
        setLinkOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLinkOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [linkOpen]);

  const handleStyleSelect = (val: string) => {
    const apply = (type: ASTNodeType, props?: Partial<ASTNodeProps>) => {
      if (activeBlock) {
        onChangeBlockStyle(type, props);
      } else {
        onInsertBlock(type, props);
      }
    };
    if (val === 'heading-1') return apply('heading', { level: 1 });
    if (val === 'heading-2') return apply('heading', { level: 2 });
    if (val === 'heading-3') return apply('heading', { level: 3 });
    if (val === 'list-bullet') return apply('list', { listType: 'bullet' });
    if (val === 'list-ordered') return apply('list', { listType: 'ordered' });
    if (val === 'list-check') return apply('list', { listType: 'check', checked: false });
    return apply(val as ASTNodeType);
  };

  return (
    <div className="sticky top-0 z-20 border-b border-border/70 bg-card/90 px-3 py-1.5 backdrop-blur-xl">
      <div className="mx-auto flex max-w-6xl flex-nowrap items-center justify-between gap-2">
        <div className="flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto py-0.5">
          {/* Undo / Redo */}
          <div className="flex shrink-0 items-center gap-0.5 rounded-xl border border-border/50 bg-muted/35 p-0.5">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              disabled={readOnly || !canUndo}
              onMouseDown={(e) => e.preventDefault()}
              onClick={onUndo}
              title="Undo (Ctrl+Z)"
              aria-label="Undo"
              className="h-7 w-7 rounded-lg text-muted-foreground hover:bg-background hover:text-foreground"
            >
              <Undo2 className="h-3.5 w-3.5" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              disabled={readOnly || !canRedo}
              onMouseDown={(e) => e.preventDefault()}
              onClick={onRedo}
              title="Redo (Ctrl+Y)"
              aria-label="Redo"
              className="h-7 w-7 rounded-lg text-muted-foreground hover:bg-background hover:text-foreground"
            >
              <Redo2 className="h-3.5 w-3.5" />
            </Button>
          </div>

          {/* Text / Block Style Dropdown */}
          <div className="shrink-0">
            <button
              ref={styleTriggerRef}
              type="button"
              aria-label="Text style"
              aria-expanded={Boolean(styleMenuPos)}
              disabled={readOnly}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                if (styleMenuPos) {
                  setStyleMenuPos(null);
                  return;
                }
                const rect = styleTriggerRef.current?.getBoundingClientRect();
                if (!rect) return;
                setStyleMenuPos({
                  top: rect.bottom + 6,
                  left: Math.min(rect.left, window.innerWidth - 232),
                });
              }}
              className="flex h-8 items-center gap-1.5 rounded-xl border border-border/70 bg-background/90 px-2.5 text-xs font-medium text-foreground shadow-xs transition-colors hover:bg-muted/70 focus:outline-none focus:ring-1 focus:ring-ring disabled:opacity-50 cursor-pointer"
            >
              <CurrentStyleIcon className="h-3.5 w-3.5 text-primary shrink-0" />
              <span className="truncate max-w-[7.5rem]">{currentStyleItem.label}</span>
              <ChevronDown
                className={cn(
                  'h-3.5 w-3.5 text-muted-foreground transition-transform duration-150 shrink-0',
                  styleMenuPos && 'rotate-180'
                )}
              />
            </button>

            {styleMenuPos &&
              createPortal(
                <div
                  ref={styleMenuRef}
                  style={{ top: styleMenuPos.top, left: styleMenuPos.left }}
                  className="fixed z-50 w-56 max-h-[min(26rem,calc(100vh-5rem))] overflow-y-auto rounded-xl border border-border bg-white dark:bg-slate-900 p-1.5 text-foreground shadow-2xl animate-soft-fade"
                >
                  {styleGroups.map((group, gi) => (
                    <div
                      key={group.label}
                      className={cn(gi > 0 && 'mt-1.5 border-t border-border/60 pt-1.5')}
                    >
                      <div className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                        {group.label}
                      </div>
                      <div className="space-y-0.5">
                        {group.items.map((item) => {
                          const ItemIcon = item.icon;
                          const active = styleKey === item.value;
                          return (
                            <button
                              key={item.value}
                              type="button"
                              onMouseDown={(e) => e.preventDefault()}
                              onClick={() => {
                                handleStyleSelect(item.value);
                                setStyleMenuPos(null);
                              }}
                              className={cn(
                                'flex w-full items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-left transition-colors cursor-pointer',
                                active
                                  ? 'bg-primary/12 text-primary'
                                  : 'text-foreground hover:bg-muted/80'
                              )}
                            >
                              <span className="flex items-center gap-2.5 min-w-0">
                                <span
                                  className={cn(
                                    'flex h-6 w-6 shrink-0 items-center justify-center rounded-md border',
                                    active
                                      ? 'border-primary/30 bg-primary/15 text-primary'
                                      : 'border-border/60 bg-muted/40 text-muted-foreground'
                                  )}
                                >
                                  <ItemIcon className="h-3.5 w-3.5" />
                                </span>
                                <span className={cn('truncate', item.previewClass)}>
                                  {item.label}
                                </span>
                              </span>
                              {active && <Check className="h-3.5 w-3.5 shrink-0 text-primary" />}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>,
                document.body
              )}
          </div>

          {/* Inline Formatting */}
          <div className="flex shrink-0 items-center gap-0.5 rounded-xl border border-border/50 bg-muted/35 p-0.5">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              disabled={disableInlineFormat}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => onApplyFormat('bold')}
              title={isCodeBlock ? 'Formatting disabled in code blocks' : 'Bold (Ctrl+B)'}
              aria-label="Bold"
              aria-pressed={activeFormats.bold}
              className={cn(
                'h-7 w-7 rounded-lg transition-colors',
                activeFormats.bold
                  ? 'bg-primary/15 text-primary shadow-xs'
                  : 'text-muted-foreground hover:bg-background hover:text-foreground'
              )}
            >
              <Bold className="h-3.5 w-3.5" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              disabled={disableInlineFormat}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => onApplyFormat('italic')}
              title={isCodeBlock ? 'Formatting disabled in code blocks' : 'Italic (Ctrl+I)'}
              aria-label="Italic"
              aria-pressed={activeFormats.italic}
              className={cn(
                'h-7 w-7 rounded-lg transition-colors',
                activeFormats.italic
                  ? 'bg-primary/15 text-primary shadow-xs'
                  : 'text-muted-foreground hover:bg-background hover:text-foreground'
              )}
            >
              <Italic className="h-3.5 w-3.5" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              disabled={disableInlineFormat}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => onApplyFormat('strikeThrough')}
              title={isCodeBlock ? 'Formatting disabled in code blocks' : 'Strikethrough'}
              aria-label="Strikethrough"
              aria-pressed={activeFormats.strikeThrough}
              className={cn(
                'h-7 w-7 rounded-lg transition-colors',
                activeFormats.strikeThrough
                  ? 'bg-primary/15 text-primary shadow-xs'
                  : 'text-muted-foreground hover:bg-background hover:text-foreground'
              )}
            >
              <Strikethrough className="h-3.5 w-3.5" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              disabled={disableInlineFormat}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => onApplyFormat('code')}
              title={isCodeBlock ? 'Formatting disabled in code blocks' : 'Inline code'}
              aria-label="Inline code"
              aria-pressed={activeFormats.code}
              className={cn(
                'h-7 w-7 rounded-lg transition-colors',
                activeFormats.code
                  ? 'bg-primary/15 text-primary shadow-xs'
                  : 'text-muted-foreground hover:bg-background hover:text-foreground'
              )}
            >
              <Code className="h-3.5 w-3.5" />
            </Button>
            <div ref={linkPopoverRef} className="relative">
              <Button
                type="button"
                variant="ghost"
                size="icon"
                disabled={disableInlineFormat}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  const selected = onPrepareLink();
                  setLinkText(selected || 'link text');
                  setLinkUrl('https://');
                  setLinkOpen((v) => !v);
                }}
                title="Insert link"
                aria-label="Insert link"
                aria-pressed={activeFormats.link}
                className={cn(
                  'h-7 w-7 rounded-lg transition-colors',
                  linkOpen || activeFormats.link
                    ? 'bg-primary/15 text-primary shadow-xs'
                    : 'text-muted-foreground hover:bg-background hover:text-foreground'
                )}
              >
                <Link2 className="h-3.5 w-3.5" />
              </Button>

              {linkOpen && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    onCommitLink(linkUrl.trim() || 'https://example.com', linkText.trim() || 'link');
                    setLinkOpen(false);
                  }}
                  className="absolute left-0 top-9 z-50 w-72 rounded-2xl border border-border bg-white dark:bg-slate-900 p-3 shadow-2xl space-y-2.5 animate-in fade-in-0 zoom-in-95 duration-150"
                >
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                    Insert Link
                  </div>
                  <div className="space-y-1.5">
                    <input
                      type="text"
                      value={linkText}
                      onChange={(e) => setLinkText(e.target.value)}
                      placeholder="Display text"
                      className="h-8 w-full rounded-lg border border-border bg-background/70 px-2.5 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-ring"
                    />
                    <input
                      type="url"
                      autoFocus
                      value={linkUrl}
                      onChange={(e) => setLinkUrl(e.target.value)}
                      placeholder="https://example.com"
                      className="h-8 w-full rounded-lg border border-border bg-background/70 px-2.5 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-ring"
                    />
                  </div>
                  <div className="flex justify-end gap-1.5">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => setLinkOpen(false)}
                      className="h-7 px-2.5 text-xs"
                    >
                      Cancel
                    </Button>
                    <Button type="submit" size="sm" className="h-7 px-3 text-xs">
                      Apply
                    </Button>
                  </div>
                </form>
              )}
            </div>
          </div>

          {/* Alignment */}
          <div className="hidden md:flex shrink-0 items-center gap-0.5 rounded-xl border border-border/50 bg-muted/35 p-0.5">
            {(
              [
                { align: 'left', icon: <AlignLeft className="h-3.5 w-3.5" />, label: 'Align left' },
                { align: 'center', icon: <AlignCenter className="h-3.5 w-3.5" />, label: 'Align center' },
                { align: 'right', icon: <AlignRight className="h-3.5 w-3.5" />, label: 'Align right' },
              ] as const
            ).map((item) => (
              <Button
                key={item.align}
                type="button"
                variant="ghost"
                size="icon"
                disabled={readOnly || !activeBlock}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => onAlignBlock(item.align)}
                title={item.label}
                aria-label={item.label}
                className={cn(
                  'h-7 w-7 rounded-lg transition-colors',
                  currentAlign === item.align
                    ? 'bg-primary/15 text-primary shadow-xs'
                    : 'text-muted-foreground hover:bg-background hover:text-foreground'
                )}
              >
                {item.icon}
              </Button>
            ))}
          </div>

          {/* Quick Block Inserts */}
          <div className="hidden lg:flex shrink-0 items-center gap-0.5 rounded-xl border border-border/50 bg-muted/35 p-0.5">
            {/* Bulleted List Split Button (hover/click opens Bullet Styles) */}
            <div
              data-list-trigger="true"
              onMouseEnter={(e) => !readOnly && openListMenuFor('bullet', e.currentTarget)}
              onMouseLeave={scheduleListMenuClose}
              className={cn(
                'flex items-center rounded-lg transition-colors',
                styleKey === 'list-bullet'
                  ? 'bg-primary/15 text-primary shadow-xs'
                  : 'text-muted-foreground hover:bg-background hover:text-foreground'
              )}
            >
              <button
                type="button"
                disabled={readOnly}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() =>
                  activeBlock
                    ? styleKey === 'list-bullet'
                      ? onChangeBlockStyle('paragraph')
                      : onChangeBlockStyle('list', { listType: 'bullet', listStyle: 'disc' })
                    : onInsertBlock('list', { listType: 'bullet', listStyle: 'disc' })
                }
                title="Bulleted list (hover for styles)"
                aria-label="Bulleted list"
                className="flex h-7 w-7 items-center justify-center rounded-l-lg disabled:opacity-50 cursor-pointer"
              >
                <List className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                disabled={readOnly}
                onMouseDown={(e) => e.preventDefault()}
                onClick={(e) => {
                  const parent = e.currentTarget.parentElement;
                  if (!parent) return;
                  if (listMenu?.kind === 'bullet') {
                    setListMenu(null);
                  } else {
                    openListMenuFor('bullet', parent);
                  }
                }}
                aria-label="Bullet list styles"
                className="flex h-7 w-4 items-center justify-center rounded-r-lg border-l border-border/40 opacity-75 hover:opacity-100 disabled:opacity-50 cursor-pointer"
              >
                <ChevronDown className="h-2.5 w-2.5" />
              </button>
            </div>

            {/* Numbered List Split Button (hover/click opens 1, a, A, i, I styles) */}
            <div
              data-list-trigger="true"
              onMouseEnter={(e) => !readOnly && openListMenuFor('ordered', e.currentTarget)}
              onMouseLeave={scheduleListMenuClose}
              className={cn(
                'flex items-center rounded-lg transition-colors',
                styleKey === 'list-ordered'
                  ? 'bg-primary/15 text-primary shadow-xs'
                  : 'text-muted-foreground hover:bg-background hover:text-foreground'
              )}
            >
              <button
                type="button"
                disabled={readOnly}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() =>
                  activeBlock
                    ? styleKey === 'list-ordered'
                      ? onChangeBlockStyle('paragraph')
                      : onChangeBlockStyle('list', { listType: 'ordered', listStyle: 'decimal' })
                    : onInsertBlock('list', { listType: 'ordered', listStyle: 'decimal' })
                }
                title="Numbered list (hover for 1, a, i, Roman styles)"
                aria-label="Numbered list"
                className="flex h-7 w-7 items-center justify-center rounded-l-lg disabled:opacity-50 cursor-pointer"
              >
                <ListOrdered className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                disabled={readOnly}
                onMouseDown={(e) => e.preventDefault()}
                onClick={(e) => {
                  const parent = e.currentTarget.parentElement;
                  if (!parent) return;
                  if (listMenu?.kind === 'ordered') {
                    setListMenu(null);
                  } else {
                    openListMenuFor('ordered', parent);
                  }
                }}
                aria-label="Numbered list styles"
                className="flex h-7 w-4 items-center justify-center rounded-r-lg border-l border-border/40 opacity-75 hover:opacity-100 disabled:opacity-50 cursor-pointer"
              >
                <ChevronDown className="h-2.5 w-2.5" />
              </button>
            </div>

            {listMenu &&
              createPortal(
                <div
                  ref={listMenuRef}
                  onMouseEnter={cancelListMenuClose}
                  onMouseLeave={scheduleListMenuClose}
                  style={{ top: listMenu.top, left: listMenu.left }}
                  className="fixed z-50 w-52 rounded-xl border border-border bg-white dark:bg-slate-900 p-1.5 text-foreground shadow-2xl animate-soft-fade"
                >
                  <div className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                    {listMenu.kind === 'bullet' ? 'Bullet Style' : 'Numbering Style'}
                  </div>
                  <div className="space-y-0.5">
                    {(listMenu.kind === 'bullet' ? bulletStyleOptions : orderedStyleOptions).map(
                      (opt) => {
                        const isActiveList =
                          styleKey === (listMenu.kind === 'bullet' ? 'list-bullet' : 'list-ordered');
                        const defaultStyle = listMenu.kind === 'bullet' ? 'disc' : 'decimal';
                        const active =
                          isActiveList && (currentListStyle || defaultStyle) === opt.value;
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            onMouseDown={(e) => e.preventDefault()}
                            onClick={() => {
                              const targetProps: Partial<ASTNodeProps> = {
                                listType: listMenu.kind,
                                listStyle: opt.value,
                              };
                              if (activeBlock) {
                                onChangeBlockStyle('list', targetProps);
                              } else {
                                onInsertBlock('list', targetProps);
                              }
                              setListMenu(null);
                            }}
                            className={cn(
                              'flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs transition-colors cursor-pointer',
                              active
                                ? 'bg-primary/12 text-primary font-semibold'
                                : 'text-foreground hover:bg-muted/80'
                            )}
                          >
                            <span className="flex flex-col">
                              <span>{opt.label}</span>
                              <span className="text-[11px] font-mono text-muted-foreground">
                                {opt.preview}
                              </span>
                            </span>
                            {active && <Check className="h-3.5 w-3.5 shrink-0 text-primary" />}
                          </button>
                        );
                      }
                    )}
                  </div>
                </div>,
                document.body
              )}
            <Button
              type="button"
              variant="ghost"
              size="icon"
              disabled={readOnly}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() =>
                activeBlock
                  ? styleKey === 'list-check'
                    ? onChangeBlockStyle('paragraph')
                    : onChangeBlockStyle('list', { listType: 'check', checked: false })
                  : onInsertBlock('list', { listType: 'check', checked: false })
              }
              title="Checklist"
              aria-label="Checklist"
              className={cn(
                'h-7 w-7 rounded-lg transition-colors',
                styleKey === 'list-check'
                  ? 'bg-primary/15 text-primary shadow-xs'
                  : 'text-muted-foreground hover:bg-background hover:text-foreground'
              )}
            >
              <CheckSquare className="h-3.5 w-3.5" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              disabled={readOnly}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() =>
                activeBlock
                  ? styleKey === 'blockquote'
                    ? onChangeBlockStyle('paragraph')
                    : onChangeBlockStyle('blockquote')
                  : onInsertBlock('blockquote')
              }
              title="Quote"
              aria-label="Quote"
              className={cn(
                'h-7 w-7 rounded-lg transition-colors',
                styleKey === 'blockquote'
                  ? 'bg-primary/15 text-primary shadow-xs'
                  : 'text-muted-foreground hover:bg-background hover:text-foreground'
              )}
            >
              <Quote className="h-3.5 w-3.5" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              disabled={readOnly}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => onInsertBlock('divider')}
              title="Insert divider"
              aria-label="Insert divider"
              className="h-7 w-7 rounded-lg text-muted-foreground hover:bg-background hover:text-foreground"
            >
              <Minus className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>

        {/* Right: Word Count + Pages/Pageless Toggle */}
        <div className="flex shrink-0 items-center gap-1.5">
          <span className="hidden sm:inline-flex items-center rounded-xl border border-border/50 bg-muted/40 px-2.5 py-1 text-[11px] font-medium tabular-nums text-muted-foreground">
            {wordCount} {wordCount === 1 ? 'word' : 'words'}
          </span>
          <button
            type="button"
            onClick={onTogglePageMode}
            title={pageMode === 'pages' ? 'Switch to Pageless view' : 'Switch to Pages view'}
            className={cn(
              'inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer',
              pageMode === 'pages'
                ? 'border-primary/30 bg-primary/12 text-primary shadow-xs'
                : 'border-border/70 bg-background/80 text-muted-foreground hover:text-foreground'
            )}
          >
            {pageMode === 'pages' ? (
              <>
                <FileSpreadsheet className="h-3 w-3" />
                <span>Pages</span>
              </>
            ) : (
              <>
                <Maximize2 className="h-3 w-3" />
                <span>Pageless</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}

// DocsToolbar: single-row formatting bar with portaled style and list menus.
