import { useEffect, useMemo, useRef, useState } from 'react';
import { CheckSquare, ChevronLeft, ChevronRight, Presentation, Square, X } from 'lucide-react';
import { ASTNode } from '@/types/ast';
import { markdownToRichHtml } from '@/lib/richFormat';
import { formatOrderedMarker } from '@/lib/listFormat';
import { MermaidDiagram } from '@/components/MermaidDiagram';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

interface PresentationModalProps {
  open: boolean;
  title: string;
  icon: string;
  blocks: ASTNode[];
  onClose: () => void;
}

interface Slide {
  heading: string;
  nodes: ASTNode[];
}

export function PresentationModal({
  open,
  title,
  icon,
  blocks,
  onClose,
}: PresentationModalProps) {
  const [slideIndex, setSlideIndex] = useState(0);
  const slideBodyRef = useRef<HTMLDivElement | null>(null);

  const slides: Slide[] = useMemo(() => {
    const result: Slide[] = [];
    let current: Slide = { heading: title || 'Untitled Document', nodes: [] };

    for (const block of blocks) {
      if (block.type === 'divider') {
        if (current.nodes.length > 0 || result.length > 0) {
          result.push(current);
          current = { heading: title || 'Untitled Document', nodes: [] };
        }
        continue;
      }

      if (block.type === 'heading' && Number(block.props?.level || 2) <= 2) {
        if (current.nodes.length > 0 || result.length > 0) {
          result.push(current);
        }
        current = { heading: block.content || title || 'Section', nodes: [] };
      } else {
        current.nodes.push(block);
      }
    }

    if (current.nodes.length > 0 || result.length === 0) {
      result.push(current);
    }
    return result;
  }, [blocks, title]);

  useEffect(() => {
    if (!open) return;
    setSlideIndex(0);
  }, [open]);

  useEffect(() => {
    if (slideBodyRef.current) {
      slideBodyRef.current.scrollTop = 0;
    }
  }, [slideIndex]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === 'ArrowRight' || e.key === ' ') {
        e.preventDefault();
        setSlideIndex((i) => Math.min(slides.length - 1, i + 1));
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        setSlideIndex((i) => Math.max(0, i - 1));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, slides.length, onClose]);

  if (!open) return null;
  const activeSlide = slides[Math.min(slideIndex, slides.length - 1)];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Presentation Mode"
      className="fixed inset-0 z-50 flex flex-col bg-background/98 backdrop-blur-2xl text-foreground animate-soft-fade"
    >
      {/* Top Presentation Bar */}
      <header className="flex h-14 shrink-0 items-center justify-between border-b border-border/70 px-4 sm:px-6">
        <div className="flex items-center gap-2.5 text-sm font-semibold min-w-0">
          <span className="text-lg shrink-0">{icon || '📄'}</span>
          <span className="truncate max-w-[10rem] sm:max-w-md">{title || 'Untitled Document'}</span>
          <span className="shrink-0 rounded-full bg-primary/15 px-2.5 py-0.5 text-[11px] font-semibold text-primary">
            <Presentation className="inline h-3 w-3 mr-1" />
            Slide {slideIndex + 1} / {slides.length}
          </span>
        </div>
        <Button variant="ghost" size="sm" onClick={onClose} className="rounded-xl shrink-0">
          <X className="h-4 w-4" />
          Exit (Esc)
        </Button>
      </header>

      {/* Stable Slide Stage (fixed card frame prevents layout/scrollbar jumping between slides) */}
      <main className="flex flex-1 min-h-0 items-center justify-center px-4 py-4 sm:px-8 sm:py-6">
        <div className="flex w-full max-w-4xl h-[min(640px,calc(100vh-10.5rem))] flex-col rounded-3xl border border-border/80 bg-white dark:bg-slate-900 text-foreground p-6 sm:p-10 shadow-2xl break-words">
          <h1 className="shrink-0 text-2xl sm:text-4xl font-bold tracking-tight border-b border-border/70 pb-4">
            {activeSlide.heading}
          </h1>

          <div
            key={slideIndex}
            ref={slideBodyRef}
            className="mt-5 flex-1 min-h-0 overflow-y-auto pr-1 animate-soft-fade"
          >
            {activeSlide.nodes.length === 0 ? (
              <p className="text-base text-muted-foreground">
                Add content blocks under this heading (or use a Divider to split slides).
              </p>
            ) : (
              <div className="space-y-4 pb-2">
              {(() => {
                let orderedCounter = 0;
                return activeSlide.nodes.map((node) => {
                  const isOrdered = node.type === 'list' && node.props?.listType === 'ordered';
                  orderedCounter = isOrdered ? orderedCounter + 1 : 0;
                  const align = node.props?.align;
                  const alignClass =
                    align === 'center'
                      ? 'text-center'
                      : align === 'right'
                      ? 'text-right'
                      : 'text-left';

                  if (node.type === 'diagram') {
                    return (
                      <div
                        key={node.id}
                        className="rounded-2xl border border-slate-800 bg-slate-950 p-4"
                      >
                        <MermaidDiagram code={node.content} />
                      </div>
                    );
                  }
                  if (node.type === 'code') {
                    const lang = String(node.props?.language || 'code');
                    return (
                      <div
                        key={node.id}
                        className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-950"
                      >
                        <div className="flex items-center justify-between border-b border-slate-800/80 px-4 py-2 text-xs text-slate-400">
                          <span className="font-mono">&lt;/&gt; Code Block</span>
                          <span className="rounded-md bg-slate-800/90 px-2 py-0.5 font-mono text-[11px] text-slate-200">
                            {lang}
                          </span>
                        </div>
                        <pre className="overflow-x-auto p-4 font-mono text-sm text-slate-100">
                          <code>{node.content}</code>
                        </pre>
                      </div>
                    );
                  }
                  if (node.type === 'heading') {
                    return (
                      <h3
                        key={node.id}
                        className={cn('text-xl sm:text-2xl font-semibold tracking-tight pt-2', alignClass)}
                        dangerouslySetInnerHTML={{ __html: markdownToRichHtml(node.content) }}
                      />
                    );
                  }
                  if (node.type === 'blockquote') {
                    return (
                      <blockquote
                        key={node.id}
                        className={cn(
                          'border-l-4 border-primary bg-muted/40 rounded-r-xl pl-4 pr-4 py-2.5 text-base sm:text-lg italic text-muted-foreground',
                          alignClass
                        )}
                        dangerouslySetInnerHTML={{ __html: markdownToRichHtml(node.content) }}
                      />
                    );
                  }
                  if (node.type === 'callout') {
                    return (
                      <div
                        key={node.id}
                        className={cn(
                          'rounded-2xl border border-primary/25 bg-accent/60 p-4 text-base',
                          alignClass
                        )}
                        dangerouslySetInnerHTML={{ __html: markdownToRichHtml(node.content) }}
                      />
                    );
                  }
                  if (node.type === 'list') {
                    const listType = String(node.props?.listType || 'bullet');
                    const checked = Boolean(node.props?.checked);
                    return (
                      <div key={node.id} className="flex items-start gap-3 text-base sm:text-lg">
                        {listType === 'check' ? (
                          checked ? (
                            <CheckSquare className="mt-1 h-5 w-5 shrink-0 text-primary" />
                          ) : (
                            <Square className="mt-1 h-5 w-5 shrink-0 text-muted-foreground" />
                          )
                        ) : listType === 'ordered' ? (
                          <span className="mt-0.5 font-semibold tabular-nums text-primary shrink-0">
                            {formatOrderedMarker(orderedCounter, node.props?.listStyle as string | undefined)}
                          </span>
                        ) : node.props?.listStyle === 'circle' ? (
                          <span className="mt-2.5 h-2 w-2 shrink-0 rounded-full border-[1.5px] border-primary bg-transparent" />
                        ) : node.props?.listStyle === 'square' ? (
                          <span className="mt-2.5 h-2 w-2 shrink-0 rounded-[1px] bg-primary" />
                        ) : (
                          <span className="mt-2.5 h-2 w-2 shrink-0 rounded-full bg-primary" />
                        )}
                        <div
                          className={cn(
                            'leading-relaxed flex-1',
                            alignClass,
                            listType === 'check' && checked && 'line-through opacity-60'
                          )}
                          dangerouslySetInnerHTML={{ __html: markdownToRichHtml(node.content) }}
                        />
                      </div>
                    );
                  }
                  if (node.type === 'paragraph' && !node.content.trim()) {
                    return null;
                  }
                  return (
                    <p
                      key={node.id}
                      className={cn('text-base sm:text-lg leading-relaxed text-foreground/90', alignClass)}
                      dangerouslySetInnerHTML={{ __html: markdownToRichHtml(node.content) }}
                    />
                  );
                });
              })()}
              </div>
            )}
          </div>
        </div>
      </main>

      {/* Bottom Slide Controls */}
      <footer className="flex shrink-0 items-center justify-center gap-4 border-t border-border/70 py-3.5">
        <Button
          variant="outline"
          size="sm"
          disabled={slideIndex === 0}
          onClick={() => setSlideIndex((i) => Math.max(0, i - 1))}
          className="rounded-xl"
        >
          <ChevronLeft className="h-4 w-4" />
          Previous
        </Button>
        <div className="flex items-center gap-1.5">
          {slides.map((_, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => setSlideIndex(idx)}
              aria-label={`Go to slide ${idx + 1}`}
              className={`h-2 rounded-full transition-all cursor-pointer ${
                idx === slideIndex ? 'w-6 bg-primary' : 'w-2 bg-muted-foreground/40'
              }`}
            />
          ))}
        </div>
        <Button
          variant="outline"
          size="sm"
          disabled={slideIndex >= slides.length - 1}
          onClick={() => setSlideIndex((i) => Math.min(slides.length - 1, i + 1))}
          className="rounded-xl"
        >
          Next
          <ChevronRight className="h-4 w-4" />
        </Button>
      </footer>
    </div>
  );
}
