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
  animated = false,
  className,
}: {
  variant?: LogoVariant;
  animated?: boolean;
  className?: string;
}) {
  if (animated) {
    return (
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="8 8 48 48"
        fill="none"
        aria-label="SyncDoc Logo"
        className={cn('h-9 w-9 shrink-0 overflow-visible', className)}
      >
        <defs>
          <linearGradient id="sd-dual-anim" x1="8" y1="8" x2="44" y2="44" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#4F46E5" />
            <stop offset="100%" stopColor="#0EA5E9" />
          </linearGradient>
        </defs>
        <g className="animate-sd-back transition-transform duration-300 group-hover:-translate-x-0.5 group-hover:-translate-y-0.5 group-hover:-rotate-3">
          <rect x="11" y="11" width="27" height="33" rx="6" fill="url(#sd-dual-anim)" opacity="0.95" />
          <path d="M17.5 20.5H31.5M17.5 27.5H27.5" stroke="#FFFFFF" strokeWidth="2.5" strokeLinecap="round" />
        </g>
        <g className="animate-sd-front transition-transform duration-300 group-hover:translate-x-0.5 group-hover:translate-y-0.5 group-hover:rotate-2">
          <rect
            x="26"
            y="20"
            width="27"
            height="33"
            rx="6"
            fill="#FFFFFF"
            stroke="#94A3B8"
            strokeOpacity="0.35"
            strokeWidth="1"
          />
          <path d="M32.5 29.5H46.5" stroke="#4F46E5" strokeWidth="2.5" strokeLinecap="round" className="animate-sd-line" />
          <path
            d="M32.5 36.5H46.5"
            stroke="#4F46E5"
            strokeWidth="2.5"
            strokeLinecap="round"
            className="animate-sd-line"
            style={{ animationDelay: '0.25s' }}
          />
          <path
            d="M32.5 43.5H41.5"
            stroke="#4F46E5"
            strokeWidth="2.5"
            strokeLinecap="round"
            className="animate-sd-line"
            style={{ animationDelay: '0.5s' }}
          />
        </g>
      </svg>
    );
  }

  return (
    <img
      src={LOGO_SRC[variant]}
      alt="SyncDoc Logo"
      className={cn('h-9 w-9 shrink-0 object-contain', className)}
    />
  );
}
