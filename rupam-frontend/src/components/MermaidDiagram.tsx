import { useEffect, useId, useState } from 'react';
import mermaid from 'mermaid';

let mermaidInitialized = false;

function ensureMermaidInit() {
  if (mermaidInitialized) return;
  mermaid.initialize({
    startOnLoad: false,
    securityLevel: 'strict',
    theme: 'dark',
    fontFamily: 'Inter, system-ui, sans-serif',
  });
  mermaidInitialized = true;
}

export const DEFAULT_MERMAID_CODE = `flowchart LR
  A[User Edits] --> B[Yjs CRDT]
  B --> C[AST Sync]
  C --> D[MongoDB Atlas]`;

export function MermaidDiagram({
  code,
  className = '',
}: {
  code: string;
  className?: string;
}) {
  const reactId = useId().replace(/:/g, '_');
  const [svg, setSvg] = useState<string>('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const source = (code || '').trim() || DEFAULT_MERMAID_CODE;
    let cancelled = false;
    ensureMermaidInit();

    mermaid
      .render(`sd_mermaid_${reactId}_${Date.now()}`, source)
      .then((res) => {
        if (!cancelled) {
          setSvg(res.svg);
          setError(null);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Invalid Mermaid syntax');
        }
      });

    return () => {
      cancelled = true;
    };
  }, [code, reactId]);

  if (error) {
    return (
      <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-300 font-mono">
        Diagram syntax preview: {error}
      </div>
    );
  }

  return (
    <div
      className={`flex items-center justify-center overflow-x-auto py-2 [&_svg]:max-w-full [&_svg]:h-auto ${className}`}
      dangerouslySetInnerHTML={{ __html: svg }}
    />
  );
}
