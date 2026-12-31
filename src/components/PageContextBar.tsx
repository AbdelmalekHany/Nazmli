import type { ReactNode } from 'react';
import { Icon } from './Icon';

export interface PageHeaderStat {
  label: string;
  value: ReactNode;
  tone?: 'default' | 'primary' | 'gold' | 'danger';
  progress?: number;
}

interface PageContextBarProps {
  title?: string;
  icon?: string;
  iconTone?: 'primary' | 'gold';
  meta?: ReactNode;
  stats?: PageHeaderStat[];
  children?: ReactNode;
  actions?: ReactNode;
  className?: string;
}

const STAT_TONE_CLASS: Record<NonNullable<PageHeaderStat['tone']>, string> = {
  default: 'text-nz-on-surface',
  primary: 'text-nz-primary',
  gold: 'text-gold',
  danger: 'text-nz-secondary',
};

const BAR_TONE_CLASS: Record<NonNullable<PageHeaderStat['tone']>, string> = {
  default: 'bg-nz-on-surface/70',
  primary: 'bg-nz-primary',
  gold: 'bg-gold',
  danger: 'bg-nz-secondary',
};

/**
 * Unified editorial page header rendered at the top of each workspace view.
 * Combines the page emblem, display H1 title, unboxed contextual metadata,
 * optional hairline-divided live metrics, and right-aligned view actions in
 * one compact horizontal band.
 */
export function PageContextBar({
  title,
  icon,
  iconTone = 'primary',
  meta,
  stats,
  children,
  actions,
  className = '',
}: PageContextBarProps) {
  const emblemClass =
    iconTone === 'gold'
      ? 'bg-gold/12 border-gold/30 text-gold'
      : 'bg-nz-primary/10 border-nz-primary/25 text-nz-primary';

  const hasSubtitle = Boolean(meta || children);

  return (
    <header
      className={`relative shrink-0 pb-4 pt-2 border-b border-nz-outline-variant/50 ${className}`}
    >
      <div className="relative z-10 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between lg:gap-6">
        {/* Left: Emblem + Display Title + Unboxed Context Line */}
        <div className="flex min-w-0 flex-1 items-center gap-3.5">
          {icon && (
            <span
              aria-hidden="true"
              className={`hidden sm:inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-[var(--nz-radius)] border ${emblemClass}`}
            >
              <Icon name={icon} size={18} />
            </span>
          )}
          <div className="min-w-0 flex-1 flex flex-col gap-1">
            {title && (
              <h1 className="min-w-0 truncate font-display text-[21px] sm:text-[23px] font-bold tracking-[-0.02em] rtl:tracking-normal leading-[1.18] rtl:leading-[1.3] text-nz-on-surface">
                {title}
              </h1>
            )}
            {hasSubtitle && (
              <div className="min-w-0 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 font-body text-[12.5px] leading-snug text-nz-on-surface-variant">
                {meta}
                {children}
              </div>
            )}
          </div>
        </div>

        {/* Center-Right: Compact Unboxed Hairline Metrics (wide viewports) */}
        {stats && stats.length > 0 && (
          <div
            aria-label="Summary metrics"
            className="hidden xl:flex shrink-0 items-start ps-5 border-s border-nz-outline-variant/75"
          >
            {stats.map((stat, idx) => {
              const tone = stat.tone ?? 'default';
              const clampedPct =
                typeof stat.progress === 'number'
                  ? Math.max(0, Math.min(100, Math.round(stat.progress)))
                  : null;
              return (
                <div
                  key={stat.label}
                  className={`flex flex-col justify-start min-w-[72px] ${
                    idx > 0
                      ? 'border-s border-nz-outline-variant/65 ps-4 ms-4'
                      : ''
                  }`}
                >
                  <span className="font-label text-[10.5px] leading-none text-nz-on-surface-variant/85 whitespace-nowrap">
                    {stat.label}
                  </span>
                  <span
                    className={`mt-1.5 font-mono text-[13.5px] font-semibold leading-none tabular-nums whitespace-nowrap ${STAT_TONE_CLASS[tone]}`}
                  >
                    {stat.value}
                  </span>
                  {clampedPct !== null && (
                    <span
                      aria-hidden="true"
                      className="mt-1.5 block h-[3px] w-16 rounded-full bg-nz-surface-highest overflow-hidden"
                    >
                      <span
                        className={`block h-full rounded-full transition-all duration-500 ease-out ${BAR_TONE_CLASS[tone]}`}
                        style={{ width: `${clampedPct}%` }}
                      />
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* Right: Single-Line Actions */}
        {actions && (
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {actions}
          </div>
        )}
      </div>
    </header>
  );
}
