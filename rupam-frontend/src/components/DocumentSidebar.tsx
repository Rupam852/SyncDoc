import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  ChevronRight,
  Download,
  Eye,
  FileCode,
  FileDown,
  FilePlus2,
  FileText,
  KeyRound,
  LogOut,
  MoreVertical,
  Pencil,
  Pin,
  PinOff,
  Search,
  Share2,
  Shield,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { CollaboratorIdentity, DocAccessRole, DocumentSummary } from '@/types/ast';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { SyncDocLogo } from '@/components/SyncDocLogo';

interface DocumentSidebarProps {
  documents: DocumentSummary[];
  activeDocId: string | null;
  loading: boolean;
  identity: CollaboratorIdentity;
  onSelectDoc: (id: string) => void;
  onCreateDoc: (title: string) => void;
  onDeleteDoc: (id: string) => void;
  onRenameDoc: (id: string, title: string) => void;
  onTogglePin: (id: string) => void;
  onChangeIcon: (id: string, icon: string) => void;
  onDownloadDoc: (doc: DocumentSummary, format: 'doc' | 'pdf' | 'html') => void;
  onOpenShareModal: (doc: DocumentSummary) => void;
  onOpenJoinModal: () => void;
  onLogout: () => void;
}

type DocFilter = 'all' | 'mine' | 'shared';
const DOC_ICONS = ['📄', '📝', '🚀', '💡', '📊', '🔒', '⚡', '🎯'];

function formatRelativeTime(iso: string): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (diffSec < 60) return 'just now';
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

function getRoleBadge(role?: DocAccessRole) {
  switch (role) {
    case 'read':
      return {
        label: 'Read Only',
        icon: <Eye className="h-2.5 w-2.5" />,
        cls: 'bg-slate-500/15 text-slate-600 dark:text-slate-300',
      };
    case 'write':
      return {
        label: 'Read & Write',
        icon: <Pencil className="h-2.5 w-2.5" />,
        cls: 'bg-sky-500/15 text-sky-600 dark:text-sky-400',
      };
    case 'full':
      return {
        label: 'Full Access',
        icon: <Shield className="h-2.5 w-2.5" />,
        cls: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400',
      };
    default:
      return null;
  }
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
  onTogglePin,
  onChangeIcon,
  onDownloadDoc,
  onOpenShareModal,
  onOpenJoinModal,
  onLogout,
}: DocumentSidebarProps) {
  const [search, setSearch] = useState('');
  const [newTitle, setNewTitle] = useState('');
  const [filter, setFilter] = useState<DocFilter>('all');
  const [avatarFailed, setAvatarFailed] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState('');
  const [openMenu, setOpenMenu] = useState<{
    doc: DocumentSummary;
    left: number;
    top?: number;
    bottom?: number;
  } | null>(null);
  const openMenuId = openMenu?.doc._id ?? null;
  const [downloadSubPos, setDownloadSubPos] = useState<{
    doc: DocumentSummary;
    top: number;
    left: number;
  } | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const subMenuRef = useRef<HTMLDivElement | null>(null);
  const closeTimerRef = useRef<number | null>(null);

  const cancelMenuClose = () => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  };

  const scheduleMenuClose = () => {
    cancelMenuClose();
    closeTimerRef.current = window.setTimeout(() => {
      setOpenMenu(null);
      setDownloadSubPos(null);
      closeTimerRef.current = null;
    }, 180);
  };

  useEffect(() => {
    if (!openMenu) {
      cancelMenuClose();
      setDownloadSubPos(null);
      return;
    }
    const handlePointerDown = (e: MouseEvent | TouchEvent) => {
      const target = e.target as Element | null;
      if (target?.closest('[data-menu-trigger="true"]')) return;
      const inMenu = menuRef.current?.contains(target);
      const inSub = subMenuRef.current?.contains(target);
      if (!inMenu && !inSub) {
        cancelMenuClose();
        setOpenMenu(null);
        setDownloadSubPos(null);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        cancelMenuClose();
        setOpenMenu(null);
        setDownloadSubPos(null);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('touchstart', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      cancelMenuClose();
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('touchstart', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [openMenu]);

  const isSharedDoc = (d: DocumentSummary) =>
    Boolean(
      d.isSharingEnabled ||
        (d.sharedCount || 0) > 0 ||
        (d.myRole !== 'owner' && d.ownerId !== identity.id)
    );

  const myCount = documents.filter(
    (d) => d.myRole === 'owner' || d.ownerId === identity.id
  ).length;
  const sharedCount = documents.filter(isSharedDoc).length;

  const filtered = documents.filter((d) => {
    const matchesSearch = d.title.toLowerCase().includes(search.toLowerCase());
    if (!matchesSearch) return false;
    const isOwner = d.myRole === 'owner' || d.ownerId === identity.id;
    if (filter === 'mine') return isOwner;
    if (filter === 'shared') return isSharedDoc(d);
    return true;
  });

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
    <aside className="flex h-full w-80 shrink-0 flex-col border-r border-border glass-surface">
      {/* Brand Header */}
      <div className="flex items-center justify-between border-b border-border/70 px-4 py-4">
        <div className="group flex items-center gap-3 cursor-default">
          <SyncDocLogo animated className="h-10 w-10" />
          <div>
            <h1 className="text-base font-bold tracking-tight">SyncDoc</h1>
            <p className="text-xs text-muted-foreground">AST + Yjs CRDT Engine</p>
          </div>
        </div>
      </div>

      {/* Create, Join via Share Code & Search */}
      <div className="border-b border-border/70 p-3.5 space-y-2.5">
        <form
          onSubmit={handleCreate}
          className="rounded-xl border border-border/80 bg-background/40 p-2.5 space-y-2"
        >
          <div className="flex gap-2">
            <Input
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="New private document..."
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

          <Button
            type="button"
            variant="outline"
            onClick={onOpenJoinModal}
            className="w-full h-9 rounded-lg bg-card/60 text-xs font-semibold justify-center"
          >
            <KeyRound className="h-3.5 w-3.5 text-primary" />
            Access Shared File
          </Button>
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
      <div
        onScroll={() => {
          if (openMenu) {
            setOpenMenu(null);
            setDownloadSubPos(null);
          }
        }}
        className="flex-1 overflow-y-auto p-2.5 space-y-1.5"
      >
        {loading && documents.length === 0 ? (
          <div className="p-6 text-center text-xs text-muted-foreground">
            Loading documents...
          </div>
        ) : filtered.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border p-6 text-center space-y-1">
            <p className="text-xs font-medium text-foreground">No documents found</p>
            <p className="text-[11px] text-muted-foreground">
              Create a new document or enter a share code above.
            </p>
          </div>
        ) : (
          filtered.map((doc) => {
            const isActive = doc._id === activeDocId;
            const isOwner = doc.myRole === 'owner' || doc.ownerId === identity.id;
            const hasSharedUsers = (doc.sharedCount || 0) > 0;
            const roleBadge = !isOwner ? getRoleBadge(doc.myRole) : null;
            const canRename = isOwner || doc.myRole === 'full';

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
                <span
                  className={cn(
                    'absolute left-1.5 top-1/2 -translate-y-1/2 w-1 rounded-full bg-primary transition-all duration-200',
                    isActive ? 'h-6 opacity-100 scale-y-100' : 'h-3 opacity-0 scale-y-50'
                  )}
                />

                <div className="flex min-w-0 flex-1 items-center gap-2.5 pl-2">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-primary/20 bg-primary/10 text-primary text-sm">
                    {doc.icon && doc.icon !== '📄' ? (
                      <span aria-hidden="true">{doc.icon}</span>
                    ) : (
                      <FileText className="h-3.5 w-3.5" />
                    )}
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
                          className="h-7 px-2 text-xs"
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
                          <Check className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ) : (
                      <>
                        <div className="flex items-center gap-1.5 min-w-0">
                          {doc.isPinned && (
                            <Pin
                              aria-label="Pinned document"
                              className="h-3 w-3 shrink-0 text-amber-500 fill-amber-500/30"
                            />
                          )}
                          <span className="truncate text-xs font-semibold leading-tight">
                            {doc.title}
                          </span>
                          {(doc.isSharingEnabled || hasSharedUsers || !isOwner) && (
                            <Users
                              aria-label="Shared document"
                              className="h-3 w-3 shrink-0 text-primary"
                            />
                          )}
                        </div>
                        <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[10px] text-muted-foreground">
                          {roleBadge ? (
                            <span
                              className={cn(
                                'inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 font-medium',
                                doc.ownerId && !doc.isSharingEnabled
                                  ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                                  : roleBadge.cls
                              )}
                            >
                              {doc.ownerId && !doc.isSharingEnabled ? (
                                <>Private</>
                              ) : (
                                <>
                                  {roleBadge.icon}
                                  {roleBadge.label}
                                </>
                              )}
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1">
                              <FileText className="h-2.5 w-2.5" />
                              {doc.blockCount} blocks
                            </span>
                          )}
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
                  <div
                    className="relative shrink-0"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      data-menu-trigger="true"
                      aria-label={`Actions for ${doc.title}`}
                      aria-expanded={openMenuId === doc._id}
                      onClick={(e) => {
                        if (openMenuId === doc._id) {
                          setOpenMenu(null);
                          setDownloadSubPos(null);
                          return;
                        }
                        const rect = e.currentTarget.getBoundingClientRect();
                        const menuWidth = 192;
                        const left = Math.max(8, rect.right - menuWidth);
                        const spaceBelow = window.innerHeight - rect.bottom;
                        const openUpward = spaceBelow < 290 && rect.top > spaceBelow;
                        setDownloadSubPos(null);
                        setOpenMenu(
                          openUpward
                            ? { doc, left, bottom: window.innerHeight - rect.top + 6 }
                            : { doc, left, top: rect.bottom + 6 }
                        );
                      }}
                      className={cn(
                        'rounded-lg p-1.5 text-muted-foreground transition-colors hover:bg-card hover:text-foreground cursor-pointer',
                        openMenuId === doc._id
                          ? 'bg-card text-foreground opacity-100'
                          : 'opacity-70 sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100'
                      )}
                    >
                      <MoreVertical className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Floating 3-dot Action Menu (fixed position + auto-flip upward near bottom) */}
      {openMenu && (() => {
        const doc = openMenu.doc;
        const isOwner = doc.myRole === 'owner' || doc.ownerId === identity.id;
        const canRename = isOwner || doc.myRole === 'full';
        const openDownloadSub = (el: HTMLButtonElement) => {
          const rect = el.getBoundingClientRect();
          const subWidth = 160;
          const left =
            rect.right + 8 + subWidth <= window.innerWidth
              ? rect.right + 8
              : Math.max(8, rect.left - subWidth - 8);
          setDownloadSubPos({
            doc,
            top: Math.max(8, Math.min(rect.top, window.innerHeight - 140)),
            left,
          });
        };
        return (
          <div
            ref={menuRef}
            onMouseEnter={cancelMenuClose}
            onMouseLeave={scheduleMenuClose}
            style={{
              left: openMenu.left,
              ...(openMenu.top !== undefined ? { top: openMenu.top } : {}),
              ...(openMenu.bottom !== undefined ? { bottom: openMenu.bottom } : {}),
            }}
            className="fixed z-50 w-48 max-h-[calc(100vh-16px)] overflow-y-auto rounded-xl border border-border bg-white dark:bg-slate-900 text-foreground p-1.5 shadow-2xl space-y-0.5 animate-soft-fade"
          >
            <button
              type="button"
              onMouseEnter={() => setDownloadSubPos(null)}
              onClick={() => {
                setOpenMenu(null);
                onTogglePin(doc._id);
              }}
              className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs font-medium text-foreground hover:bg-muted/80 cursor-pointer"
            >
              {doc.isPinned ? (
                <>
                  <PinOff className="h-3.5 w-3.5 text-amber-500" />
                  Unpin File
                </>
              ) : (
                <>
                  <Pin className="h-3.5 w-3.5 text-amber-500" />
                  Pin to Top
                </>
              )}
            </button>

            {isOwner && (
              <button
                type="button"
                onMouseEnter={() => setDownloadSubPos(null)}
                onClick={() => {
                  setOpenMenu(null);
                  onOpenShareModal(doc);
                }}
                className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs font-medium text-foreground hover:bg-muted/80 cursor-pointer"
              >
                <Share2 className="h-3.5 w-3.5 text-primary" />
                Share &amp; Access
              </button>
            )}

            {canRename && (
              <button
                type="button"
                onMouseEnter={() => setDownloadSubPos(null)}
                onClick={() => {
                  setOpenMenu(null);
                  setEditingId(doc._id);
                  setEditingTitle(doc.title);
                }}
                className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs font-medium text-foreground hover:bg-muted/80 cursor-pointer"
              >
                <Pencil className="h-3.5 w-3.5" />
                Rename
              </button>
            )}

            <button
              type="button"
              onMouseEnter={(e) => openDownloadSub(e.currentTarget)}
              onClick={(e) => {
                if (downloadSubPos?.doc._id === doc._id) {
                  setDownloadSubPos(null);
                } else {
                  openDownloadSub(e.currentTarget);
                }
              }}
              className={cn(
                'flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-xs font-medium text-foreground hover:bg-muted/80 cursor-pointer',
                downloadSubPos?.doc._id === doc._id && 'bg-muted/80'
              )}
            >
              <span className="flex items-center gap-2">
                <Download className="h-3.5 w-3.5 text-emerald-500" />
                Download
              </span>
              <ChevronRight className="h-3.5 w-3.5 text-muted-foreground" />
            </button>

            {canRename && (
              <div
                onMouseEnter={() => setDownloadSubPos(null)}
                className="border-t border-border/60 pt-1 mt-1 px-1.5 pb-1"
              >
                <div className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Icon
                </div>
                <div className="grid grid-cols-4 gap-1">
                  {DOC_ICONS.map((ic) => (
                    <button
                      key={ic}
                      type="button"
                      onClick={() => {
                        setOpenMenu(null);
                        onChangeIcon(doc._id, ic);
                      }}
                      className={cn(
                        'rounded-md py-1 text-center text-xs hover:bg-muted cursor-pointer',
                        doc.icon === ic && 'bg-primary/15 ring-1 ring-primary/40'
                      )}
                    >
                      {ic}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {isOwner && (
              <div
                onMouseEnter={() => setDownloadSubPos(null)}
                className="border-t border-border/60 pt-1 mt-1"
              >
                <button
                  type="button"
                  onClick={() => {
                    setOpenMenu(null);
                    onDeleteDoc(doc._id);
                  }}
                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs font-medium text-destructive hover:bg-destructive/15 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Delete File
                </button>
              </div>
            )}
          </div>
        );
      })()}

      {/* Floating Download Format Submenu (fixed position so sidebar scroll never clips it) */}
      {downloadSubPos && (
        <div
          ref={subMenuRef}
          onMouseEnter={cancelMenuClose}
          onMouseLeave={scheduleMenuClose}
          style={{ top: downloadSubPos.top, left: downloadSubPos.left }}
          className="fixed z-50 w-40 rounded-xl border border-border bg-white dark:bg-slate-900 text-foreground p-1.5 shadow-2xl space-y-0.5 animate-soft-fade"
        >
          <button
            type="button"
            onClick={() => {
              onDownloadDoc(downloadSubPos.doc, 'doc');
              setDownloadSubPos(null);
              setOpenMenu(null);
            }}
            className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs font-medium text-foreground hover:bg-muted/80 cursor-pointer"
          >
            <FileText className="h-3.5 w-3.5 text-sky-500" />
            Docs (.doc)
          </button>
          <button
            type="button"
            onClick={() => {
              onDownloadDoc(downloadSubPos.doc, 'pdf');
              setDownloadSubPos(null);
              setOpenMenu(null);
            }}
            className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs font-medium text-foreground hover:bg-muted/80 cursor-pointer"
          >
            <FileDown className="h-3.5 w-3.5 text-rose-500" />
            PDF (.pdf)
          </button>
          <button
            type="button"
            onClick={() => {
              onDownloadDoc(downloadSubPos.doc, 'html');
              setDownloadSubPos(null);
              setOpenMenu(null);
            }}
            className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs font-medium text-foreground hover:bg-muted/80 cursor-pointer"
          >
            <FileCode className="h-3.5 w-3.5 text-emerald-500" />
            HTML (.html)
          </button>
        </div>
      )}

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
