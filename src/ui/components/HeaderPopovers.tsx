import { useEffect } from 'react';
import {
  ArrowRight,
  Bell,
  CheckSquare,
  Flame,
  Sparkles,
  Timer,
  X,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { NavSectionId } from '@/domain/models/navigation';
import { AppIcon } from '@/ui/design-system/AppIcon';
import { useExitAnimation } from '@/ui/design-system/useExitAnimation';

export interface QuickAddModalProps {
  open: boolean;
  onClose: () => void;
  onNavigate: (section: NavSectionId) => void;
}

export function QuickAddModal({ open, onClose, onNavigate }: QuickAddModalProps) {
  const { t } = useTranslation();
  const { closing, close } = useExitAnimation(open, onClose);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, close]);

  if (!open) return null;

  const actions: {
    section: NavSectionId;
    milestone: string;
    icon: typeof CheckSquare;
    labelKey: string;
    hintKey: string;
  }[] = [
    {
      section: 'tasks',
      milestone: '1B',
      icon: CheckSquare,
      labelKey: 'quickAdd.actions.task',
      hintKey: 'quickAdd.actions.taskHint',
    },
    {
      section: 'planner',
      milestone: '1C',
      icon: Sparkles,
      labelKey: 'quickAdd.actions.nlPlan',
      hintKey: 'quickAdd.actions.nlPlanHint',
    },
    {
      section: 'focus',
      milestone: '1D',
      icon: Timer,
      labelKey: 'quickAdd.actions.focus',
      hintKey: 'quickAdd.actions.focusHint',
    },
    {
      section: 'habits',
      milestone: '1D',
      icon: Flame,
      labelKey: 'quickAdd.actions.habit',
      hintKey: 'quickAdd.actions.habitHint',
    },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center px-4 pt-[12vh]"
      role="dialog"
      aria-modal="true"
      aria-label={t('quickAdd.title')}
    >
      <div
        className={`nz-backdrop-enter fixed inset-0 bg-black/45 backdrop-blur-[2px] ${closing ? 'is-closing' : ''}`}
        onClick={close}
      />
      <div className={`nz-panel-enter relative z-10 w-full max-w-md overflow-hidden rounded-[var(--nz-radius-card)] border border-[var(--nz-border-strong)] bg-[var(--nz-bg-surface)] shadow-[var(--nz-shadow-md)] ${closing ? 'is-closing' : ''}`}>
        <div className="flex items-center justify-between border-b border-[var(--nz-border-subtle)] px-5 py-4">
          <div>
            <h2 className="text-base font-semibold text-[var(--nz-text-primary)]">
              {t('quickAdd.title')}
            </h2>
            <p className="mt-0.5 text-xs text-[var(--nz-text-muted)]">
              {t('quickAdd.subtitle')}
            </p>
          </div>
          <button
            type="button"
            onClick={close}
            aria-label={t('quickAdd.close')}
            className="nz-pressable flex h-8 w-8 items-center justify-center rounded-[var(--nz-radius-control)] text-[var(--nz-text-muted)] hover:bg-[var(--nz-bg-elevated)] hover:text-[var(--nz-text-primary)]"
          >
            <AppIcon icon={X} className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-2 p-4">
          {actions.map((action) => (
            <button
              key={action.section}
              type="button"
              onClick={() => {
                onNavigate(action.section);
                close();
              }}
              className="nz-pressable flex w-full items-center justify-between gap-3 rounded-[var(--nz-radius-control)] border border-[var(--nz-border-subtle)] bg-[var(--nz-bg-card-muted)] px-3.5 py-3 text-start hover:border-[var(--nz-border-strong)] hover:bg-[var(--nz-bg-elevated)]"
            >
              <div className="flex items-center gap-3">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[var(--nz-radius-control)] bg-[var(--nz-accent-soft)] text-[var(--nz-accent-primary)]">
                  <AppIcon icon={action.icon} className="h-4 w-4" />
                </div>
                <div>
                  <div className="text-sm font-semibold text-[var(--nz-text-primary)]">
                    {t(action.labelKey)}
                  </div>
                  <div className="text-xs text-[var(--nz-text-muted)]">
                    {t(action.hintKey)}
                  </div>
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <span className="rounded-[var(--nz-radius-pill)] bg-[var(--nz-bg-surface)] px-2 py-0.5 text-[10px] font-semibold text-[var(--nz-accent-primary)]">
                  {t('sections.placeholderBadge', { milestone: action.milestone })}
                </span>
                <AppIcon
                  icon={ArrowRight}
                  flipInRtl
                  className="h-3.5 w-3.5 text-[var(--nz-text-muted)]"
                />
              </div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

export interface NotificationDrawerProps {
  open: boolean;
  onClose: () => void;
}

export function NotificationDrawer({ open, onClose }: NotificationDrawerProps) {
  const { t } = useTranslation();
  const { closing, close } = useExitAnimation(open, onClose);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, close]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label={t('notifications.title')}
    >
      <div
        className={`nz-backdrop-enter fixed inset-0 bg-black/40 backdrop-blur-[1px] ${closing ? 'is-closing' : ''}`}
        onClick={close}
      />
      <aside className={`nz-drawer-enter relative z-10 flex h-full w-96 max-w-[90vw] flex-col border-s border-[var(--nz-border-subtle)] bg-[var(--nz-bg-surface)] shadow-[var(--nz-shadow-md)] ${closing ? 'is-closing' : ''}`}>
        <div className="flex items-center justify-between border-b border-[var(--nz-border-subtle)] px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-[var(--nz-radius-control)] bg-[var(--nz-accent-soft)] text-[var(--nz-accent-primary)]">
              <AppIcon icon={Bell} className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-[var(--nz-text-primary)]">
                {t('notifications.title')}
              </h2>
              <p className="text-xs text-[var(--nz-text-muted)]">
                {t('notifications.subtitle')}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={close}
            aria-label={t('notifications.close')}
            className="nz-pressable flex h-8 w-8 items-center justify-center rounded-[var(--nz-radius-control)] text-[var(--nz-text-muted)] hover:bg-[var(--nz-bg-elevated)] hover:text-[var(--nz-text-primary)]"
          >
            <AppIcon icon={X} className="h-4 w-4" />
          </button>
        </div>

        <div className="flex flex-1 flex-col items-center justify-center p-6 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[var(--nz-bg-elevated)] text-[var(--nz-text-muted)]">
            <AppIcon icon={Bell} className="h-5 w-5" />
          </div>
          <h3 className="mt-4 text-sm font-semibold text-[var(--nz-text-primary)]">
            {t('notifications.emptyTitle')}
          </h3>
          <p className="mt-1.5 max-w-xs text-xs leading-relaxed text-[var(--nz-text-muted)]">
            {t('notifications.emptyBody')}
          </p>
          <span className="mt-4 rounded-[var(--nz-radius-pill)] border border-[var(--nz-border-subtle)] bg-[var(--nz-bg-card-muted)] px-3 py-1 text-[11px] font-semibold text-[var(--nz-accent-primary)]">
            {t('sections.placeholderBadge', { milestone: '4' })}
          </span>
        </div>
      </aside>
    </div>
  );
}
