import { ArrowRight, CheckCircle2, Layers } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useSettingsStore } from '@/application/stores/useSettingsStore';
import type { NavSectionId } from '@/domain/models/navigation';
import { AppIcon } from '@/ui/design-system/AppIcon';

export interface SectionPlaceholderViewProps {
  sectionId: Exclude<NavSectionId, 'settings'>;
  plannedMilestone: string;
  onOpenSettings: () => void;
}

export function SectionPlaceholderView({
  sectionId,
  plannedMilestone,
  onOpenSettings,
}: SectionPlaceholderViewProps) {
  const { t } = useTranslation();
  const settings = useSettingsStore((s) => s.settings);
  const storageDurability = useSettingsStore((s) => s.storageDurability);

  const foundationRows = [
    {
      label: t('sections.foundationItems.languageLabel'),
      value:
        settings.language === 'ar'
          ? t('sections.foundationValues.rtl')
          : t('sections.foundationValues.ltr'),
    },
    {
      label: t('sections.foundationItems.themeLabel'),
      value:
        settings.themeMode === 'dark'
          ? t('sections.foundationValues.dark')
          : t('sections.foundationValues.light'),
    },
    {
      label: t('sections.foundationItems.storageLabel'),
      value: t(`header.storageBadge.${storageDurability.state}`),
    },
    {
      label: t('sections.foundationItems.offlineLabel'),
      value: t('sections.foundationValues.offlineReady'),
    },
  ];

  return (
    <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12">
      {/* Main Module Preview Card */}
      <section className="rounded-[var(--nz-radius-card)] border border-[var(--nz-border-subtle)] bg-[var(--nz-bg-surface)] p-6 shadow-[var(--nz-shadow-sm)] lg:col-span-8">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--nz-border-subtle)] pb-5">
          <div className="flex items-center gap-3.5">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[var(--nz-radius-control)] bg-[var(--nz-accent-soft)] text-[var(--nz-accent-primary)] ring-1 ring-[var(--nz-accent-ring)]">
              <AppIcon icon={Layers} className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-[var(--nz-text-primary)]">
                {t(`sections.${sectionId}.title`)}
              </h2>
              <p className="text-sm text-[var(--nz-text-muted)]">
                {t(`sections.${sectionId}.subtitle`)}
              </p>
            </div>
          </div>

          <span className="inline-flex items-center rounded-[var(--nz-radius-pill)] border border-[var(--nz-border-subtle)] bg-[var(--nz-bg-elevated)] px-3 py-1 text-xs font-semibold text-[var(--nz-accent-primary)]">
            {t('sections.placeholderBadge', { milestone: plannedMilestone })}
          </span>
        </div>

        <p className="mt-5 max-w-prose text-sm leading-relaxed text-[var(--nz-text-secondary)]">
          {t(`sections.${sectionId}.summary`)}
        </p>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-[var(--nz-border-subtle)] pt-4">
          <p className="text-xs text-[var(--nz-text-muted)]">
            {t('sections.placeholderFoundationNote')}
          </p>
          <button
            type="button"
            onClick={onOpenSettings}
            className="nz-pressable inline-flex items-center gap-1.5 rounded-[var(--nz-radius-control)] bg-[var(--nz-accent-primary)] px-4 py-2 text-xs font-semibold text-[var(--nz-accent-contrast)] shadow-[var(--nz-shadow-xs)] hover:bg-[var(--nz-accent-hover)]"
          >
            <span>{t('sections.openSettingsCta')}</span>
            <AppIcon icon={ArrowRight} flipInRtl className="h-3.5 w-3.5" />
          </button>
        </div>
      </section>

      {/* Foundation Status Side Card */}
      <aside className="rounded-[var(--nz-radius-card)] border border-[var(--nz-border-subtle)] bg-[var(--nz-bg-surface)] p-5 shadow-[var(--nz-shadow-sm)] lg:col-span-4">
        <div className="flex items-center gap-2 border-b border-[var(--nz-border-subtle)] pb-3.5">
          <AppIcon
            icon={CheckCircle2}
            className="h-4 w-4 text-[var(--nz-status-success-text)]"
          />
          <h3 className="text-sm font-semibold text-[var(--nz-text-primary)]">
            {t('sections.foundationPanelTitle')}
          </h3>
        </div>

        <dl className="mt-4 space-y-3">
          {foundationRows.map((row) => (
            <div
              key={row.label}
              className="flex items-center justify-between gap-3 rounded-[var(--nz-radius-control)] bg-[var(--nz-bg-card-muted)] px-3 py-2 text-xs"
            >
              <dt className="font-medium text-[var(--nz-text-muted)]">
                {row.label}
              </dt>
              <dd className="font-semibold text-[var(--nz-text-primary)]">
                {row.value}
              </dd>
            </div>
          ))}
        </dl>
      </aside>
    </div>
  );
}
