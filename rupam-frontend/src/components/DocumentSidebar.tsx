import React, { useState } from 'react';
import { FilePlus2, FileText, Search, Trash2, Users } from 'lucide-react';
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
  onChangeIdentity: (identity: CollaboratorIdentity) => void;
}

const TEAM_PRESETS: CollaboratorIdentity[] = [
  { id: 'rupam', name: 'Rupam Bairagya', color: '#4f46e5' },
  { id: 'anish', name: 'Anish Das', color: '#0ea5e9' },
  { id: 'subhankari', name: 'Subhankari Mondal', color: '#10b981' },
  { id: 'mistu', name: 'Mistu Naskar', color: '#f59e0b' },
];

export function DocumentSidebar({
  documents,
  activeDocId,
  loading,
  identity,
  onSelectDoc,
  onCreateDoc,
  onDeleteDoc,
  onChangeIdentity,
}: DocumentSidebarProps) {
  const [search, setSearch] = useState('');
  const [newTitle, setNewTitle] = useState('');

  const filtered = documents.filter((d) =>
    d.title.toLowerCase().includes(search.toLowerCase())
  );

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const title = newTitle.trim() || `Untitled Doc ${documents.length + 1}`;
    onCreateDoc(title);
    setNewTitle('');
  };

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

      {/* Active Collaborator Identity Switcher */}
      <div className="border-t border-border bg-muted/30 p-3 space-y-2">
        <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
          <Users className="h-3.5 w-3.5" />
          Active Identity
        </div>
        <select
          aria-label="Select collaborator identity"
          value={identity.id}
          onChange={(e) => {
            const found = TEAM_PRESETS.find((p) => p.id === e.target.value);
            if (found) onChangeIdentity(found);
          }}
          className="w-full rounded-lg border border-input bg-card px-2.5 py-1.5 text-xs font-medium text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
        >
          {TEAM_PRESETS.map((member) => (
            <option key={member.id} value={member.id}>
              {member.name}
            </option>
          ))}
        </select>
        <p className="text-[10px] text-muted-foreground leading-snug">
          Open a second browser tab & pick another teammate to test live CRDT sync!
        </p>
      </div>
    </aside>
  );
}
