import { useEffect, useRef, useState } from 'react';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Bold,
  CheckSquare,
  Code,
  FileSpreadsheet,
  Italic,
  Link2,
  List,
  ListOrdered,
  Maximize2,
  Minus,
  Quote,
  Redo2,
  Strikethrough,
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
    <div className="sticky top-0 z-20 border-b border-border/70 bg-card/85 px-3 py-1.5 backdrop-blur-xl">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1">
          {/* Undo / Redo */}
          <div className="flex items-center gap-0.5 pr-1.5 border-r border-border/60">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              disabled={readOnly || !canUndo}
              onMouseDown={(e) => e.preventDefault()}
              onClick={onUndo}
              title="Undo (Ctrl+Z)"
              aria-label="Undo"
              className="h-7 w-7 rounded-md"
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
              className="h-7 w-7 rounded-md"
            >
              <Redo2 className="h-3.5 w-3.5" />
            </Button>
          </div>

          {/* Text / Block Style Dropdown */}
          <div className="pr-1.5 border-r border-border/60">
            <select
              aria-label="Text style"
              disabled={readOnly}
              value={styleKey}
              onChange={(e) => handleStyleSelect(e.target.value)}
              className="h-7 rounded-md border border-border/70 bg-background/70 px-2 text-xs font-medium text-foreground focus:outline-none focus:ring-1 focus:ring-ring disabled:opacity-50"
            >
              <option value="paragraph">Normal text</option>
              <option value="heading-1">Heading 1</option>
              <option value="heading-2">Heading 2</option>
              <option value="heading-3">Heading 3</option>
              <option value="list-bullet">Bulleted list</option>
              <option value="list-ordered">Numbered list</option>
              <option value="list-check">Checklist</option>
              <option value="blockquote">Quote</option>
              <option value="callout">Callout</option>
              <option value="code">Code block</option>
              <option value="diagram">Mermaid diagram</option>
              <option value="divider">Divider</option>
            </select>
          </div>

          {/* Inline Formatting */}
          <div className="flex items-center gap-0.5 pr-1.5 border-r border-border/60">
            <Button
              type="button"
              variant={activeFormats.bold ? 'secondary' : 'ghost'}
              size="icon"
              disabled={disableInlineFormat}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => onApplyFormat('bold')}
              title={isCodeBlock ? 'Formatting disabled in code blocks' : 'Bold (Ctrl+B)'}
              aria-label="Bold"
              aria-pressed={activeFormats.bold}
              className="h-7 w-7 rounded-md"
            >
              <Bold className="h-3.5 w-3.5" />
            </Button>
            <Button
              type="button"
              variant={activeFormats.italic ? 'secondary' : 'ghost'}
              size="icon"
              disabled={disableInlineFormat}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => onApplyFormat('italic')}
              title={isCodeBlock ? 'Formatting disabled in code blocks' : 'Italic (Ctrl+I)'}
              aria-label="Italic"
              aria-pressed={activeFormats.italic}
              className="h-7 w-7 rounded-md"
            >
              <Italic className="h-3.5 w-3.5" />
            </Button>
            <Button
              type="button"
              variant={activeFormats.strikeThrough ? 'secondary' : 'ghost'}
              size="icon"
              disabled={disableInlineFormat}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => onApplyFormat('strikeThrough')}
              title={isCodeBlock ? 'Formatting disabled in code blocks' : 'Strikethrough'}
              aria-label="Strikethrough"
              aria-pressed={activeFormats.strikeThrough}
              className="h-7 w-7 rounded-md"
            >
              <Strikethrough className="h-3.5 w-3.5" />
            </Button>
            <Button
              type="button"
              variant={activeFormats.code ? 'secondary' : 'ghost'}
              size="icon"
              disabled={disableInlineFormat}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => onApplyFormat('code')}
              title={isCodeBlock ? 'Formatting disabled in code blocks' : 'Inline code'}
              aria-label="Inline code"
              aria-pressed={activeFormats.code}
              className="h-7 w-7 rounded-md"
            >
              <Code className="h-3.5 w-3.5" />
            </Button>
            <div ref={linkPopoverRef} className="relative">
              <Button
                type="button"
                variant={linkOpen || activeFormats.link ? 'secondary' : 'ghost'}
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
                className="h-7 w-7 rounded-md"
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
                  className="absolute left-0 top-9 z-50 w-72 rounded-2xl border border-border/80 bg-card/95 p-3 shadow-2xl backdrop-blur-xl space-y-2.5 animate-in fade-in-0 zoom-in-95 duration-150"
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
          <div className="hidden md:flex items-center gap-0.5 pr-1.5 border-r border-border/60">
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
                variant={currentAlign === item.align ? 'secondary' : 'ghost'}
                size="icon"
                disabled={readOnly || !activeBlock}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => onAlignBlock(item.align)}
                title={item.label}
                aria-label={item.label}
                className="h-7 w-7 rounded-md"
              >
                {item.icon}
              </Button>
            ))}
          </div>

          {/* Quick Block Inserts */}
          <div className="hidden lg:flex items-center gap-0.5">
            <Button
              type="button"
              variant={styleKey === 'list-bullet' ? 'secondary' : 'ghost'}
              size="icon"
              disabled={readOnly}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() =>
                activeBlock
                  ? styleKey === 'list-bullet'
                    ? onChangeBlockStyle('paragraph')
                    : onChangeBlockStyle('list', { listType: 'bullet' })
                  : onInsertBlock('list', { listType: 'bullet' })
              }
              title="Bulleted list"
              aria-label="Bulleted list"
              className="h-7 w-7 rounded-md"
            >
              <List className="h-3.5 w-3.5" />
            </Button>
            <Button
              type="button"
              variant={styleKey === 'list-ordered' ? 'secondary' : 'ghost'}
              size="icon"
              disabled={readOnly}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() =>
                activeBlock
                  ? styleKey === 'list-ordered'
                    ? onChangeBlockStyle('paragraph')
                    : onChangeBlockStyle('list', { listType: 'ordered' })
                  : onInsertBlock('list', { listType: 'ordered' })
              }
              title="Numbered list"
              aria-label="Numbered list"
              className="h-7 w-7 rounded-md"
            >
              <ListOrdered className="h-3.5 w-3.5" />
            </Button>
            <Button
              type="button"
              variant={styleKey === 'list-check' ? 'secondary' : 'ghost'}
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
              className="h-7 w-7 rounded-md"
            >
              <CheckSquare className="h-3.5 w-3.5" />
            </Button>
            <Button
              type="button"
              variant={styleKey === 'blockquote' ? 'secondary' : 'ghost'}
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
              className="h-7 w-7 rounded-md"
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
              className="h-7 w-7 rounded-md"
            >
              <Minus className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>

        {/* Right: Word Count + Pages/Pageless Toggle */}
        <div className="flex items-center gap-2">
          <span className="hidden sm:inline-block rounded-md bg-muted/70 px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
            {wordCount} {wordCount === 1 ? 'word' : 'words'}
          </span>
          <button
            type="button"
            onClick={onTogglePageMode}
            title={pageMode === 'pages' ? 'Switch to Pageless view' : 'Switch to Pages view'}
            className={cn(
              'inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-medium transition-colors cursor-pointer',
              pageMode === 'pages'
                ? 'border-primary/30 bg-primary/10 text-primary'
                : 'border-border/70 bg-background/60 text-muted-foreground hover:text-foreground'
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
