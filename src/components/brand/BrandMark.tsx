import { useId } from 'react';
import { cn } from '@/lib/utils';

interface BrandMarkProps {
  className?: string;
  /** Width and height in pixels; leave out to size it with `className` (e.g. `size-8`). */
  size?: number;
  /** Accessible name; leave out when a visible "AI Cinema" text sits next to the mark. */
  title?: string;
}

/**
 * The AI Cinema brand mark, the same drawing as `app/icon.svg`: a dark rounded tile with an amber → rose → violet
 * play triangle and a small AI sparkle. The gradient id comes from `useId` so several marks on one page never clash.
 */
export function BrandMark({ className, size, title }: BrandMarkProps) {
  const gradientId = `brand-${useId().replace(/:/g, '')}`;
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 32 32"
      width={size}
      height={size}
      className={cn('shrink-0', className)}
      role={title ? 'img' : undefined}
      aria-hidden={title ? undefined : true}
      aria-label={title}
      focusable="false"
    >
      <defs>
        <linearGradient id={gradientId} x1="8" y1="6" x2="26" y2="26" gradientUnits="userSpaceOnUse">
          <stop stopColor="#FBBF24" />
          <stop offset=".55" stopColor="#F43F5E" />
          <stop offset="1" stopColor="#A855F7" />
        </linearGradient>
      </defs>
      <rect width="32" height="32" rx="8" fill="#0F0F17" />
      <path
        d="M11 9.2c0-1.4 1.5-2.2 2.7-1.5l10.6 6.8c1.1.7 1.1 2.3 0 3l-10.6 6.8c-1.2.7-2.7-.1-2.7-1.5z"
        fill={`url(#${gradientId})`}
      />
      <path d="M24.5 4.5l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8z" fill="#fff" />
    </svg>
  );
}
