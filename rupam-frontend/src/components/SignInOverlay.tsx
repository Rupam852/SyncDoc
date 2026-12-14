import { CheckCircle2 } from 'lucide-react';
import { CollaboratorIdentity } from '@/types/ast';
import { SyncDocLogo } from '@/components/SyncDocLogo';

interface SignInOverlayProps {
  user: CollaboratorIdentity;
}

export function SignInOverlay({ user }: SignInOverlayProps) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 backdrop-blur-md px-4">
      <div className="animate-glass-pop w-full max-w-sm rounded-2xl border border-border glass-surface p-7 text-center shadow-2xl space-y-5">
        <div className="relative mx-auto flex h-16 w-16 items-center justify-center">
          <span className="absolute inset-0 rounded-2xl bg-primary/25 animate-ping" />
          <SyncDocLogo className="relative h-14 w-14 rounded-2xl shadow-md" />
        </div>

        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-3 py-1 text-xs font-medium text-emerald-600 dark:text-emerald-400">
            <CheckCircle2 className="h-3.5 w-3.5" />
            Authenticated
          </div>
          <h2 className="text-lg font-bold tracking-tight">
            Signing in as {user.name}
          </h2>
          <p className="text-xs text-muted-foreground">
            Connecting to Yjs CRDT workspace & loading your AST documents...
          </p>
        </div>

        <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
          <div className="h-full w-full rounded-full bg-primary animate-progress-fill" />
        </div>
      </div>
    </div>
  );
}
