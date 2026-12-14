import { useTranslation } from 'react-i18next';

interface NazmliBrandProps {
  compact?: boolean;
}

export function NazmliBrand({ compact = false }: NazmliBrandProps) {
  const { t } = useTranslation();

  return (
    <span className="nz-brand flex min-w-0 items-center gap-2.5">
      <span className="nz-brand-mark shadow-[var(--nz-glow-accent)]">
        <img
          src="/nazmli-logo-mark.svg"
          alt=""
          aria-hidden="true"
          className="h-[38px] w-[38px]"
        />
      </span>
      {!compact && (
        <span className="hidden items-baseline gap-1.5 sm:inline-flex">
          <span className="font-[var(--nz-font-display)] text-sm font-bold text-[var(--nz-text-primary)]">
            {t('app.name')}
          </span>
          <span className="text-xs text-[var(--nz-text-muted)]">
            {t('app.nativeName')}
          </span>
        </span>
      )}
    </span>
  );
}
