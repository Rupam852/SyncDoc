import { useEffect, useRef, useState } from 'react';
import {
  Ban,
  Check,
  Copy,
  Eye,
  Lock,
  Pencil,
  RefreshCw,
  Share2,
  Shield,
  Trash2,
  Unlock,
  Users,
  X,
} from 'lucide-react';
import { BlockedUser, DocumentSummary, ShareRole, SharedUser } from '@/types/ast';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

interface ShareModalProps {
  open: boolean;
  doc: DocumentSummary | null;
  authHeaders: Record<string, string>;
  onClose: () => void;
  onUpdated: () => void;
}

const API_BASE = import.meta.env.VITE_API_URL || '';

const ROLE_OPTIONS: Array<{
  value: ShareRole;
  label: string;
  desc: string;
  icon: React.ReactNode;
}> = [
  {
    value: 'read',
    label: 'Read Only',
    desc: 'View & export only',
    icon: <Eye className="h-3.5 w-3.5" />,
  },
  {
    value: 'write',
    label: 'Read & Write',
    desc: 'Edit blocks via CRDT',
    icon: <Pencil className="h-3.5 w-3.5" />,
  },
  {
    value: 'full',
    label: 'Full Access',
    desc: 'Edit, rename & export',
    icon: <Shield className="h-3.5 w-3.5" />,
  },
];

export function ShareModal({
  open,
  doc,
  authHeaders,
  onClose,
  onUpdated,
}: ShareModalProps) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const [isSharingEnabled, setIsSharingEnabled] = useState(false);
  const [shareCode, setShareCode] = useState('');
  const [defaultRole, setDefaultRole] = useState<ShareRole>('write');
  const [sharedWith, setSharedWith] = useState<SharedUser[]>([]);
  const [blockedUsers, setBlockedUsers] = useState<BlockedUser[]>([]);
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);
  const [regenerating, setRegenerating] = useState(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  // Sync state & ensure share code exists when modal opens
  useEffect(() => {
    if (!open || !doc) return;
    setIsSharingEnabled(Boolean(doc.isSharingEnabled));
    setDefaultRole(doc.defaultShareRole || 'write');
    setSharedWith(doc.sharedWith || []);
    setBlockedUsers(doc.blockedUsers || []);

    if (doc.shareCode) {
      setShareCode(doc.shareCode);
      return;
    }

    setLoading(true);
    fetch(`${API_BASE}/api/documents/${doc._id}/share`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...authHeaders },
      body: JSON.stringify({ defaultShareRole: doc.defaultShareRole || 'write' }),
    })
      .then((r) => r.json())
      .then(
        (data: {
          isSharingEnabled?: boolean;
          shareCode?: string;
          defaultShareRole?: ShareRole;
          sharedWith?: SharedUser[];
          blockedUsers?: BlockedUser[];
        }) => {
          if (typeof data.isSharingEnabled === 'boolean') {
            setIsSharingEnabled(data.isSharingEnabled);
          }
          if (data.shareCode) setShareCode(data.shareCode);
          if (data.defaultShareRole) setDefaultRole(data.defaultShareRole);
          if (data.sharedWith) setSharedWith(data.sharedWith);
          if (data.blockedUsers) setBlockedUsers(data.blockedUsers);
          onUpdated();
        }
      )
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [open, doc?._id]);

  // Keep People with Access / Blocked / Share state live-synced if a collaborator joins while modal is open
  useEffect(() => {
    if (!open || !doc) return;
    setIsSharingEnabled(Boolean(doc.isSharingEnabled));
    setDefaultRole(doc.defaultShareRole || 'write');
    if (doc.shareCode) setShareCode(doc.shareCode);
    setSharedWith(doc.sharedWith || []);
    setBlockedUsers(doc.blockedUsers || []);
  }, [open, doc?.isSharingEnabled, doc?.defaultShareRole, doc?.shareCode, doc?.sharedWith, doc?.blockedUsers]);

  const handleToggleSharing = async () => {
    if (!doc) return;
    const next = !isSharingEnabled;
    setIsSharingEnabled(next);
    const res = await fetch(`${API_BASE}/api/documents/${doc._id}/share`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...authHeaders },
      body: JSON.stringify({ isSharingEnabled: next }),
    });
    if (res.ok) {
      const data = (await res.json()) as { shareCode?: string };
      if (data.shareCode) setShareCode(data.shareCode);
    }
    onUpdated();
  };

  const handleCopyCode = async () => {
    if (!shareCode) return;
    try {
      await navigator.clipboard.writeText(shareCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore
    }
  };

  const handleDefaultRoleChange = async (role: ShareRole) => {
    if (!doc) return;
    setDefaultRole(role);
    await fetch(`${API_BASE}/api/documents/${doc._id}/share`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...authHeaders },
      body: JSON.stringify({ defaultShareRole: role }),
    });
    onUpdated();
  };

  const handleRegenerateCode = async () => {
    if (!doc) return;
    setRegenerating(true);
    try {
      const res = await fetch(`${API_BASE}/api/documents/${doc._id}/share/regenerate`, {
        method: 'POST',
        headers: authHeaders,
      });
      if (!res.ok) return;
      const data = (await res.json()) as {
        shareCode: string;
        sharedWith: SharedUser[];
      };
      setShareCode(data.shareCode);
      setSharedWith(data.sharedWith || []);
      onUpdated();
    } finally {
      setRegenerating(false);
    }
  };

  const handleUpdateUserRole = async (targetUserId: string, role: ShareRole) => {
    if (!doc) return;
    const res = await fetch(`${API_BASE}/api/documents/${doc._id}/share/users/${targetUserId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', ...authHeaders },
      body: JSON.stringify({ role }),
    });
    if (!res.ok) return;
    const data = (await res.json()) as { sharedWith: SharedUser[] };
    setSharedWith(data.sharedWith);
    onUpdated();
  };

  const handleRemoveUser = async (targetUserId: string) => {
    if (!doc) return;
    const res = await fetch(`${API_BASE}/api/documents/${doc._id}/share/users/${targetUserId}`, {
      method: 'DELETE',
      headers: authHeaders,
    });
    if (!res.ok) return;
    const data = (await res.json()) as { sharedWith: SharedUser[] };
    setSharedWith(data.sharedWith);
    onUpdated();
  };

  const handleBlockUser = async (targetUserId: string) => {
    if (!doc) return;
    const res = await fetch(
      `${API_BASE}/api/documents/${doc._id}/share/users/${targetUserId}/block`,
      { method: 'POST', headers: authHeaders }
    );
    if (!res.ok) return;
    const data = (await res.json()) as {
      sharedWith: SharedUser[];
      blockedUsers: BlockedUser[];
    };
    setSharedWith(data.sharedWith);
    setBlockedUsers(data.blockedUsers);
    onUpdated();
  };

  const handleUnblockUser = async (targetUserId: string) => {
    if (!doc) return;
    const res = await fetch(
      `${API_BASE}/api/documents/${doc._id}/share/blocked/${targetUserId}`,
      { method: 'DELETE', headers: authHeaders }
    );
    if (!res.ok) return;
    const data = (await res.json()) as {
      sharedWith?: SharedUser[];
      blockedUsers: BlockedUser[];
    };
    if (data.sharedWith) setSharedWith(data.sharedWith);
    setBlockedUsers(data.blockedUsers);
    onUpdated();
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="share-dialog-title"
      onClose={() => {
        if (dialogRef.current) dialogRef.current.returnValue = '';
        onClose();
      }}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      className="m-auto w-[min(94vw,35rem)] rounded-2xl border border-border bg-white dark:bg-slate-900 p-0 text-foreground shadow-2xl focus:outline-none"
    >
      {/* Header */}
      <div className="flex items-center justify-between border-b border-border/70 px-6 py-4">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-primary/20 bg-primary/10 text-primary">
            <Share2 className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <h1 id="share-dialog-title" className="truncate text-base font-bold tracking-tight">
              Share "{doc?.title || 'Document'}"
            </h1>
            <p className="text-[11px] text-muted-foreground">
              Toggle sharing, manage code &amp; control user permissions
            </p>
          </div>
        </div>

        <Button
          type="button"
          variant="ghost"
          size="icon"
          autoFocus
          onClick={onClose}
          aria-label="Close share dialog"
          className="h-8 w-8 rounded-lg shrink-0"
        >
          <X className="h-4 w-4" />
        </Button>
      </div>

      <div className="max-h-[72vh] overflow-y-auto p-6 space-y-5">
        {/* Share ON / OFF Toggle */}
        <section className="flex items-center justify-between gap-4 rounded-2xl border border-border/80 bg-background/40 p-4">
          <div className="flex items-center gap-3">
            <div
              className={cn(
                'flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border',
                isSharingEnabled
                  ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                  : 'border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-400'
              )}
            >
              {isSharingEnabled ? <Unlock className="h-4 w-4" /> : <Lock className="h-4 w-4" />}
            </div>
            <div>
              <div className="text-sm font-semibold">
                {isSharingEnabled ? 'Sharing is ON' : 'Sharing is OFF (Private)'}
              </div>
              <p className="text-[11px] text-muted-foreground">
                {isSharingEnabled
                  ? 'Shared users can open & collaborate on this file.'
                  : 'Shared users see "Private" and cannot view content until you turn it ON.'}
              </p>
            </div>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={isSharingEnabled}
            aria-label="Toggle document sharing"
            onClick={handleToggleSharing}
            className={cn(
              'relative inline-flex h-7 w-12 shrink-0 items-center rounded-full border transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
              isSharingEnabled
                ? 'border-emerald-500 bg-emerald-500'
                : 'border-border bg-muted'
            )}
          >
            <span
              className={cn(
                'inline-block h-5 w-5 transform rounded-full bg-white shadow-xs transition-transform',
                isSharingEnabled ? 'translate-x-6' : 'translate-x-1'
              )}
            />
          </button>
        </section>

        {/* Share Code Box */}
        <section className="rounded-2xl border border-border/80 bg-background/40 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Document Share Code
            </span>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={regenerating || loading}
              onClick={handleRegenerateCode}
              className="h-7 px-2 text-xs text-amber-600 dark:text-amber-400 hover:bg-amber-500/10"
            >
              <RefreshCw className={cn('h-3.5 w-3.5', regenerating && 'animate-spin')} />
              Regenerate Code
            </Button>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex-1 rounded-xl border border-border bg-card/80 px-3.5 py-2.5 font-mono text-sm font-bold tracking-widest text-primary select-all">
              {loading ? 'Generating...' : shareCode || '—'}
            </div>
            <Button
              type="button"
              variant="outline"
              className="h-10 px-3.5 rounded-xl bg-card/70"
              disabled={!shareCode}
              onClick={handleCopyCode}
            >
              {copied ? (
                <>
                  <Check className="h-4 w-4 text-emerald-500" />
                  Copied
                </>
              ) : (
                <>
                  <Copy className="h-4 w-4" />
                  Copy
                </>
              )}
            </Button>
          </div>

          <p className="text-[11px] text-muted-foreground">
            Regenerating the code immediately removes all current shared users.
          </p>
        </section>

        {/* Default Role Selector */}
        <section className="space-y-2.5">
          <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Default Access for New Users
          </div>
          <div className="grid grid-cols-3 gap-2">
            {ROLE_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => handleDefaultRoleChange(opt.value)}
                className={cn(
                  'flex flex-col items-start gap-1 rounded-xl border p-3 text-left transition-all cursor-pointer',
                  defaultRole === opt.value
                    ? 'border-primary bg-primary/10 text-foreground shadow-xs'
                    : 'border-border/80 bg-background/40 text-muted-foreground hover:bg-muted/60 hover:text-foreground'
                )}
              >
                <div className="flex items-center gap-1.5 text-xs font-semibold">
                  <span className={defaultRole === opt.value ? 'text-primary' : ''}>
                    {opt.icon}
                  </span>
                  {opt.label}
                </div>
                <span className="text-[10px] leading-tight opacity-80">{opt.desc}</span>
              </button>
            ))}
          </div>
        </section>

        {/* People with Access */}
        <section className="space-y-2.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              <Users className="h-3.5 w-3.5" />
              People with Access
            </div>
            <Badge variant="secondary" className="text-[10px]">
              {sharedWith.length} {sharedWith.length === 1 ? 'user' : 'users'}
            </Badge>
          </div>

          {sharedWith.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border p-4 text-center text-xs text-muted-foreground">
              No one has joined with this share code yet.
            </div>
          ) : (
            <div
              className={cn(
                'space-y-2',
                sharedWith.length > 1 && 'max-h-[58px] overflow-y-auto pr-0.5'
              )}
            >
              {sharedWith.map((u) => (
                <div
                  key={u.userId}
                  className="flex items-center justify-between gap-2 rounded-xl border border-border/70 bg-background/40 px-3 py-2"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    {u.avatarUrl ? (
                      <img
                        src={u.avatarUrl}
                        alt={u.name}
                        referrerPolicy="no-referrer"
                        className="h-8 w-8 rounded-full object-cover shrink-0"
                      />
                    ) : (
                      <div
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white"
                        style={{ backgroundColor: u.color }}
                      >
                        {u.name
                          .split(' ')
                          .map((n) => n[0])
                          .join('')
                          .slice(0, 2)
                          .toUpperCase()}
                      </div>
                    )}
                    <div className="min-w-0">
                      <div className="truncate text-xs font-semibold">{u.name}</div>
                      <div className="truncate text-[10px] text-muted-foreground">{u.email}</div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <select
                      aria-label={`Role for ${u.name}`}
                      value={u.role}
                      onChange={(e) => handleUpdateUserRole(u.userId, e.target.value as ShareRole)}
                      className="h-8 rounded-lg border border-border bg-white dark:bg-slate-900 px-2 text-xs font-medium text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                    >
                      <option value="read">Read Only</option>
                      <option value="write">Read & Write</option>
                      <option value="full">Full Access</option>
                    </select>
                    <button
                      type="button"
                      title="Remove user access"
                      onClick={() => handleRemoveUser(u.userId)}
                      className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      title="Block user permanently"
                      onClick={() => handleBlockUser(u.userId)}
                      className="rounded-lg p-1.5 text-muted-foreground hover:bg-destructive/15 hover:text-destructive cursor-pointer"
                    >
                      <Ban className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Blocked Users */}
        {blockedUsers.length > 0 && (
          <section className="space-y-2">
            <div className="text-xs font-semibold uppercase tracking-wider text-destructive">
              Blocked Users ({blockedUsers.length})
            </div>
            <div
              className={cn(
                'space-y-1.5',
                blockedUsers.length > 1 && 'max-h-[58px] overflow-y-auto pr-0.5'
              )}
            >
              {blockedUsers.map((b) => (
                <div
                  key={b.userId}
                  className="flex items-center justify-between rounded-xl border border-destructive/30 bg-destructive/5 px-3 py-2 text-xs"
                >
                  <div className="min-w-0">
                    <div className="truncate font-semibold">{b.name}</div>
                    <div className="truncate text-[10px] text-muted-foreground">{b.email}</div>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => handleUnblockUser(b.userId)}
                    className="h-7 px-2.5 text-[11px]"
                  >
                    Unblock
                  </Button>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>

      <div className="flex justify-end border-t border-border/70 px-6 py-3.5">
        <Button type="button" size="sm" onClick={onClose}>
          Done
        </Button>
      </div>
    </dialog>
  );
}
