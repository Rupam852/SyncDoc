import { useEffect, useRef } from 'react';
import { LogOut } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface SignOutDialogProps {
  open: boolean;
  userName: string;
  onCancel: () => void;
  onConfirm: () => void;
}

export function SignOutDialog({
  open,
  userName,
  onCancel,
  onConfirm,
}: SignOutDialogProps) {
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

  const handleClose = () => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const action = dialog.returnValue;
    dialog.returnValue = '';
    if (action === 'confirm') {
      onConfirm();
    } else {
      onCancel();
    }
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="signout-dialog-title"
      onClose={handleClose}
      onCancel={(e) => {
        e.preventDefault();
        onCancel();
      }}
      className="m-auto w-[min(92vw,24rem)] rounded-2xl border border-border bg-white dark:bg-slate-900 p-6 text-foreground shadow-xl focus:outline-none"
    >
      <div className="flex flex-col items-center text-center space-y-4">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-destructive/25 bg-destructive/10 text-destructive">
          <LogOut className="h-5 w-5" />
        </div>

        <div className="space-y-1.5">
          <h1 id="signout-dialog-title" className="text-base font-bold tracking-tight">
            Sign out of SyncDoc?
          </h1>
          <p className="text-xs leading-relaxed text-muted-foreground">
            You are signed in as <span className="font-semibold text-foreground">{userName}</span>.
            Your CRDT documents are safely saved in MongoDB.
          </p>
        </div>

        <form method="dialog" className="grid w-full grid-cols-2 gap-2.5 pt-1">
          <Button
            type="submit"
            value="cancel"
            variant="outline"
            autoFocus
            className="h-10 bg-card/70"
          >
            Cancel
          </Button>
          <Button
            type="submit"
            value="confirm"
            variant="destructive"
            className="h-10"
          >
            OK, Sign Out
          </Button>
        </form>
      </div>
    </dialog>
  );
}
