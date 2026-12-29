import { forwardRef } from 'react';
import type { LucideIcon, LucideProps } from 'lucide-react';

export const GeminiIcon: LucideIcon = forwardRef<SVGSVGElement, LucideProps>(
  ({ className = 'h-4 w-4', ...props }, ref) => (
    <svg
      ref={ref}
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      className={className}
      {...props}
    >
      <path d="M12 1.5C12.35 7.45 16.55 11.65 22.5 12C16.55 12.35 12.35 16.55 12 22.5C11.65 16.55 7.45 12.35 1.5 12C7.45 11.65 11.65 7.45 12 1.5Z" />
    </svg>
  ),
);

GeminiIcon.displayName = 'GeminiIcon';
