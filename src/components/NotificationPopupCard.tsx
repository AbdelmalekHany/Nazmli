import { useEffect, useRef } from 'react';
import type { NotificationAction, PopupNotificationKind } from '../types/nazmli';
import { Icon } from './Icon';
import { RosetteWatermark } from './RosetteWatermark';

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
  isAr?: boolean;
  actions?: NotificationAction[];
  undoLabel?: string;
  onUndo?: () => void;
  onAction?: (actionId: string) => void;
  onDismiss: () => void;
  onClearQueue?: () => void;
  desktopSurface?: boolean;
  className?: string;
}

const KIND_META: Record<
  PopupNotificationKind,
  { icon: string; en: string; ar: string; tone: 'emerald' | 'gold' | 'neutral' }
> = {
  prayer: { icon: 'mosque', en: 'Prayer', ar: 'الصلاة', tone: 'gold' },
  task: { icon: 'notifications_active', en: 'Task Alarm', ar: 'تنبيه مهمة', tone: 'emerald' },
  'missed-task': { icon: 'clock', en: 'Catch Up', ar: 'استدراك مهمة', tone: 'gold' },
  'habit-nudge': { icon: 'spa', en: 'Habit Check-in', ar: 'متابعة العادات', tone: 'gold' },
  companion: { icon: 'auto_awesome', en: 'Day Companion', ar: 'منظّم اليوم', tone: 'emerald' },
  'focus-complete': { icon: 'check_circle', en: 'Focus Complete', ar: 'انتهاء التركيز', tone: 'emerald' },
  'break-over': { icon: 'coffee', en: 'Break Over', ar: 'انتهاء الاستراحة', tone: 'gold' },
  ayah: { icon: 'menu_book', en: 'Daily Verse', ar: 'آية اليوم', tone: 'emerald' },
  azkar: { icon: 'auto_awesome', en: 'Remembrance', ar: 'أذكار', tone: 'gold' },
  duaa: { icon: 'spa', en: 'Supplication', ar: 'دعاء', tone: 'emerald' },
  'evening-review': { icon: 'calendar_check', en: 'Evening Review', ar: 'المراجعة المسائية', tone: 'emerald' },
  'level-up': { icon: 'trophy', en: 'Level Up', ar: 'ترقية مستوى', tone: 'gold' },
  success: { icon: 'check_circle', en: 'Done', ar: 'تم', tone: 'emerald' },
  warning: { icon: 'warning', en: 'Notice', ar: 'تنبيه', tone: 'gold' },
  info: { icon: 'notifications', en: 'Nazmli', ar: 'نظملي', tone: 'neutral' },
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
  isAr = false,
  actions,
  undoLabel,
  onUndo,
  onAction,
  onDismiss,
  onClearQueue,
  desktopSurface = false,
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
      ? 'border-gold/38'
      : meta.tone === 'emerald'
        ? 'border-nz-primary/35'
        : 'border-nz-outline-variant/85';

  const topHairlineTone =
    meta.tone === 'gold'
      ? 'via-gold/55'
      : meta.tone === 'emerald'
        ? 'via-nz-primary/50'
        : 'via-nz-primary/35';

  const emblemClasses =
    meta.tone === 'gold'
      ? 'bg-gold/12 border-gold/30 text-gold'
      : meta.tone === 'emerald'
        ? 'bg-nz-primary/12 border-nz-primary/30 text-nz-primary'
        : 'bg-nz-surface border-nz-outline-variant/80 text-nz-primary';

  const labelTone =
    meta.tone === 'gold'
      ? 'text-gold'
      : meta.tone === 'emerald'
        ? 'text-nz-primary'
        : 'text-nz-on-surface';

  const rosetteTone = meta.tone === 'gold' ? 'text-gold' : 'text-nz-primary';

  const barTone =
    meta.tone === 'gold'
      ? 'nz-notif-bar-gold'
      : meta.tone === 'emerald'
        ? 'nz-notif-bar-emerald'
        : 'nz-notif-bar-neutral';

  const animClass = phase === 'exiting' ? 'nz-popup-exit' : 'nz-popup-enter';
  const bodyLines = (body ?? '').split('\n').filter(Boolean);
  const isVerse = kind === 'ayah' || kind === 'azkar' || kind === 'duaa';
  const isGenericBrand = kind === 'info' || kind === 'system';
  const hasFooterActions = Boolean((actions && actions.length > 0) || onUndo || (waitingCount >= 2 && onClearQueue));

  const surfaceClasses = desktopSurface
    ? 'bg-nz-surface-low is-desktop-surface'
    : 'bg-nz-surface-low';

  const isCelebratory =
    kind === 'level-up' || kind === 'focus-complete' || kind === 'prayer' || kind === 'success';

  return (
    <div
      role="status"
      aria-live="polite"
      className={`nz-notif-card pointer-events-auto relative w-[372px] max-w-[calc(100vw-2rem)] overflow-hidden rounded-[var(--nz-radius-md)] border ${borderTone} ${surfaceClasses} ${animClass} ${className}`}
    >
      {/* Atmospheric theme wash & geometric rosette signature */}
      <div
        aria-hidden="true"
        data-tone={meta.tone}
        className="nz-notif-ambient pointer-events-none absolute inset-0"
      />
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-x-4 top-0 h-px bg-gradient-to-r from-transparent ${topHairlineTone} to-transparent`}
      />
      <RosetteWatermark
        className={`nz-notif-rosette absolute -bottom-7 -end-7 w-24 h-24 ${rosetteTone}`}
      />

      {/* Header: emblem + category label + unboxed queue count + timestamp + dismiss */}
      <div className="relative z-10 flex items-center justify-between gap-2 px-4 pt-3.5 pb-1.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <span
            className={`w-7 h-7 rounded-[var(--nz-radius)] border flex items-center justify-center shrink-0 ${emblemClasses} ${
              isCelebratory ? 'nz-popup-celebrate' : ''
            }`}
            aria-hidden="true"
          >
            {isGenericBrand ? (
              <img
                src="/assets/nazmli-icon.png"
                alt=""
                className="nz-brand-icon w-4 h-4 object-contain select-none"
              />
            ) : (
              <Icon name={meta.icon} size={14} />
            )}
          </span>
          <div className="flex items-center gap-1.5 min-w-0">
            <span className={`font-label text-[11.5px] font-semibold truncate ${labelTone}`}>
              {isAr ? meta.ar : meta.en}
            </span>
            {waitingCount > 0 && (
              <>
                <span className="text-nz-outline/75 text-[11px]" aria-hidden="true">
                  ·
                </span>
                <span
                  title={isAr ? `${waitingCount} إشعارات في الانتظار` : `${waitingCount} more in queue`}
                  className="font-mono text-[10.5px] text-nz-on-surface-variant tabular-nums shrink-0"
                >
                  {isAr ? `+${waitingCount} بالانتظار` : `+${waitingCount} queued`}
                </span>
              </>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <span className="font-mono text-[11px] text-nz-on-surface-variant/85 tabular-nums">
            {timestamp}
          </span>
          <button
            type="button"
            onClick={onDismiss}
            aria-label={isAr ? 'إغلاق الإشعار' : 'Dismiss notification'}
            className="nz-icon-btn nz-icon-spin inline-flex items-center justify-center w-6 h-6 -me-1 rounded-[var(--nz-radius-sm)] border border-transparent text-nz-on-surface-variant"
          >
            <Icon name="close" size={13} />
          </button>
        </div>
      </div>

      {/* Main message content */}
      <div className="relative z-10 px-4 pb-3.5 pt-0.5 flex flex-col gap-1.5">
        <div className="font-display text-[15px] font-semibold leading-snug tracking-[-0.01em] rtl:tracking-normal text-nz-on-surface">
          {title}
        </div>
        {bodyLines.length > 0 && (
          <div className="flex flex-col gap-1">
            {bodyLines.map((line, i) => {
              const hasArabic = ARABIC_SCRIPT_RE.test(line);
              const prevHasArabic = i > 0 && ARABIC_SCRIPT_RE.test(bodyLines[i - 1]);
              const showBilingualDivider = isVerse && i > 0 && prevHasArabic && !hasArabic;
              return (
                <div key={`${id}-line-${i}`} className="flex flex-col gap-1">
                  {showBilingualDivider && (
                    <div
                      aria-hidden="true"
                      className="h-px my-0.5 bg-gradient-to-r from-transparent via-nz-outline-variant/80 to-transparent"
                    />
                  )}
                  <p
                    dir={hasArabic ? 'rtl' : 'ltr'}
                    className={
                      isVerse && hasArabic
                        ? 'font-arabic text-[18px] leading-[1.75] text-nz-on-surface/95'
                        : 'font-body text-[12.5px] leading-relaxed text-nz-on-surface-variant'
                    }
                  >
                    {line}
                  </p>
                </div>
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
                      ? 'nz-btn-secondary px-2.5 py-1 rounded-[var(--nz-radius-sm)] bg-nz-surface border border-nz-outline-variant text-nz-on-surface-variant font-label text-[11.5px] font-medium'
                      : 'nz-btn-glow px-2.5 py-1 rounded-[var(--nz-radius-sm)] bg-nz-primary text-nz-on-primary font-label text-[11.5px] font-semibold'
                  }
                >
                  {act.label}
                </button>
              ))}
              {onUndo && (
                <button
                  type="button"
                  onClick={onUndo}
                  className="nz-glow-chip inline-flex items-center gap-1 px-2.5 py-1 rounded-[var(--nz-radius-sm)] bg-nz-primary/15 border border-nz-primary/35 text-nz-primary hover:bg-nz-primary hover:text-nz-on-primary font-label text-[11.5px] font-semibold"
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
                className="nz-btn-danger px-2 py-0.5 rounded-[var(--nz-radius-sm)] border border-transparent font-label text-[11px] text-nz-on-surface-variant/85 whitespace-nowrap"
              >
                {isAr ? `مسح (${waitingCount})` : `Clear (${waitingCount})`}
              </button>
            )}
          </div>
        )}
      </div>

      {/* Luminous dual-tone auto-dismiss countdown hairline */}
      <div className="relative z-10 h-[2.5px] w-full bg-nz-surface-high/65 overflow-hidden">
        <div
          key={`bar-${id}`}
          ref={progressRef}
          className={`h-full w-full nz-popup-progress-bar ${barTone} ${
            phase === 'exiting' ? 'nz-popup-progress-paused' : ''
          }`}
        />
      </div>
    </div>
  );
}
