import { Laptop, LogOut, ShieldCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { SyncDocLogo } from '@/components/SyncDocLogo';

interface DesktopOnlyGateProps {
  userName: string;
  onSignOut: () => void;
}

/**
 * Displayed on mobile viewports (< 768px) inside the authenticated Workspace,
 * informing users that the collaborative AST editor requires a desktop/laptop browser
 * while reassuring them their account and documents remain safe.
 */
export function DesktopOnlyGate({ userName, onSignOut }: DesktopOnlyGateProps) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="desktop-only-title"
      className="fixed inset-0 z-50 flex md:hidden items-center justify-center bg-background/95 backdrop-blur-xl px-5 py-8"
    >
      <div className="animate-glass-pop w-full max-w-sm rounded-2xl border border-border glass-surface p-6 text-center shadow-2xl space-y-5">
        <div className="flex items-center justify-center gap-3">
          <SyncDocLogo className="h-10 w-10 rounded-xl" />
          <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-primary/25 bg-primary/10 text-primary">
            <Laptop className="h-5 w-5" />
          </div>
        </div>

        <div className="space-y-2">
          <h1 id="desktop-only-title" className="text-lg font-bold tracking-tight">
            Please use SyncDoc on a Computer or Laptop
          </h1>
          <p className="text-xs leading-relaxed text-muted-foreground">
            The SyncDoc AST block editor &amp; CRDT inspector are designed for desktop and laptop
            browsers.
          </p>
        </div>

        <div className="flex items-start gap-2.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-left text-xs text-emerald-700 dark:text-emerald-300">
          <ShieldCheck className="h-4 w-4 shrink-0 mt-0.5 text-emerald-500" />
          <span>
            <strong>Your account ({userName}) is safe.</strong> You can sign in and access all
            your documents anytime from a computer or laptop.
          </span>
        </div>

        <Button
          type="button"
          variant="destructive"
          className="w-full h-10 rounded-xl"
          onClick={onSignOut}
        >
          <LogOut className="h-4 w-4" />
          Sign Out
        </Button>
      </div>
    </div>
  );
}
