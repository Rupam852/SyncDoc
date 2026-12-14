import React, { useState } from 'react';
import {
  Check,
  FilePlus2,
  FileText,
  Globe,
  Lock,
  LogOut,
  Pencil,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { CollaboratorIdentity, DocumentSummary } from '@/types/ast';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { SyncDocLogo } from '@/components/SyncDocLogo';

interface DocumentSidebarProps {
  documents: DocumentSummary[];
  activeDocId: string | null;
  loading: boolean;
  identity: CollaboratorIdentity;
  onSelectDoc: (id: string) => void;
  onCreateDoc: (title: string, visibility: 'private' | 'shared') => void;
  onDeleteDoc: (id: string) => void;
  onRenameDoc: (id: string, title: string) => void;
  onToggleVisibility: (id: string, nextVisibility: 'private' | 'shared') => void;
  onLogout: () => void;
}

type DocFilter = 'all' | 'mine' | 'shared';

function formatRelativeTime(iso: string): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (diffSec < 60) return 'just now';
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

export function DocumentSidebar({
  documents,
  activeDocId,
  loading,
  identity,
  onSelectDoc,
  onCreateDoc,
  onDeleteDoc,
  onRenameDoc,
  onToggleVisibility,
  onLogout,
}: DocumentSidebarProps) {
  const [search, setSearch] = useState('');
  const [newTitle, setNewTitle] = useState('');
  const [newVisibility, setNewVisibility] = useState<'private' | 'shared'>('shared');
  const [filter, setFilter] = useState<DocFilter>('all');
  const [avatarFailed, setAvatarFailed] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState('');

  const myCount = documents.filter(
    (d) => d.ownerId === identity.id || d.createdBy === identity.name
  ).length;
  const sharedCount = documents.filter((d) => d.visibility !== 'private').length;

  const filtered = documents.filter((d) => {
    const matchesSearch = d.title.toLowerCase().includes(search.toLowerCase());
    if (!matchesSearch) return false;
    if (filter === 'mine') return d.ownerId === identity.id || d.createdBy === identity.name;
    if (filter === 'shared') return d.visibility !== 'private';
    return true;
  });

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const title = newTitle.trim() || `Untitled Doc ${documents.length + 1}`;
    onCreateDoc(title, newVisibility);
    setNewTitle('');
  };

  const initials = identity.name
    .split(' ')
    .map((n) => n[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <aside className="flex h-full w-80 shrink-0 flex-col border-r border-border glass-surface">
      {/* Brand Header */}
      <div className="flex items-center justify-between border-b border-border/70 px-4 py-4">
        <div className="flex items-center gap-3">
          <SyncDocLogo className="h-10 w-10 rounded-xl" />
          <div>
            <h1 className="text-base font-bold tracking-tight">SyncDoc</h1>
            <p className="text-xs text-muted-foreground">AST + Yjs CRDT Engine</p>
          </div>
        </div>
      </div>

      {/* Create & Search Controls */}
      <div className="border-b border-border/70 p-3.5 space-y-3">
        <form
          onSubmit={handleCreate}
          className="rounded-xl border border-border/80 bg-background/40 p-2.5 space-y-2.5"
        >
          <div className="flex gap-2">
            <Input
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="New document title..."
              className="h-9 text-sm bg-card/70 border-border/60"
            />
            <Button
              type="submit"
              size="icon"
              title="Create document"
              aria-label="Create document"
              className="h-9 w-9 shrink-0 rounded-lg"
            >
              <FilePlus2 className="h-4 w-4" />
            </Button>
          </div>

          <div className="grid grid-cols-2 rounded-lg bg-muted/70 p-1 text-xs">
            <button
              type="button"
              onClick={() => setNewVisibility('shared')}
              className={cn(
                'flex items-center justify-center gap-1.5 rounded-md py-1.5 font-medium transition-all cursor-pointer',
                newVisibility === 'shared'
                  ? 'bg-card text-foreground shadow-xs'
                  : 'text-muted-foreground hover:text-foreground'
              )}
            >
              <Globe className="h-3.5 w-3.5 text-emerald-500" />
              Shared
            </button>
            <button
              type="button"
              onClick={() => setNewVisibility('private')}
              className={cn(
                'flex items-center justify-center gap-1.5 rounded-md py-1.5 font-medium transition-all cursor-pointer',
                newVisibility === 'private'
                  ? 'bg-card text-foreground shadow-xs'
                  : 'text-muted-foreground hover:text-foreground'
              )}
            >
              <Lock className="h-3.5 w-3.5 text-amber-500" />
              Private
            </button>
          </div>
        </form>

        {/* Search */}
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search documents..."
            className="h-9 pl-9 pr-8 text-sm bg-background/40 border-border/60"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              aria-label="Clear search"
              className="absolute right-2.5 top-2.5 rounded p-0.5 text-muted-foreground hover:text-foreground cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {/* Filter Tabs with Counts */}
      <div className="grid grid-cols-3 border-b border-border/70 px-3.5 py-2.5 gap-1.5 text-xs">
        {(
          [
            { key: 'all', label: `All (${documents.length})` },
            { key: 'mine', label: `My (${myCount})` },
            { key: 'shared', label: `Shared (${sharedCount})` },
          ] as const
        ).map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setFilter(tab.key)}
            className={cn(
              'rounded-lg py-1.5 font-medium transition-all cursor-pointer',
              filter === tab.key
                ? 'bg-primary text-primary-foreground shadow-xs'
                : 'text-muted-foreground hover:bg-muted/70 hover:text-foreground'
            )}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Document List */}
      <div className="flex-1 overflow-y-auto p-2.5 space-y-1.5">
        {loading && documents.length === 0 ? (
          <div className="p-6 text-center text-xs text-muted-foreground">
            Loading documents...
          </div>
        ) : filtered.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border p-6 text-center space-y-1">
            <p className="text-xs font-medium text-foreground">No documents found</p>
            <p className="text-[11px] text-muted-foreground">
              Create a new document above to get started.
            </p>
          </div>
        ) : (
          filtered.map((doc) => {
            const isActive = doc._id === activeDocId;
            const isPrivate = doc.visibility === 'private';
            const isOwner = doc.ownerId === identity.id;

            return (
              <div
                key={doc._id}
                role="button"
                tabIndex={0}
                onClick={() => onSelectDoc(doc._id)}
                onKeyDown={(e) => {
                  if (e.target !== e.currentTarget) return;
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelectDoc(doc._id);
                  }
                }}
                className={cn(
                  'group relative flex items-center justify-between rounded-xl px-2.5 py-2.5 text-sm transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                  isActive
                    ? 'bg-accent/90 text-accent-foreground shadow-xs border border-primary/20'
                    : 'hover:bg-muted/60 text-foreground border border-transparent'
                )}
              >
                {/* Material 3 Active Left Pill */}
                {isActive && (
                  <span className="absolute left-1 top-1/2 -translate-y-1/2 h-6 w-1 rounded-full bg-primary" />
                )}

                <div className={cn('flex min-w-0 items-center gap-2.5', isActive && 'pl-1.5')}>
                  <div
                    className={cn(
                      'flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border text-xs',
                      isPrivate
                        ? 'border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-400'
                        : 'border-primary/20 bg-primary/10 text-primary'
                    )}
                  >
                    {isPrivate ? <Lock className="h-3.5 w-3.5" /> : <FileText className="h-3.5 w-3.5" />}
                  </div>

                  <div className="min-w-0 flex-1">
                    {editingId === doc._id ? (
                      <div
                        className="flex items-center gap-1"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <Input
                          autoFocus
                          value={editingTitle}
                          onChange={(e) => setEditingTitle(e.target.value)}
                          onKeyDown={(e) => {
                            e.stopPropagation();
                            if (e.key === 'Enter') {
                              onRenameDoc(doc._id, editingTitle);
                              setEditingId(null);
                            } else if (e.key === 'Escape') {
                              setEditingId(null);
                            }
                          }}
                          className="h-6 px-1.5 text-xs"
                        />
                        <button
                          type="button"
                          title="Save name"
                          onClick={() => {
                            onRenameDoc(doc._id, editingTitle);
                            setEditingId(null);
                          }}
                          className="rounded p-1 text-emerald-600 hover:bg-emerald-500/10 cursor-pointer"
                        >
                          <Check className="h-3 w-3" />
                        </button>
                      </div>
                    ) : (
                      <>
                        <div className="truncate text-xs font-semibold leading-tight">
                          {doc.title}
                        </div>
                        <div className="mt-0.5 flex items-center gap-1.5 text-[10px] text-muted-foreground truncate">
                          <span>{doc.blockCount} blocks</span>
                          <span>·</span>
                          <span>{isOwner ? 'You' : doc.createdBy}</span>
                          <span>·</span>
                          <span>{formatRelativeTime(doc.updatedAt)}</span>
                        </div>
                      </>
                    )}
                  </div>
                </div>

                {editingId !== doc._id && (
                  <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity">
                    <button
                      type="button"
                      title="Rename document"
                      onClick={(e) => {
                        e.stopPropagation();
                        setEditingId(doc._id);
                        setEditingTitle(doc.title);
                      }}
                      className="rounded-md p-1 text-muted-foreground hover:bg-card hover:text-foreground cursor-pointer"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    {isOwner && (
                      <button
                        type="button"
                        title={isPrivate ? 'Make Shared' : 'Make Private'}
                        onClick={(e) => {
                          e.stopPropagation();
                          onToggleVisibility(doc._id, isPrivate ? 'shared' : 'private');
                        }}
                        className="rounded-md p-1 text-muted-foreground hover:bg-card hover:text-foreground cursor-pointer"
                      >
                        {isPrivate ? (
                          <Globe className="h-3.5 w-3.5" />
                        ) : (
                          <Lock className="h-3.5 w-3.5" />
                        )}
                      </button>
                    )}
                    <button
                      type="button"
                      title="Delete document"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeleteDoc(doc._id);
                      }}
                      className="rounded-md p-1 text-muted-foreground hover:bg-destructive/15 hover:text-destructive cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Logged-in Collaborator Profile & Sign Out */}
      <div className="border-t border-border/70 p-3">
        <div className="flex items-center justify-between gap-2 rounded-xl border border-border/70 bg-background/40 px-2.5 py-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="relative shrink-0">
              {identity.avatarUrl && !avatarFailed ? (
                <img
                  src={identity.avatarUrl}
                  alt={identity.name}
                  referrerPolicy="no-referrer"
                  onError={() => setAvatarFailed(true)}
                  className="h-8 w-8 rounded-full object-cover ring-2 ring-primary/30 shadow-xs"
                />
              ) : (
                <div
                  className="flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold text-white shadow-xs"
                  style={{ backgroundColor: identity.color }}
                >
                  {initials}
                </div>
              )}
              <span className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-card bg-emerald-500" />
            </div>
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
            className="h-8 w-8 shrink-0 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
          >
            <LogOut className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </aside>
  );
}
