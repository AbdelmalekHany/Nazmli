import type { ReactNode } from 'react';

interface PageContextBarProps {
  children: ReactNode;
  actions?: ReactNode;
  className?: string;
}

/**
 * Compact subheader strip rendered directly below the Titlebar on views
 * whose primary H1 title lives in the top bar. Keeps metadata unboxed,
 * tabular-aligned, and vertically centered against view actions.
 */
export function PageContextBar({ children, actions, className = '' }: PageContextBarProps) {
  return (
    <div
      className={`shrink-0 pb-3 pt-0.5 border-b border-nz-outline-variant/60 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 ${className}`}
    >
      <div className="min-w-0 flex-1 flex flex-wrap items-center gap-x-2 gap-y-1 font-body text-[12.5px] leading-snug text-nz-on-surface-variant">
        {children}
      </div>
      {actions && (
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {actions}
        </div>
      )}
    </div>
  );
}
