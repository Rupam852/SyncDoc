import { useEffect, useRef } from 'react';
import { Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface DeleteDocDialogProps {
  open: boolean;
  docTitle: string;
  onCancel: () => void;
  onConfirm: () => void;
}

export function DeleteDocDialog({
  open,
  docTitle,
  onCancel,
  onConfirm,
}: DeleteDocDialogProps) {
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
      aria-labelledby="delete-doc-dialog-title"
      onClose={handleClose}
      onCancel={(e) => {
        e.preventDefault();
        onCancel();
      }}
      className="m-auto w-[min(92vw,25rem)] rounded-2xl border border-border bg-white dark:bg-slate-900 p-6 text-foreground shadow-xl focus:outline-none"
    >
      <div className="flex flex-col items-center text-center space-y-4">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-destructive/25 bg-destructive/10 text-destructive">
          <Trash2 className="h-5 w-5" />
        </div>

        <div className="space-y-1.5">
          <h1 id="delete-doc-dialog-title" className="text-base font-bold tracking-tight">
            Delete &ldquo;{docTitle}&rdquo;?
          </h1>
          <p className="text-xs leading-relaxed text-muted-foreground">
            This action cannot be undone. The document and all shared access for collaborators
            will be permanently removed.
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
            No, Keep File
          </Button>
          <Button
            type="submit"
            value="confirm"
            variant="destructive"
            className="h-10"
          >
            Yes, Delete
          </Button>
        </form>
      </div>
    </dialog>
  );
}
