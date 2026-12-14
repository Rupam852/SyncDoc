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

interface DocsToolbarProps {
  activeBlock: ASTNode | null;
  readOnly: boolean;
  canUndo: boolean;
  canRedo: boolean;
  pageMode: 'pages' | 'pageless';
  wordCount: number;
  onUndo: () => void;
  onRedo: () => void;
  onChangeBlockStyle: (type: ASTNodeType, props?: Partial<ASTNodeProps>) => void;
  onApplyFormat: (format: InlineFormatType) => void;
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
  readOnly,
  canUndo,
  canRedo,
  pageMode,
  wordCount,
  onUndo,
  onRedo,
  onChangeBlockStyle,
  onApplyFormat,
  onAlignBlock,
  onInsertBlock,
  onTogglePageMode,
}: DocsToolbarProps) {
  const styleKey = getStyleKey(activeBlock);
  const currentAlign = (activeBlock?.props?.align as 'left' | 'center' | 'right' | undefined) || 'left';

  const handleStyleSelect = (val: string) => {
    if (val === 'heading-1') return onChangeBlockStyle('heading', { level: 1 });
    if (val === 'heading-2') return onChangeBlockStyle('heading', { level: 2 });
    if (val === 'heading-3') return onChangeBlockStyle('heading', { level: 3 });
    if (val === 'list-bullet') return onChangeBlockStyle('list', { listType: 'bullet' });
    if (val === 'list-ordered') return onChangeBlockStyle('list', { listType: 'ordered' });
    if (val === 'list-check') return onChangeBlockStyle('list', { listType: 'check', checked: false });
    return onChangeBlockStyle(val as ASTNodeType);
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
              disabled={readOnly || !activeBlock}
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
              <option value="divider">Divider</option>
            </select>
          </div>

          {/* Inline Formatting */}
          <div className="flex items-center gap-0.5 pr-1.5 border-r border-border/60">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              disabled={readOnly || !activeBlock}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => onApplyFormat('bold')}
              title="Bold (Ctrl+B)"
              aria-label="Bold"
              className="h-7 w-7 rounded-md"
            >
              <Bold className="h-3.5 w-3.5" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              disabled={readOnly || !activeBlock}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => onApplyFormat('italic')}
              title="Italic (Ctrl+I)"
              aria-label="Italic"
              className="h-7 w-7 rounded-md"
            >
              <Italic className="h-3.5 w-3.5" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              disabled={readOnly || !activeBlock}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => onApplyFormat('strikeThrough')}
              title="Strikethrough"
              aria-label="Strikethrough"
              className="h-7 w-7 rounded-md"
            >
              <Strikethrough className="h-3.5 w-3.5" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              disabled={readOnly || !activeBlock}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => onApplyFormat('code')}
              title="Inline code"
              aria-label="Inline code"
              className="h-7 w-7 rounded-md"
            >
              <Code className="h-3.5 w-3.5" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              disabled={readOnly || !activeBlock}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => onApplyFormat('link')}
              title="Insert link"
              aria-label="Insert link"
              className="h-7 w-7 rounded-md"
            >
              <Link2 className="h-3.5 w-3.5" />
            </Button>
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
