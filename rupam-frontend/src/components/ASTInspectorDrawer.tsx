import { useState } from 'react';
import {
  Check,
  Code2,
  Copy,
  Download,
  FileDown,
  GitBranch,
  Lock,
  Radio,
  ShieldCheck,
  Unlock,
  X,
} from 'lucide-react';
import { ASTNode, BlockLock, UserPresence } from '@/types/ast';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

interface ASTInspectorDrawerProps {
  open: boolean;
  docId: string | null;
  loading?: boolean;
  blocks: ASTNode[];
  presence: UserPresence[];
  locks: BlockLock[];
  onClose: () => void;
}

const API_BASE = import.meta.env.VITE_API_URL || '';

function countTotalNodes(nodes: ASTNode[]): number {
  return nodes.reduce((acc, n) => acc + 1 + countTotalNodes(n.children || []), 0);
}

function getMaxDepth(nodes: ASTNode[], depth = 1): number {
  if (!nodes || nodes.length === 0) return depth - 1;
  let max = depth;
  for (const n of nodes) {
    if (n.children && n.children.length > 0) {
      max = Math.max(max, getMaxDepth(n.children, depth + 1));
    }
  }
  return max;
}

export function ASTInspectorDrawer({
  open,
  docId,
  loading = false,
  blocks,
  presence,
  locks,
  onClose,
}: ASTInspectorDrawerProps) {
  const [copied, setCopied] = useState(false);
  const [viewTab, setViewTab] = useState<'json' | 'tree'>('json');

  if (!open) return null;

  const totalNodes = countTotalNodes(blocks);
  const maxDepth = getMaxDepth(blocks);
  const jsonString = JSON.stringify(blocks, null, 2);

  const handleCopyJson = async () => {
    try {
      await navigator.clipboard.writeText(jsonString);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard denial
    }
  };

  return (
    <aside className="flex h-full w-84 lg:w-96 shrink-0 flex-col border-l border-border glass-surface">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-border/70 px-4 py-3.5">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-primary/20 bg-primary/10 text-primary">
            <Code2 className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-sm font-bold tracking-tight">AST & Sync Inspector</h2>
            <p className="text-[11px] text-muted-foreground">Live CRDT Diagnostics</p>
          </div>
        </div>
        <Button
          variant="ghost"
          size="icon"
          onClick={onClose}
          aria-label="Close inspector"
          className="h-8 w-8 rounded-lg"
        >
          <X className="h-4 w-4" />
        </Button>
      </div>

      <div className="flex-1 overflow-y-auto p-3.5 space-y-3.5">
        {/* Export & Security Card */}
        <section className="rounded-2xl border border-border/80 bg-background/40 p-3.5 space-y-3">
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
              size="md"
              className="h-9 text-xs bg-card/70"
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
              size="md"
              className="h-9 text-xs"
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

        {/* Active Presence Card */}
        <section className="rounded-2xl border border-border/80 bg-background/40 p-3.5 space-y-2.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              <Radio className="h-3.5 w-3.5 text-emerald-500" />
              Live Collaborators
            </div>
            <Badge variant="secondary" className="text-[10px]">
              {presence.length} online
            </Badge>
          </div>

          <div
            className={cn(
              'space-y-1.5 transition-opacity duration-300 ease-out',
              presence.length > 3 && 'max-h-[146px] overflow-y-auto pr-0.5',
              loading ? 'opacity-25' : 'opacity-100'
            )}
          >
            {presence.length === 0 ? (
              <p className="text-xs text-muted-foreground">Connecting to room...</p>
            ) : (
              presence.map((u) => (
                <div
                  key={u.socketId}
                  className="flex items-center justify-between rounded-xl border border-border/60 bg-card/70 px-2.5 py-2 text-xs"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    {u.avatarUrl ? (
                      <img
                        src={u.avatarUrl}
                        alt={u.userName}
                        referrerPolicy="no-referrer"
                        className="h-6 w-6 rounded-full object-cover shrink-0"
                      />
                    ) : (
                      <span
                        className="flex h-6 w-6 items-center justify-center rounded-full text-[10px] font-bold text-white shrink-0"
                        style={{ backgroundColor: u.color }}
                      >
                        {u.userName
                          .split(' ')
                          .map((n) => n[0])
                          .join('')
                          .slice(0, 2)
                          .toUpperCase()}
                      </span>
                    )}
                    <span className="truncate font-medium">{u.userName}</span>
                  </div>
                  <span className="rounded-md bg-muted/80 px-2 py-0.5 font-mono text-[10px] text-muted-foreground shrink-0">
                    {u.activeBlockId
                      ? `#${u.activeBlockId.slice(0, 5)} [${u.cursorOffset}:${u.selectionEnd}]`
                      : 'idle'}
                  </span>
                </div>
              ))
            )}
          </div>
        </section>

        {/* Active Block Locks Card */}
        <section className="rounded-2xl border border-border/80 bg-background/40 p-3.5 space-y-2.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              <Lock className="h-3.5 w-3.5 text-amber-500" />
              Block Locks
            </div>
            <Badge variant={locks.length > 0 ? 'warning' : 'outline'} className="text-[10px]">
              {locks.length} active
            </Badge>
          </div>

          {locks.length === 0 ? (
            <div className="flex items-center gap-2 rounded-xl border border-dashed border-border/80 px-3 py-2 text-xs text-muted-foreground">
              <Unlock className="h-3.5 w-3.5 text-emerald-500 shrink-0" />
              All AST blocks are unlocked.
            </div>
          ) : (
            <div
            className={cn(
              'space-y-1.5 transition-opacity duration-300 ease-out',
              presence.length > 3 && 'max-h-[146px] overflow-y-auto pr-0.5',
              loading ? 'opacity-25' : 'opacity-100'
            )}
          >
              {locks.map((l) => (
                <div
                  key={l.blockId}
                  className="flex items-center justify-between rounded-xl border border-amber-500/30 bg-amber-500/10 px-2.5 py-2 text-xs"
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

        {/* Structural AST Viewer Card */}
        <section className="rounded-2xl border border-border/80 bg-background/40 p-3.5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Structural AST
              </span>
              <div className="text-[11px] text-muted-foreground font-mono">
                {totalNodes} nodes · depth {maxDepth}
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              <div className="grid grid-cols-2 rounded-lg bg-muted/80 p-0.5 text-[11px]">
                <button
                  type="button"
                  onClick={() => setViewTab('json')}
                  className={cn(
                    'rounded-md px-2 py-1 font-medium transition-colors cursor-pointer',
                    viewTab === 'json' ? 'bg-card text-foreground shadow-xs' : 'text-muted-foreground'
                  )}
                >
                  JSON
                </button>
                <button
                  type="button"
                  onClick={() => setViewTab('tree')}
                  className={cn(
                    'rounded-md px-2 py-1 font-medium transition-colors cursor-pointer',
                    viewTab === 'tree' ? 'bg-card text-foreground shadow-xs' : 'text-muted-foreground'
                  )}
                >
                  Tree
                </button>
              </div>

              <Button
                variant="ghost"
                size="icon"
                onClick={handleCopyJson}
                title="Copy AST JSON"
                aria-label="Copy AST JSON"
                className="h-7 w-7 rounded-lg"
              >
                {copied ? (
                  <Check className="h-3.5 w-3.5 text-emerald-500" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
              </Button>
            </div>
          </div>

          <div
            className={cn(
              'transition-opacity duration-300 ease-out',
              loading ? 'opacity-25' : 'opacity-100'
            )}
          >
            {viewTab === 'json' ? (
              <pre className="max-h-80 overflow-auto rounded-xl border border-slate-800/80 bg-slate-950/95 p-3 font-mono text-[11px] leading-relaxed text-slate-200">
                {jsonString}
              </pre>
            ) : (
              <div className="max-h-80 overflow-y-auto space-y-1.5 pr-1">
                {blocks.length === 0 ? (
                  <p className="text-xs text-muted-foreground">Empty AST</p>
                ) : (
                  blocks.map((node, i) => <ASTTreeNode key={node.id} node={node} index={i} depth={0} />)
                )}
              </div>
            )}
          </div>
        </section>
      </div>
    </aside>
  );
}

function ASTTreeNode({ node, index, depth }: { node: ASTNode; index: number; depth: number }) {
  return (
    <div className={cn('space-y-1', depth > 0 && 'ml-3 border-l border-primary/30 pl-2.5')}>
      <div className="flex items-center justify-between rounded-lg border border-border/60 bg-card/70 px-2.5 py-1.5 text-xs">
        <div className="flex items-center gap-1.5 min-w-0">
          <GitBranch className="h-3 w-3 text-primary shrink-0" />
          <span className="rounded bg-primary/10 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-primary">
            {node.type}
          </span>
          <span className="truncate text-[11px] text-muted-foreground">
            {node.content ? node.content.slice(0, 24) : '(empty)'}
          </span>
        </div>
        <span className="font-mono text-[10px] text-muted-foreground shrink-0">#{index}</span>
      </div>
      {node.children?.map((child, idx) => (
        <ASTTreeNode key={child.id} node={child} index={idx} depth={depth + 1} />
      ))}
    </div>
  );
}
