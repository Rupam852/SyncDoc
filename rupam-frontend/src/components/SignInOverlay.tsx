import { CheckCircle2, LogOut } from 'lucide-react';
import { CollaboratorIdentity } from '@/types/ast';
import { SyncDocLogo } from '@/components/SyncDocLogo';
import { cn } from '@/lib/utils';

interface SignInOverlayProps {
  user: CollaboratorIdentity;
  mode?: 'signin' | 'signout';
}

export function SignInOverlay({ user, mode = 'signin' }: SignInOverlayProps) {
  const isSignOut = mode === 'signout';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 backdrop-blur-md px-4">
      <div className="animate-glass-pop w-full max-w-sm rounded-2xl border border-border glass-surface p-7 text-center shadow-2xl space-y-5">
        <div className="relative mx-auto flex h-16 w-16 items-center justify-center">
          <span
            className={cn(
              'absolute inset-0 rounded-2xl animate-ping',
              isSignOut ? 'bg-amber-500/25' : 'bg-primary/25'
            )}
          />
          <SyncDocLogo className="relative h-14 w-14 rounded-2xl shadow-md" />
        </div>

        <div className="space-y-1.5">
          <div
            className={cn(
              'inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium',
              isSignOut
                ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                : 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
            )}
          >
            {isSignOut ? <LogOut className="h-3.5 w-3.5" /> : <CheckCircle2 className="h-3.5 w-3.5" />}
            {isSignOut ? 'Signing Out' : 'Authenticated'}
          </div>
          <h2 className="text-lg font-bold tracking-tight">
            {isSignOut ? `See you soon, ${user.name}` : `Signing in as ${user.name}`}
          </h2>
          <p className="text-xs text-muted-foreground">
            {isSignOut
              ? 'Syncing final changes & securely closing your session...'
              : 'Connecting to Yjs CRDT workspace & loading your AST documents...'}
          </p>
        </div>

        <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
          <div
            className={cn(
              'h-full w-full rounded-full animate-progress-fill',
              isSignOut ? 'bg-amber-500' : 'bg-primary'
            )}
          />
        </div>
      </div>
    </div>
  );
}
