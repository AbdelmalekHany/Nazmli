import { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Database,
  Globe,
  Monitor,
  Moon,
  Download,
  Upload,
  RotateCcw,
  ShieldCheck,
  Sun,
  Type,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useSettingsStore } from '@/application/stores/useSettingsStore';
import type { AppLanguage, TextSize, ThemeMode } from '@/domain/models/settings';
import { AppIcon } from '@/ui/design-system/AppIcon';
import { nazmliDb } from '@/infrastructure/db/nazmliDb';
import { exportNazmliBackup, restoreNazmliBackup, validateNazmliBackup } from '@/infrastructure/db/backupRestore';

export function SettingsView() {
  const { t } = useTranslation();
  const [resetDone, setResetDone] = useState(false);
  const [backupMessage, setBackupMessage] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);

  const settings = useSettingsStore((s) => s.settings);
  const storageDurability = useSettingsStore((s) => s.storageDurability);
  const lastSavedAt = useSettingsStore((s) => s.lastSavedAt);
  const setLanguage = useSettingsStore((s) => s.setLanguage);
  const setThemeMode = useSettingsStore((s) => s.setThemeMode);
  const setTextSize = useSettingsStore((s) => s.setTextSize);
  const setReducedMotion = useSettingsStore((s) => s.setReducedMotion);
  const requestPersistentStorage = useSettingsStore((s) => s.requestPersistentStorage);
  const resetToDefaults = useSettingsStore((s) => s.resetToDefaults);

  const handleExport = async () => {
    try {
      const backup = await exportNazmliBackup(nazmliDb);
      const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = `nazmli-backup-${new Date().toISOString().slice(0, 10)}.json`;
      anchor.click();
      URL.revokeObjectURL(url);
      setBackupMessage({ kind: 'success', text: t('settings.backup.exportSuccess') });
    } catch {
      setBackupMessage({ kind: 'error', text: t('settings.backup.exportError') });
    }
  };

  const handleImport = async (file: File | undefined) => {
    if (!file) return;
    try {
      const parsed = validateNazmliBackup(await file.text());
      if (!parsed.success) {
        setBackupMessage({ kind: 'error', text: t('settings.backup.invalidFile') });
        return;
      }
      if (!window.confirm(t('settings.backup.confirmRestore'))) return;
      await restoreNazmliBackup(nazmliDb, parsed.data);
      setBackupMessage({ kind: 'success', text: t('settings.backup.restoreSuccess') });
    } catch {
      setBackupMessage({ kind: 'error', text: t('settings.backup.restoreError') });
    }
  };

  const handleReset = async () => {
    await resetToDefaults();
    setResetDone(true);
    window.setTimeout(() => setResetDone(false), 3000);
  };

  const themeOptions: {
    value: ThemeMode;
    label: string;
    hint: string;
    icon: typeof Sun;
    swatchCanvas: string;
    swatchCard: string;
    swatchAccent: string;
  }[] = [
    {
      value: 'light',
      label: t('settings.appearance.themeLight'),
      hint: t('settings.appearance.themeLightHint'),
      icon: Sun,
      swatchCanvas: 'bg-[var(--nz-bg-canvas)] border-[var(--nz-border-subtle)]',
      swatchCard: 'bg-[var(--nz-bg-surface)] border-[var(--nz-border-subtle)]',
      swatchAccent: 'bg-[var(--nz-accent-primary)]',
    },
    {
      value: 'dark',
      label: t('settings.appearance.themeDark'),
      hint: t('settings.appearance.themeDarkHint'),
      icon: Moon,
      swatchCanvas: 'bg-[var(--nz-bg-canvas)] border-[var(--nz-border-subtle)]',
      swatchCard: 'bg-[var(--nz-bg-surface)] border-[var(--nz-border-subtle)]',
      swatchAccent: 'bg-[var(--nz-accent-primary)]',
    },
  ];

  const textSizeOptions: { value: TextSize; label: string; sampleSize: string }[] = [
    { value: 'sm', label: t('settings.appearance.textSizes.sm'), sampleSize: 'text-xs' },
    { value: 'md', label: t('settings.appearance.textSizes.md'), sampleSize: 'text-sm' },
    { value: 'lg', label: t('settings.appearance.textSizes.lg'), sampleSize: 'text-base' },
  ];

  const languageOptions: {
    value: AppLanguage;
    label: string;
    hint: string;
    badge: string;
  }[] = [
    {
      value: 'en',
      label: t('settings.language.en'),
      hint: t('settings.language.enHint'),
      badge: 'LTR',
    },
    {
      value: 'ar',
      label: t('settings.language.ar'),
      hint: t('settings.language.arHint'),
      badge: 'RTL',
    },
  ];

  return (
    <div className="space-y-5">
      {/* Compact Active Profile Summary Strip */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-[var(--nz-radius-card)] border border-[var(--nz-border-subtle)] bg-[var(--nz-bg-surface)] px-4 py-3 shadow-[var(--nz-shadow-xs)]">
          <div className="text-[11px] font-semibold tracking-wide text-[var(--nz-text-muted)] uppercase">
            {t('settings.summary.language')}
          </div>
          <div className="mt-1 text-sm font-semibold text-[var(--nz-text-primary)]">
            {t(`settings.language.${settings.language}`)}
          </div>
        </div>

        <div className="rounded-[var(--nz-radius-card)] border border-[var(--nz-border-subtle)] bg-[var(--nz-bg-surface)] px-4 py-3 shadow-[var(--nz-shadow-xs)]">
          <div className="text-[11px] font-semibold tracking-wide text-[var(--nz-text-muted)] uppercase">
            {t('settings.summary.theme')}
          </div>
          <div className="mt-1 text-sm font-semibold text-[var(--nz-text-primary)]">
            {settings.themeMode === 'light'
              ? t('settings.appearance.themeLight')
              : t('settings.appearance.themeDark')}
          </div>
        </div>

        <div className="rounded-[var(--nz-radius-card)] border border-[var(--nz-border-subtle)] bg-[var(--nz-bg-surface)] px-4 py-3 shadow-[var(--nz-shadow-xs)]">
          <div className="text-[11px] font-semibold tracking-wide text-[var(--nz-text-muted)] uppercase">
            {t('settings.summary.textSize')}
          </div>
          <div className="mt-1 text-sm font-semibold text-[var(--nz-text-primary)]">
            {t(`settings.appearance.textSizes.${settings.textSize}`)}
          </div>
        </div>

        <div className="rounded-[var(--nz-radius-card)] border border-[var(--nz-border-subtle)] bg-[var(--nz-bg-surface)] px-4 py-3 shadow-[var(--nz-shadow-xs)]">
          <div className="text-[11px] font-semibold tracking-wide text-[var(--nz-text-muted)] uppercase">
            {t('settings.summary.syncState')}
          </div>
          <div className="mt-1 flex items-center gap-1.5 text-sm font-semibold text-[var(--nz-status-success-text)]">
            <AppIcon icon={CheckCircle2} className="h-3.5 w-3.5 shrink-0" />
            <span>
              {lastSavedAt !== null
                ? t('settings.savedStatus')
                : t(`header.storageBadge.${storageDurability.state}`)}
            </span>
          </div>
        </div>
      </div>

      {/* Main Two-Column Settings Workspace */}
      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12">
        {/* Primary Column: Appearance & Language */}
        <div className="space-y-5 lg:col-span-7">
          {/* Appearance & Accessibility Card */}
          <section className="rounded-[var(--nz-radius-card)] border border-[var(--nz-border-subtle)] bg-[var(--nz-bg-surface)] p-5 shadow-[var(--nz-shadow-sm)] sm:p-6">
            <div className="flex items-start gap-3.5 border-b border-[var(--nz-border-subtle)] pb-4">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[var(--nz-radius-control)] bg-[var(--nz-accent-soft)] text-[var(--nz-accent-primary)]">
                <AppIcon icon={Monitor} className="h-4.5 w-4.5" />
              </div>
              <div>
                <h2 className="text-base font-semibold text-[var(--nz-text-primary)]">
                  {t('settings.appearance.title')}
                </h2>
                <p className="mt-0.5 text-sm text-[var(--nz-text-muted)]">
                  {t('settings.appearance.description')}
                </p>
              </div>
            </div>

            <div className="mt-5 space-y-6">
              {/* Theme Mode with Visual Surface Previews */}
              <div>
                <div className="mb-2.5 text-xs font-semibold tracking-wide text-[var(--nz-text-secondary)] uppercase">
                  {t('settings.appearance.themeLabel')}
                </div>
                <div
                  className="grid grid-cols-1 gap-3 sm:grid-cols-2"
                  role="radiogroup"
                  aria-label={t('settings.appearance.themeLabel')}
                >
                  {themeOptions.map((option) => {
                    const active = settings.themeMode === option.value;
                    return (
                      <button
                        key={option.value}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        onClick={() => void setThemeMode(option.value)}
                        className={`nz-pressable flex flex-col gap-3 rounded-[var(--nz-radius-control)] border p-3.5 text-start ${
                          active
                            ? 'border-[var(--nz-accent-primary)] bg-[var(--nz-accent-soft)] ring-1 ring-[var(--nz-accent-ring)]'
                            : 'border-[var(--nz-border-subtle)] bg-[var(--nz-bg-card-muted)] hover:border-[var(--nz-border-strong)]'
                        }`}
                      >
                        {/* Mini theme surface swatch */}
                        <div
                          aria-hidden="true"
                          className={`flex h-12 w-full items-center gap-2 rounded-lg border p-2 ${option.swatchCanvas}`}
                        >
                          <div className={`h-full w-6 rounded border ${option.swatchCard}`} />
                          <div className={`flex flex-1 flex-col gap-1 rounded border p-1.5 ${option.swatchCard}`}>
                            <div className={`h-1.5 w-8 rounded-full ${option.swatchAccent}`} />
                            <div className="h-1 w-14 rounded-full bg-current opacity-20" />
                          </div>
                        </div>

                        <div className="flex items-center justify-between gap-2">
                          <div>
                            <div
                              className={`flex items-center gap-1.5 text-sm font-semibold ${
                                active
                                  ? 'text-[var(--nz-accent-primary)]'
                                  : 'text-[var(--nz-text-primary)]'
                              }`}
                            >
                              <AppIcon icon={option.icon} className="h-3.5 w-3.5" />
                              <span>{option.label}</span>
                            </div>
                            <div className="mt-0.5 text-xs text-[var(--nz-text-muted)]">
                              {option.hint}
                            </div>
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Text Size */}
              <div>
                <div className="mb-2.5 flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold tracking-wide text-[var(--nz-text-secondary)] uppercase">
                    <AppIcon icon={Type} className="h-3.5 w-3.5 text-[var(--nz-text-muted)]" />
                    <span>{t('settings.appearance.textSizeLabel')}</span>
                  </span>
                  <span className="text-xs text-[var(--nz-text-muted)]">
                    {t('settings.appearance.textSample')}
                  </span>
                </div>
                <div
                  className="grid grid-cols-3 gap-2.5"
                  role="radiogroup"
                  aria-label={t('settings.appearance.textSizeLabel')}
                >
                  {textSizeOptions.map((option) => {
                    const active = settings.textSize === option.value;
                    return (
                      <button
                        key={option.value}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        onClick={() => void setTextSize(option.value)}
                        className={`nz-pressable flex flex-col items-center justify-center gap-1 rounded-[var(--nz-radius-control)] border px-3 py-2.5 text-center ${
                          active
                            ? 'border-[var(--nz-accent-primary)] bg-[var(--nz-accent-soft)] text-[var(--nz-accent-primary)] ring-1 ring-[var(--nz-accent-ring)]'
                            : 'border-[var(--nz-border-subtle)] bg-[var(--nz-bg-card-muted)] text-[var(--nz-text-secondary)] hover:border-[var(--nz-border-strong)] hover:text-[var(--nz-text-primary)]'
                        }`}
                      >
                        <span className={`font-semibold ${option.sampleSize}`}>
                          {option.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Reduced Motion */}
              <div className="flex items-center justify-between gap-4 rounded-[var(--nz-radius-control)] border border-[var(--nz-border-subtle)] bg-[var(--nz-bg-card-muted)] px-4 py-3.5">
                <div>
                  <label
                    htmlFor="reduced-motion-toggle"
                    className="text-sm font-medium text-[var(--nz-text-primary)]"
                  >
                    {t('settings.appearance.reducedMotionLabel')}
                  </label>
                  <p className="mt-0.5 text-xs text-[var(--nz-text-muted)]">
                    {t('settings.appearance.reducedMotionHint')}
                  </p>
                </div>
                <button
                  id="reduced-motion-toggle"
                  type="button"
                  role="switch"
                  aria-checked={settings.reducedMotion}
                  onClick={() => void setReducedMotion(!settings.reducedMotion)}
                  className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors ${
                    settings.reducedMotion
                      ? 'border-[var(--nz-accent-primary)] bg-[var(--nz-accent-primary)]'
                      : 'border-[var(--nz-border-strong)] bg-[var(--nz-bg-elevated)]'
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                      settings.reducedMotion
                        ? 'translate-x-5 rtl:-translate-x-5'
                        : 'translate-x-1 rtl:-translate-x-1'
                    }`}
                  />
                </button>
              </div>
            </div>
          </section>

          {/* Language & RTL Card */}
          <section className="rounded-[var(--nz-radius-card)] border border-[var(--nz-border-subtle)] bg-[var(--nz-bg-surface)] p-5 shadow-[var(--nz-shadow-sm)] sm:p-6">
            <div className="flex items-start gap-3.5 border-b border-[var(--nz-border-subtle)] pb-4">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[var(--nz-radius-control)] bg-[var(--nz-accent-soft)] text-[var(--nz-accent-primary)]">
                <AppIcon icon={Globe} className="h-4.5 w-4.5" />
              </div>
              <div>
                <h2 className="text-base font-semibold text-[var(--nz-text-primary)]">
                  {t('settings.language.title')}
                </h2>
                <p className="mt-0.5 text-sm text-[var(--nz-text-muted)]">
                  {t('settings.language.description')}
                </p>
              </div>
            </div>

            <div className="mt-5">
              <div className="mb-2.5 text-xs font-semibold tracking-wide text-[var(--nz-text-secondary)] uppercase">
                {t('settings.language.label')}
              </div>
              <div
                className="grid grid-cols-1 gap-3 sm:grid-cols-2"
                role="radiogroup"
                aria-label={t('settings.language.label')}
              >
                {languageOptions.map((option) => {
                  const active = settings.language === option.value;
                  return (
                    <button
                      key={option.value}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => void setLanguage(option.value)}
                      className={`nz-pressable flex items-start justify-between gap-3 rounded-[var(--nz-radius-control)] border p-3.5 text-start ${
                        active
                          ? 'border-[var(--nz-accent-primary)] bg-[var(--nz-accent-soft)] ring-1 ring-[var(--nz-accent-ring)]'
                          : 'border-[var(--nz-border-subtle)] bg-[var(--nz-bg-card-muted)] hover:border-[var(--nz-border-strong)]'
                      }`}
                    >
                      <div>
                        <div
                          className={`text-sm font-semibold ${
                            active
                              ? 'text-[var(--nz-accent-primary)]'
                              : 'text-[var(--nz-text-primary)]'
                          }`}
                        >
                          {option.label}
                        </div>
                        <div className="mt-0.5 text-xs text-[var(--nz-text-muted)]">
                          {option.hint}
                        </div>
                      </div>
                      <span
                        className={`rounded-[var(--nz-radius-pill)] px-2 py-0.5 font-[var(--nz-font-mono)] text-[11px] font-semibold ${
                          active
                            ? 'bg-[var(--nz-accent-primary)] text-[var(--nz-accent-contrast)]'
                            : 'bg-[var(--nz-bg-elevated)] text-[var(--nz-text-muted)]'
                        }`}
                      >
                        {option.badge}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </section>
        </div>

        {/* Secondary Column: Storage Durability & Reset */}
        <div className="space-y-5 lg:col-span-5">
          {/* Local Storage Durability & Browser Data Loss Notice */}
          <section className="rounded-[var(--nz-radius-card)] border border-[var(--nz-border-subtle)] bg-[var(--nz-bg-surface)] p-5 shadow-[var(--nz-shadow-sm)] sm:p-6">
            <div className="flex items-start gap-3.5 border-b border-[var(--nz-border-subtle)] pb-4">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[var(--nz-radius-control)] bg-[var(--nz-accent-soft)] text-[var(--nz-accent-primary)]">
                <AppIcon
                  icon={storageDurability.state === 'persisted' ? ShieldCheck : Database}
                  className="h-4.5 w-4.5"
                />
              </div>
              <div>
                <h2 className="text-base font-semibold text-[var(--nz-text-primary)]">
                  {t('settings.storage.title')}
                </h2>
                <p className="mt-0.5 text-sm text-[var(--nz-text-muted)]">
                  {t('settings.storage.description')}
                </p>
              </div>
            </div>

            <div className="mt-5 space-y-4">
              <div className="space-y-3 rounded-[var(--nz-radius-control)] border border-[var(--nz-border-subtle)] bg-[var(--nz-bg-card-muted)] p-4">
                <div className="text-xs font-semibold tracking-wide text-[var(--nz-text-secondary)] uppercase">
                  {t('settings.storage.statusLabel')}
                </div>
                <div className="text-sm leading-relaxed text-[var(--nz-text-primary)]">
                  {t(`settings.storage.statuses.${storageDurability.state}`)}
                </div>
                {storageDurability.state === 'not-persisted' && (
                  <button
                    type="button"
                    onClick={() => void requestPersistentStorage()}
                    className="nz-pressable inline-flex w-full items-center justify-center rounded-[var(--nz-radius-control)] bg-[var(--nz-accent-primary)] px-3.5 py-2 text-xs font-semibold text-[var(--nz-accent-contrast)] hover:bg-[var(--nz-accent-hover)]"
                  >
                    {t('settings.storage.requestPersist')}
                  </button>
                )}
              </div>

              <div className="flex items-start gap-2.5 rounded-[var(--nz-radius-control)] border border-[var(--nz-status-warning-border)] bg-[var(--nz-status-warning-bg)] p-3.5 text-[var(--nz-status-warning-text)]">
                <AppIcon icon={AlertTriangle} className="mt-0.5 h-4 w-4 shrink-0" />
                <div className="space-y-1 text-xs leading-relaxed">
                  <div className="font-semibold">{t('settings.storage.warningTitle')}</div>
                  <p>{t('settings.storage.warningBody')}</p>
                </div>
              </div>
            </div>
          </section>

          {/* Local Persistence Data Management */}
          <section className="rounded-[var(--nz-radius-card)] border border-[var(--nz-border-subtle)] bg-[var(--nz-bg-surface)] p-5 shadow-[var(--nz-shadow-sm)] sm:p-6">
            <div className="space-y-4">
              <div>
                <h2 className="text-base font-semibold text-[var(--nz-text-primary)]">{t('settings.backup.title')}</h2>
                <p className="mt-1 text-sm text-[var(--nz-text-muted)]">{t('settings.backup.description')}</p>
              </div>
              <div className="flex flex-wrap gap-2 border-t border-[var(--nz-border-subtle)] pt-4">
                <button type="button" onClick={() => void handleExport()} className="nz-pressable inline-flex items-center gap-2 rounded-[var(--nz-radius-control)] border border-[var(--nz-border-strong)] px-3.5 py-2 text-sm font-medium"><AppIcon icon={Download} className="h-4 w-4" />{t('settings.backup.export')}</button>
                <label className="nz-pressable inline-flex cursor-pointer items-center gap-2 rounded-[var(--nz-radius-control)] border border-[var(--nz-border-strong)] px-3.5 py-2 text-sm font-medium"><AppIcon icon={Upload} className="h-4 w-4" />{t('settings.backup.import')}<input aria-label={t('settings.backup.import')} type="file" accept="application/json,.json" className="hidden" onChange={e => void handleImport(e.target.files?.[0])} /></label>
              </div>
              {backupMessage && <p role={backupMessage.kind === 'error' ? 'alert' : 'status'} className={`text-xs font-medium ${backupMessage.kind === 'error' ? 'text-[var(--nz-status-danger-text)]' : 'text-[var(--nz-status-success-text)]'}`}>{backupMessage.text}</p>}
            </div>
          </section>

          {/* Reset Preferences */}
          <section className="rounded-[var(--nz-radius-card)] border border-[var(--nz-border-subtle)] bg-[var(--nz-bg-surface)] p-5 shadow-[var(--nz-shadow-sm)] sm:p-6">
            <div className="space-y-4">
              <div className="space-y-1">
                <h2 className="text-base font-semibold text-[var(--nz-text-primary)]">
                  {t('settings.reset.title')}
                </h2>
                <p className="text-sm text-[var(--nz-text-muted)]">
                  {t('settings.reset.description')}
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--nz-border-subtle)] pt-4">
                <button
                  type="button"
                  onClick={() => void handleReset()}
                  className="nz-pressable inline-flex items-center gap-2 rounded-[var(--nz-radius-control)] border border-[var(--nz-border-strong)] bg-[var(--nz-bg-card-muted)] px-3.5 py-2 text-sm font-medium text-[var(--nz-text-primary)] hover:bg-[var(--nz-bg-elevated)]"
                >
                  <AppIcon icon={RotateCcw} className="h-4 w-4" />
                  <span>{t('settings.reset.button')}</span>
                </button>
                {resetDone && (
                  <span className="text-xs font-medium text-[var(--nz-status-success-text)]">
                    {t('settings.reset.confirmHint')}
                  </span>
                )}
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
