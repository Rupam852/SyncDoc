import { useEffect, useRef } from 'react';
import { FileText, ShieldCheck, X } from 'lucide-react';
import { Button } from '@/components/ui/button';

export type LegalTab = 'terms' | 'privacy';

interface LegalDialogProps {
  open: boolean;
  tab: LegalTab;
  onChangeTab: (tab: LegalTab) => void;
  onClose: () => void;
}

export function LegalDialog({
  open,
  tab,
  onChangeTab,
  onClose,
}: LegalDialogProps) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="legal-dialog-title"
      onClose={() => {
        if (dialogRef.current) dialogRef.current.returnValue = '';
        onClose();
      }}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      className="m-auto w-[min(94vw,38rem)] rounded-2xl border border-border glass-surface p-0 text-foreground shadow-2xl focus:outline-none"
    >
      <div className="flex items-center justify-between border-b border-border/70 px-6 py-4">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-primary/20 bg-primary/10 text-primary">
            {tab === 'terms' ? (
              <FileText className="h-4 w-4" />
            ) : (
              <ShieldCheck className="h-4 w-4" />
            )}
          </div>
          <div>
            <h1 id="legal-dialog-title" className="text-base font-bold tracking-tight">
              {tab === 'terms' ? 'Terms & Conditions' : 'Privacy Policy'}
            </h1>
            <p className="text-[11px] text-muted-foreground">
              SyncDoc · Infotact Solutions Internship Project
            </p>
          </div>
        </div>

        <Button
          type="button"
          variant="ghost"
          size="icon"
          autoFocus
          onClick={onClose}
          aria-label="Close legal dialog"
          className="h-8 w-8 rounded-lg"
        >
          <X className="h-4 w-4" />
        </Button>
      </div>

      {/* Tab Switcher */}
      <div className="border-b border-border/70 px-6 py-2.5">
        <div className="inline-grid grid-cols-2 rounded-xl bg-muted/70 p-1 text-xs">
          <button
            type="button"
            onClick={() => onChangeTab('terms')}
            className={`rounded-lg px-3 py-1.5 font-medium transition-colors cursor-pointer ${
              tab === 'terms' ? 'bg-card text-foreground shadow-xs' : 'text-muted-foreground'
            }`}
          >
            Terms & Conditions
          </button>
          <button
            type="button"
            onClick={() => onChangeTab('privacy')}
            className={`rounded-lg px-3 py-1.5 font-medium transition-colors cursor-pointer ${
              tab === 'privacy' ? 'bg-card text-foreground shadow-xs' : 'text-muted-foreground'
            }`}
          >
            Privacy Policy
          </button>
        </div>
      </div>

      {/* Content */}
      <div className="max-h-[60vh] overflow-y-auto px-6 py-5 text-xs leading-relaxed text-muted-foreground space-y-3.5">
        {tab === 'terms' ? (
          <>
            <p className="text-foreground font-medium">
              By accessing or using SyncDoc, you agree to the following terms:
            </p>
            <div>
              <h2 className="font-semibold text-foreground mb-1">1. Purpose & Educational Use</h2>
              <p>
                SyncDoc is a collaborative AST document engine built for real-time engineering
                workflows and academic/internship demonstration at Infotact Solutions.
              </p>
            </div>
            <div>
              <h2 className="font-semibold text-foreground mb-1">2. User Content & Visibility</h2>
              <p>
                Documents marked <strong>Private</strong> remain restricted to their creator
                account. Documents marked <strong>Shared</strong> allow real-time CRDT
                collaboration across authenticated workspace users.
              </p>
            </div>
            <div>
              <h2 className="font-semibold text-foreground mb-1">3. Acceptable Use</h2>
              <p>
                Users must not attempt to inject malicious scripts or bypass authentication. All
                document content is automatically sanitized via DOMPurify before persistence and
                HTML/PDF export.
              </p>
            </div>
          </>
        ) : (
          <>
            <p className="text-foreground font-medium">
              SyncDoc respects your privacy and stores only the minimum data needed for
              collaboration:
            </p>
            <div>
              <h2 className="font-semibold text-foreground mb-1">1. Account Information</h2>
              <p>
                When you sign up with email or Google OAuth, we store your name, email address,
                selected collaborator color, and optional Google profile picture URL in MongoDB
                Atlas. Passwords are hashed using Node.js <code>scrypt</code> with random salts.
              </p>
            </div>
            <div>
              <h2 className="font-semibold text-foreground mb-1">2. Real-Time Presence</h2>
              <p>
                While editing a shared document, your display name, avatar, and active block cursor
                position are broadcast to active collaborators in that document room and cleared on
                disconnect.
              </p>
            </div>
            <div>
              <h2 className="font-semibold text-foreground mb-1">3. Data Control</h2>
              <p>
                You can switch any owned document between Private and Shared or permanently delete
                your documents at any time from the sidebar.
              </p>
            </div>
          </>
        )}
      </div>

      <div className="flex justify-end border-t border-border/70 px-6 py-3.5">
        <Button type="button" size="sm" onClick={onClose}>
          Close
        </Button>
      </div>
    </dialog>
  );
}
