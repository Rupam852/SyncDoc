import { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Presentation, X } from 'lucide-react';
import { ASTNode } from '@/types/ast';
import { markdownToRichHtml } from '@/lib/richFormat';
import { MermaidDiagram } from '@/components/MermaidDiagram';
import { Button } from '@/components/ui/button';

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

  const slides: Slide[] = useMemo(() => {
    const result: Slide[] = [];
    let current: Slide = { heading: title || 'Untitled Document', nodes: [] };

    for (const block of blocks) {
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
      className="fixed inset-0 z-50 flex flex-col bg-background/95 backdrop-blur-2xl text-foreground animate-soft-fade"
    >
      {/* Top Presentation Bar */}
      <header className="flex h-14 items-center justify-between border-b border-border/70 px-6">
        <div className="flex items-center gap-2.5 text-sm font-semibold">
          <span className="text-lg">{icon || '📄'}</span>
          <span className="truncate max-w-xs sm:max-w-md">{title || 'Untitled Document'}</span>
          <span className="rounded-full bg-primary/15 px-2.5 py-0.5 text-[11px] font-semibold text-primary">
            <Presentation className="inline h-3 w-3 mr-1" />
            Slide {slideIndex + 1} / {slides.length}
          </span>
        </div>
        <Button variant="ghost" size="sm" onClick={onClose} className="rounded-xl">
          <X className="h-4 w-4" />
          Exit (Esc)
        </Button>
      </header>

      {/* Slide Content */}
      <main className="flex flex-1 items-center justify-center overflow-y-auto px-6 py-10">
        <div className="w-full max-w-4xl rounded-3xl border border-border/80 bg-card/90 p-8 sm:p-14 shadow-2xl space-y-6">
          <h1 className="text-3xl sm:text-4xl font-bold tracking-tight border-b border-border/70 pb-4">
            {activeSlide.heading}
          </h1>

          {activeSlide.nodes.length === 0 ? (
            <p className="text-base text-muted-foreground">
              Add content blocks under this heading to populate this slide.
            </p>
          ) : (
            <div className="space-y-4">
              {activeSlide.nodes.map((node) => {
                if (node.type === 'divider') {
                  return <hr key={node.id} className="border-border" />;
                }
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
                  return (
                    <pre
                      key={node.id}
                      className="overflow-x-auto rounded-2xl bg-slate-950 p-4 font-mono text-sm text-slate-100"
                    >
                      <code>{node.content}</code>
                    </pre>
                  );
                }
                if (node.type === 'blockquote') {
                  return (
                    <blockquote
                      key={node.id}
                      className="border-l-4 border-primary pl-4 py-1 text-lg italic text-muted-foreground"
                      dangerouslySetInnerHTML={{ __html: markdownToRichHtml(node.content) }}
                    />
                  );
                }
                if (node.type === 'callout') {
                  return (
                    <div
                      key={node.id}
                      className="rounded-2xl border border-primary/25 bg-accent/60 p-4 text-base"
                      dangerouslySetInnerHTML={{ __html: markdownToRichHtml(node.content) }}
                    />
                  );
                }
                if (node.type === 'list') {
                  return (
                    <div key={node.id} className="flex items-start gap-3 text-lg">
                      <span className="mt-2.5 h-2 w-2 shrink-0 rounded-full bg-primary" />
                      <div
                        className="leading-relaxed"
                        dangerouslySetInnerHTML={{ __html: markdownToRichHtml(node.content) }}
                      />
                    </div>
                  );
                }
                return (
                  <p
                    key={node.id}
                    className="text-lg leading-relaxed text-foreground/90"
                    dangerouslySetInnerHTML={{ __html: markdownToRichHtml(node.content) }}
                  />
                );
              })}
            </div>
          )}
        </div>
      </main>

      {/* Bottom Slide Controls */}
      <footer className="flex items-center justify-center gap-4 border-t border-border/70 py-4">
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
