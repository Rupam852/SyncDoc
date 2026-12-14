import { Code2, Download, FileDown, Lock, Radio, ShieldCheck, X } from 'lucide-react';
import { ASTNode, BlockLock, UserPresence } from '@/types/ast';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';

interface ASTInspectorDrawerProps {
  open: boolean;
  docId: string | null;
  blocks: ASTNode[];
  presence: UserPresence[];
  locks: BlockLock[];
  onClose: () => void;
}

const API_BASE = import.meta.env.VITE_API_URL || '';

function countTotalNodes(nodes: ASTNode[]): number {
  return nodes.reduce((acc, n) => acc + 1 + countTotalNodes(n.children || []), 0);
}

export function ASTInspectorDrawer({
  open,
  docId,
  blocks,
  presence,
  locks,
  onClose,
}: ASTInspectorDrawerProps) {
  if (!open) return null;

  const totalNodes = countTotalNodes(blocks);

  return (
    <aside className="flex h-full w-80 lg:w-96 shrink-0 flex-col border-l border-border glass-surface">
      <div className="flex items-center justify-between border-b border-border px-4 py-3">
        <div className="flex items-center gap-2">
          <Code2 className="h-4 w-4 text-primary" />
          <h2 className="text-sm font-semibold">AST & Sync Inspector</h2>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-foreground cursor-pointer"
          aria-label="Close inspector"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-5">
        {/* Export & Security */}
        <section className="space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Safe Export Pipeline
            </span>
            <Badge variant="success" className="text-[10px]">
              <ShieldCheck className="h-3 w-3" />
              DOMPurify
            </Badge>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={!docId}
              onClick={() => {
                if (docId) window.open(`${API_BASE}/api/documents/${docId}/export/html`, '_blank');
              }}
            >
              <Download className="h-3.5 w-3.5" />
              Safe HTML
            </Button>
            <Button
              variant="default"
              size="sm"
              disabled={!docId}
              onClick={() => {
                if (docId) window.open(`${API_BASE}/api/documents/${docId}/export/pdf`, '_blank');
              }}
            >
              <FileDown className="h-3.5 w-3.5" />
              Export PDF
            </Button>
          </div>
        </section>

        {/* Active Presence */}
        <section className="space-y-2">
          <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            <Radio className="h-3.5 w-3.5 text-emerald-500" />
            Live Collaborators ({presence.length})
          </div>
          <div className="space-y-1.5">
            {presence.map((u) => (
              <div
                key={u.socketId}
                className="flex items-center justify-between rounded-lg border border-border bg-muted/40 px-2.5 py-1.5 text-xs"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="h-2.5 w-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: u.color }}
                  />
                  <span className="truncate font-medium">{u.userName}</span>
                </div>
                <span className="font-mono text-[10px] text-muted-foreground shrink-0">
                  {u.activeBlockId
                    ? `#${u.activeBlockId.slice(0, 5)} [${u.cursorOffset}:${u.selectionEnd}]`
                    : 'idle'}
                </span>
              </div>
            ))}
          </div>
        </section>

        {/* Active Block Locks */}
        <section className="space-y-2">
          <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            <Lock className="h-3.5 w-3.5 text-amber-500" />
            Block Locks ({locks.length})
          </div>
          {locks.length === 0 ? (
            <p className="text-xs text-muted-foreground">No blocks currently locked.</p>
          ) : (
            <div className="space-y-1.5">
              {locks.map((l) => (
                <div
                  key={l.blockId}
                  className="flex items-center justify-between rounded-lg border border-amber-500/30 bg-amber-500/5 px-2.5 py-1.5 text-xs"
                >
                  <span className="font-medium">{l.userName}</span>
                  <span className="font-mono text-[10px] text-muted-foreground">
                    #{l.blockId.slice(0, 8)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Live AST Tree JSON */}
        <section className="space-y-2">
          <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            <span>Structural AST JSON</span>
            <span className="font-mono text-[11px]">{totalNodes} nodes</span>
          </div>
          <pre className="max-h-96 overflow-auto rounded-xl border border-border bg-slate-950 p-3 font-mono text-[11px] leading-relaxed text-slate-200">
            {JSON.stringify(blocks, null, 2)}
          </pre>
        </section>
      </div>
    </aside>
  );
}
