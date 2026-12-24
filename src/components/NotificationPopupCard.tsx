import { useEffect, useRef } from 'react';
import type { NotificationAction, PopupNotificationKind } from '../types/nazmli';
import { Icon } from './Icon';

export interface NotificationPopupCardProps {
  id: string;
  title: string;
  body?: string;
  subtitle?: string;
  kind: PopupNotificationKind;
  timestamp: string;
  durationMs: number;
  waitingCount?: number;
  phase?: 'entering' | 'visible' | 'exiting';
  paused?: boolean;
  isAr?: boolean;
  actions?: NotificationAction[];
  undoLabel?: string;
  onUndo?: () => void;
  onAction?: (actionId: string) => void;
  onDismiss: () => void;
  onClearQueue?: () => void;
  onHoverChange?: (hovered: boolean) => void;
  className?: string;
}

const KIND_META: Record<
  PopupNotificationKind,
  { icon: string; en: string; ar: string; tone: 'emerald' | 'gold' | 'neutral' }
> = {
  prayer: { icon: 'mosque', en: 'Prayer', ar: 'الصلاة', tone: 'gold' },
  task: { icon: 'notifications_active', en: 'Task Alarm', ar: 'تنبيه مهمة', tone: 'emerald' },
  'focus-complete': { icon: 'check_circle', en: 'Focus Complete', ar: 'انتهاء التركيز', tone: 'emerald' },
  'break-over': { icon: 'coffee', en: 'Break Over', ar: 'انتهاء الاستراحة', tone: 'gold' },
  ayah: { icon: 'menu_book', en: 'Daily Verse', ar: 'آية اليوم', tone: 'emerald' },
  azkar: { icon: 'auto_awesome', en: 'Remembrance', ar: 'أذكار', tone: 'gold' },
  duaa: { icon: 'spa', en: 'Supplication', ar: 'دعاء', tone: 'emerald' },
  'evening-review': { icon: 'calendar_check', en: 'Evening Review', ar: 'المراجعة المسائية', tone: 'emerald' },
  'level-up': { icon: 'trophy', en: 'Level Up', ar: 'ترقية مستوى', tone: 'gold' },
  success: { icon: 'check_circle', en: 'Done', ar: 'تم', tone: 'emerald' },
  warning: { icon: 'warning', en: 'Notice', ar: 'تنبيه', tone: 'gold' },
  info: { icon: 'info', en: 'Nazmli', ar: 'نظملي', tone: 'neutral' },
  system: { icon: 'notifications', en: 'Nazmli', ar: 'نظملي', tone: 'neutral' },
};

const ARABIC_SCRIPT_RE = /[\u0600-\u06FF]/;

export function NotificationPopupCard({
  id,
  title,
  body,
  subtitle,
  kind,
  timestamp,
  durationMs,
  waitingCount = 0,
  phase = 'visible',
  paused = false,
  isAr = false,
  actions,
  undoLabel,
  onUndo,
  onAction,
  onDismiss,
  onClearQueue,
  onHoverChange,
  className = '',
}: NotificationPopupCardProps) {
  const progressRef = useRef<HTMLDivElement | null>(null);
  const meta = KIND_META[kind] ?? KIND_META.system;

  useEffect(() => {
    if (progressRef.current) {
      progressRef.current.style.setProperty('--nz-popup-duration', `${Math.max(1000, durationMs)}ms`);
    }
  }, [id, durationMs]);

  const borderTone =
    meta.tone === 'gold'
      ? 'border-gold/35'
      : meta.tone === 'emerald'
        ? 'border-nz-primary/35'
        : 'border-nz-outline-variant/85';

  const labelTone =
    meta.tone === 'gold'
      ? 'text-gold'
      : meta.tone === 'emerald'
        ? 'text-nz-primary'
        : 'text-nz-on-surface-variant';

  const barTone =
    meta.tone === 'gold'
      ? 'bg-gold/80'
      : meta.tone === 'emerald'
        ? 'bg-nz-primary'
        : 'bg-nz-outline';

  const animClass = phase === 'exiting' ? 'nz-popup-exit' : 'nz-popup-enter';
  const bodyLines = (body ?? '').split('\n').filter(Boolean);
  const isVerse = kind === 'ayah' || kind === 'azkar' || kind === 'duaa';
  const hasFooterActions = Boolean((actions && actions.length > 0) || onUndo || (waitingCount >= 2 && onClearQueue));

  return (
    <div
      role="status"
      aria-live="polite"
      onMouseEnter={() => onHoverChange?.(true)}
      onMouseLeave={() => onHoverChange?.(false)}
      className={`pointer-events-auto relative w-[372px] max-w-[calc(100vw-2rem)] overflow-hidden rounded-[var(--nz-radius-md)] bg-nz-surface-low/95 backdrop-blur-xl border ${borderTone} shadow-[0_20px_50px_rgba(0,0,0,0.48),0_2px_10px_rgba(0,0,0,0.22)] ${animClass} ${className}`}
    >
      {/* Top bar: brand mark + category label + exact timestamp + queue indicator + dismiss */}
      <div className="flex items-center justify-between gap-2 px-3.5 pt-3 pb-1.5">
        <div className="flex items-center gap-2 min-w-0">
          <img
            src="/assets/nazmli-icon.png"
            alt=""
            aria-hidden="true"
            className="nz-brand-icon w-[18px] h-[18px] object-contain shrink-0 select-none"
          />
          <span className={`inline-flex items-center gap-1 font-label text-[11px] font-semibold tracking-wide truncate ${labelTone}`}>
            <Icon name={meta.icon} size={12} />
            <span>{isAr ? meta.ar : meta.en}</span>
          </span>
          {waitingCount > 0 && (
            <span
              title={isAr ? `${waitingCount} إشعارات في الانتظار` : `${waitingCount} more in queue`}
              className="font-mono text-[10px] leading-none px-1.5 py-0.5 rounded-[var(--nz-radius-sm)] bg-nz-surface-high text-nz-on-surface-variant tabular-nums shrink-0"
            >
              +{waitingCount}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span className="font-mono text-[11px] text-nz-on-surface-variant/80 tabular-nums">
            {timestamp}
          </span>
          <button
            type="button"
            onClick={onDismiss}
            aria-label={isAr ? 'إغلاق الإشعار' : 'Dismiss notification'}
            className="inline-flex items-center justify-center w-6 h-6 -me-1 rounded-[var(--nz-radius-sm)] text-nz-on-surface-variant hover:text-nz-on-surface hover:bg-nz-surface-high transition-colors"
          >
            <Icon name="close" size={13} />
          </button>
        </div>
      </div>

      {/* Main message content */}
      <div className="px-3.5 pb-3 pt-0.5 flex flex-col gap-1">
        <div className="font-display text-[15px] leading-snug text-nz-on-surface">
          {title}
        </div>
        {bodyLines.length > 0 && (
          <div className="flex flex-col gap-1">
            {bodyLines.map((line, i) => {
              const hasArabic = ARABIC_SCRIPT_RE.test(line);
              return (
                <p
                  key={`${id}-line-${i}`}
                  dir={hasArabic ? 'rtl' : 'ltr'}
                  className={
                    isVerse && hasArabic
                      ? 'font-arabic text-[18px] leading-relaxed text-nz-on-surface/95'
                      : 'font-body text-[12.5px] leading-relaxed text-nz-on-surface-variant'
                  }
                >
                  {line}
                </p>
              );
            })}
          </div>
        )}
        {subtitle && (
          <p className="font-body text-[12px] leading-snug text-nz-on-surface-variant/85">
            {subtitle}
          </p>
        )}

        {/* Compact inline actions */}
        {hasFooterActions && (
          <div className="flex items-center justify-between gap-2 pt-2">
            <div className="flex items-center gap-1.5 flex-wrap">
              {actions?.map((act) => (
                <button
                  key={act.id}
                  type="button"
                  onClick={() => onAction?.(act.id)}
                  className={
                    act.variant === 'secondary'
                      ? 'px-2.5 py-1 rounded-[var(--nz-radius-sm)] bg-nz-surface border border-nz-outline-variant text-nz-on-surface-variant hover:text-nz-on-surface hover:bg-nz-surface-high font-label text-[11.5px] font-medium transition-colors'
                      : 'px-2.5 py-1 rounded-[var(--nz-radius-sm)] bg-nz-primary text-nz-on-primary hover:opacity-90 font-label text-[11.5px] font-semibold transition-opacity'
                  }
                >
                  {act.label}
                </button>
              ))}
              {onUndo && (
                <button
                  type="button"
                  onClick={onUndo}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[var(--nz-radius-sm)] bg-nz-primary/15 border border-nz-primary/35 text-nz-primary hover:bg-nz-primary hover:text-nz-on-primary font-label text-[11.5px] font-semibold transition-colors"
                >
                  <Icon name="undo" size={12} />
                  <span>{undoLabel ?? (isAr ? 'تراجع' : 'Undo')}</span>
                </button>
              )}
            </div>

            {waitingCount >= 2 && onClearQueue && (
              <button
                type="button"
                onClick={onClearQueue}
                className="font-label text-[11px] text-nz-on-surface-variant/75 hover:text-nz-on-surface transition-colors whitespace-nowrap"
              >
                {isAr ? `مسح (${waitingCount})` : `Clear (${waitingCount})`}
              </button>
            )}
          </div>
        )}
      </div>

      {/* Whisper-quiet auto-dismiss countdown hairline (pauses on hover) */}
      <div className="h-[2px] w-full bg-nz-surface-high/60 overflow-hidden">
        <div
          key={`bar-${id}`}
          ref={progressRef}
          className={`h-full w-full nz-popup-progress-bar ${barTone} ${
            paused || phase === 'exiting' ? 'nz-popup-progress-paused' : ''
          }`}
        />
      </div>
    </div>
  );
}
