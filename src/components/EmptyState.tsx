import { Icon } from './Icon';

export interface EmptyStateProps {
  icon: string;
  title: string;
  description?: string;
  actionLabel?: string;
  onAction?: () => void;
  actionIcon?: string;
  actionTone?: 'primary' | 'danger';
  secondaryActionLabel?: string;
  onSecondaryAction?: () => void;
  variant?: 'full' | 'compact';
  tone?: 'primary' | 'gold' | 'neutral';
  className?: string;
}

export function EmptyState({
  icon,
  title,
  description,
  actionLabel,
  onAction,
  actionIcon,
  actionTone = 'primary',
  secondaryActionLabel,
  onSecondaryAction,
  variant = 'full',
  tone = 'primary',
  className = '',
}: EmptyStateProps) {
  const isCompact = variant === 'compact';

  const washStyle: React.CSSProperties =
    tone === 'gold'
      ? {
          backgroundImage:
            'radial-gradient(ellipse 56% 58% at 50% 0%, rgba(var(--nz-gold-rgb), 0.12) 0%, rgba(var(--nz-gold-rgb), 0.038) 48%, transparent 80%)',
        }
      : tone === 'neutral'
        ? {
            backgroundImage:
              'radial-gradient(ellipse 56% 58% at 50% 0%, rgba(var(--nz-accent-rgb), 0.05) 0%, rgba(var(--nz-accent-rgb), 0.016) 48%, transparent 80%)',
          }
        : {
            backgroundImage:
              'radial-gradient(ellipse 56% 58% at 50% 0%, rgba(var(--nz-accent-rgb), 0.11) 0%, rgba(var(--nz-accent-rgb), 0.035) 48%, transparent 80%)',
          };

  const medallionClass =
    tone === 'gold'
      ? 'bg-gold/12 border-gold/30 text-gold'
      : tone === 'neutral'
        ? 'bg-nz-surface-high border-nz-outline-variant/80 text-nz-on-surface-variant'
        : 'bg-nz-primary/12 border-nz-primary/30 text-nz-primary';

  return (
    <div
      className={`relative overflow-hidden rounded-[var(--nz-radius-md)] border border-nz-outline-variant/65 bg-nz-surface-low/55 text-center flex flex-col items-center justify-center ${
        isCompact ? 'px-4 py-6 gap-2.5' : 'px-6 py-12 gap-3'
      } ${className}`}
    >
      <div
        aria-hidden="true"
        style={washStyle}
        className="pointer-events-none select-none absolute inset-0 z-0"
      />
      <span
        className={`relative z-10 rounded-full border flex items-center justify-center shrink-0 nz-medallion-float ${
          isCompact ? 'w-9 h-9' : 'w-10 h-10'
        } ${medallionClass}`}
      >
        <Icon name={icon} size={isCompact ? 16 : 19} strokeWidth={1.85} />
      </span>

      <div className="relative z-10 flex flex-col items-center gap-1 max-w-sm">
        <p
          className={`font-body font-medium text-nz-on-surface [text-wrap:balance] ${
            isCompact ? 'text-[13px]' : 'text-[14.5px]'
          }`}
        >
          {title}
        </p>
        {description && (
          <p
            className={`font-body text-nz-on-surface-variant leading-relaxed ${
              isCompact ? 'text-[12px]' : 'text-[12.5px]'
            }`}
          >
            {description}
          </p>
        )}
      </div>

      {(actionLabel && onAction) || (secondaryActionLabel && onSecondaryAction) ? (
        <div className={`relative z-10 flex flex-wrap items-center justify-center gap-2 ${isCompact ? 'pt-0.5' : 'pt-1'}`}>
          {actionLabel && onAction && (
            <button
              type="button"
              onClick={onAction}
              className={`inline-flex items-center gap-1.5 rounded-[var(--nz-radius)] font-label whitespace-nowrap shrink-0 ${
                actionTone === 'danger'
                  ? 'nz-btn-danger bg-nz-surface border border-nz-outline-variant text-nz-secondary font-medium'
                  : 'nz-btn-glow bg-nz-primary text-nz-on-primary font-semibold'
              } ${
                isCompact ? 'px-3 py-1.5 text-[12px]' : 'px-3.5 py-2 text-[12.5px]'
              }`}
            >
              {actionIcon && <Icon name={actionIcon} size={isCompact ? 13 : 14} />}
              <span>{actionLabel}</span>
            </button>
          )}
          {secondaryActionLabel && onSecondaryAction && (
            <button
              type="button"
              onClick={onSecondaryAction}
              className={`nz-btn-secondary inline-flex items-center gap-1.5 rounded-[var(--nz-radius)] bg-nz-surface border border-nz-outline-variant text-nz-on-surface-variant font-label font-medium whitespace-nowrap shrink-0 ${
                isCompact ? 'px-3 py-1.5 text-[12px]' : 'px-3.5 py-2 text-[12.5px]'
              }`}
            >
              <span>{secondaryActionLabel}</span>
            </button>
          )}
        </div>
      ) : null}
    </div>
  );
}
