import { cn } from '@/lib/utils';

export type LogoVariant = 'ast' | 'dual' | 'page' | 'monogram';

const LOGO_SRC: Record<LogoVariant, string> = {
  ast: '/logos/syncdoc-ast-nodes.svg',
  dual: '/logos/syncdoc-dual-blocks.svg',
  page: '/logos/syncdoc-sync-page.svg',
  monogram: '/logos/syncdoc-monogram-sd.svg',
};

export function SyncDocLogo({
  variant = 'dual',
  className,
}: {
  variant?: LogoVariant;
  className?: string;
}) {
  return (
    <img
      src={LOGO_SRC[variant]}
      alt="SyncDoc Logo"
      className={cn('h-9 w-9 shrink-0 rounded-xl shadow-xs', className)}
    />
  );
}
