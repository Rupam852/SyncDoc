import React, { useState } from 'react';
import { FilePlus2, FileText, LogOut, Search, Trash2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { CollaboratorIdentity, DocumentSummary } from '@/types/ast';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

interface DocumentSidebarProps {
  documents: DocumentSummary[];
  activeDocId: string | null;
  loading: boolean;
  identity: CollaboratorIdentity;
  onSelectDoc: (id: string) => void;
  onCreateDoc: (title: string) => void;
  onDeleteDoc: (id: string) => void;
  onLogout: () => void;
}

export function DocumentSidebar({
  documents,
  activeDocId,
  loading,
  identity,
  onSelectDoc,
  onCreateDoc,
  onDeleteDoc,
  onLogout,
}: DocumentSidebarProps) {
  const [search, setSearch] = useState('');
  const [newTitle, setNewTitle] = useState('');
  const [avatarFailed, setAvatarFailed] = useState(false);

  const filtered = documents.filter((d) =>
    d.title.toLowerCase().includes(search.toLowerCase())
  );

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const title = newTitle.trim() || `Untitled Doc ${documents.length + 1}`;
    onCreateDoc(title);
    setNewTitle('');
  };

  const initials = identity.name
    .split(' ')
    .map((n) => n[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <aside className="flex h-full w-72 shrink-0 flex-col border-r border-border bg-card">
      {/* Brand Header */}
      <div className="flex items-center justify-between border-b border-border px-4 py-3.5">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground font-bold text-sm shadow-xs">
            SD
          </div>
          <div>
            <h1 className="text-sm font-semibold tracking-tight">SyncDoc</h1>
            <p className="text-[11px] text-muted-foreground">AST + Yjs CRDT Engine</p>
          </div>
        </div>
      </div>

      {/* Create New Document */}
      <form onSubmit={handleCreate} className="border-b border-border p-3 space-y-2">
        <div className="flex gap-1.5">
          <Input
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            placeholder="New document title..."
            className="h-8 text-xs"
          />
          <Button type="submit" size="icon" title="Create document" className="h-8 w-8 shrink-0">
            <FilePlus2 className="h-4 w-4" />
          </Button>
        </div>

        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search documents..."
            className="h-7.5 pl-8 text-xs bg-muted/50 border-transparent"
          />
        </div>
      </form>

      {/* Document List */}
      <div className="flex-1 overflow-y-auto p-2 space-y-1">
        <div className="px-2 py-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
          Documents ({filtered.length})
        </div>

        {loading && documents.length === 0 ? (
          <div className="p-4 text-center text-xs text-muted-foreground">Loading documents...</div>
        ) : filtered.length === 0 ? (
          <div className="p-4 text-center text-xs text-muted-foreground">No matching documents</div>
        ) : (
          filtered.map((doc) => {
            const isActive = doc._id === activeDocId;
            return (
              <div
                key={doc._id}
                className={cn(
                  'group flex items-center justify-between rounded-lg px-2.5 py-2 text-sm transition-colors cursor-pointer',
                  isActive
                    ? 'bg-accent text-accent-foreground font-medium'
                    : 'hover:bg-muted text-foreground'
                )}
                onClick={() => onSelectDoc(doc._id)}
              >
                <div className="flex min-w-0 items-center gap-2">
                  <span className="text-base shrink-0">{doc.icon || '📄'}</span>
                  <div className="min-w-0">
                    <div className="truncate text-xs font-medium">{doc.title}</div>
                    <div className="text-[10px] text-muted-foreground flex items-center gap-1.5">
                      <FileText className="h-2.5 w-2.5" />
                      {doc.blockCount} blocks · v{doc.version}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  title="Delete document"
                  onClick={(e) => {
                    e.stopPropagation();
                    onDeleteDoc(doc._id);
                  }}
                  className="opacity-0 group-hover:opacity-100 rounded p-1 text-muted-foreground hover:bg-destructive/10 hover:text-destructive transition-opacity cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            );
          })
        )}
      </div>

      {/* Logged-in Collaborator Profile & Sign Out */}
      <div className="border-t border-border bg-muted/30 p-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            {identity.avatarUrl && !avatarFailed ? (
              <img
                src={identity.avatarUrl}
                alt={identity.name}
                referrerPolicy="no-referrer"
                onError={() => setAvatarFailed(true)}
                className="h-8 w-8 shrink-0 rounded-full object-cover ring-2 ring-primary/30 shadow-xs"
              />
            ) : (
              <div
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white shadow-xs"
                style={{ backgroundColor: identity.color }}
              >
                {initials}
              </div>
            )}
            <div className="min-w-0">
              <div className="truncate text-xs font-semibold text-foreground">{identity.name}</div>
              <div className="truncate text-[10px] text-muted-foreground">
                {identity.email || 'Active Collaborator'}
              </div>
            </div>
          </div>
          <Button
            variant="ghost"
            size="icon"
            onClick={onLogout}
            title="Sign out"
            aria-label="Sign out"
            className="h-8 w-8 shrink-0 text-muted-foreground hover:text-destructive"
          >
            <LogOut className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </aside>
  );
}
