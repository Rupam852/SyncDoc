import React, { useEffect, useRef, useState } from 'react';
import { AlertCircle, KeyRound, Loader2, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

interface JoinShareModalProps {
  open: boolean;
  authHeaders: Record<string, string>;
  onClose: () => void;
  onJoined: (docId: string) => void;
}

const API_BASE = import.meta.env.VITE_API_URL || '';

export function JoinShareModal({
  open,
  authHeaders,
  onClose,
  onJoined,
}: JoinShareModalProps) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      setCode('');
      setError(null);
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = code.trim().toUpperCase();
    if (!trimmed) {
      setError('Please enter a share code.');
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`${API_BASE}/api/documents/join`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authHeaders },
        body: JSON.stringify({ shareCode: trimmed }),
      });

      const data = (await res.json()) as { documentId?: string; message?: string };
      if (!res.ok || !data.documentId) {
        setError(data.message || 'Invalid or expired share code.');
        return;
      }

      onJoined(data.documentId);
      onClose();
    } catch {
      setError('Unable to connect to server.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="join-share-title"
      onClose={() => {
        if (dialogRef.current) dialogRef.current.returnValue = '';
        onClose();
      }}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      className="m-auto w-[min(92vw,26rem)] rounded-2xl border border-border bg-white dark:bg-slate-900 p-6 text-foreground shadow-2xl focus:outline-none"
    >
      <div className="flex items-start justify-between gap-3 mb-4">
        <div className="flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-primary/20 bg-primary/10 text-primary">
            <KeyRound className="h-5 w-5" />
          </div>
          <div>
            <h1 id="join-share-title" className="text-base font-bold tracking-tight">
              Access Shared File
            </h1>
            <p className="text-[11px] text-muted-foreground">
              Enter the share code shared by the document owner
            </p>
          </div>
        </div>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          onClick={onClose}
          aria-label="Close"
          className="h-8 w-8 rounded-lg"
        >
          <X className="h-4 w-4" />
        </Button>
      </div>

      {error && (
        <div
          role="alert"
          className="mb-4 flex items-start gap-2 rounded-xl border border-destructive/40 bg-destructive/10 px-3 py-2.5 text-xs text-destructive"
        >
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-1.5">
          <label htmlFor="share-code-input" className="text-xs font-medium text-foreground">
            Share Code
          </label>
          <Input
            id="share-code-input"
            autoFocus
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            placeholder="SYNC-XXXX-XXXX"
            className="h-10 font-mono text-sm tracking-wider uppercase"
          />
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <Button type="button" variant="outline" onClick={onClose} className="h-10">
            Cancel
          </Button>
          <Button type="submit" disabled={loading} className="h-10">
            {loading && <Loader2 className="h-4 w-4 animate-spin" />}
            Access File
          </Button>
        </div>
      </form>
    </dialog>
  );
}
