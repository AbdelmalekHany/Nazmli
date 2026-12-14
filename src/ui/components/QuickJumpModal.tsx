import { useEffect, useMemo, useRef, useState } from 'react';
import { CornerDownLeft, Search, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import {
  PRIMARY_NAV_ITEMS,
  getHubForSection,
  type NavSectionId,
} from '@/domain/models/navigation';
import { AppIcon } from '@/ui/design-system/AppIcon';
import { useExitAnimation } from '@/ui/design-system/useExitAnimation';

export interface QuickJumpModalProps {
  open: boolean;
  activeSection: NavSectionId;
  onClose: () => void;
  onSelectSection: (section: NavSectionId) => void;
}

export function QuickJumpModal({
  open,
  activeSection,
  onClose,
  onSelectSection,
}: QuickJumpModalProps) {
  const { t } = useTranslation();
  const [query, setQuery] = useState('');
  const [highlightedIndex, setHighlightedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const { closing, close } = useExitAnimation(open, onClose);

  const items = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    return PRIMARY_NAV_ITEMS.map((item) => {
      const title =
        item.id === 'settings'
          ? t('settings.title')
          : t(`sections.${item.id}.title`);
      const subtitle =
        item.id === 'settings'
          ? t('settings.subtitle')
          : t(`sections.${item.id}.subtitle`);
      const hubId = getHubForSection(item.id);
      const hubLabel = hubId ? t(`hubs.${hubId}`) : t('nav.groups.system');

      return {
        ...item,
        title,
        subtitle,
        hubLabel,
      };
    }).filter((entry) => {
      if (!normalized) return true;
      return (
        entry.title.toLowerCase().includes(normalized) ||
        entry.subtitle.toLowerCase().includes(normalized) ||
        entry.hubLabel.toLowerCase().includes(normalized) ||
        entry.id.toLowerCase().includes(normalized)
      );
    });
  }, [query, t]);

  useEffect(() => {
    if (!open) return;
    setQuery('');
    setHighlightedIndex(0);
    const frame = window.requestAnimationFrame(() => {
      inputRef.current?.focus();
    });
    return () => window.cancelAnimationFrame(frame);
  }, [open]);

  useEffect(() => {
    if (highlightedIndex >= items.length) {
      setHighlightedIndex(0);
    }
  }, [highlightedIndex, items.length]);

  if (!open) return null;

  const handleChoose = (sectionId: NavSectionId) => {
    onSelectSection(sectionId);
    close();
  };

  const handleKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      close();
      return;
    }
    if (event.key === 'ArrowDown' && items.length > 0) {
      event.preventDefault();
      setHighlightedIndex((prev) => (prev + 1) % items.length);
      return;
    }
    if (event.key === 'ArrowUp' && items.length > 0) {
      event.preventDefault();
      setHighlightedIndex((prev) => (prev - 1 + items.length) % items.length);
      return;
    }
    if (event.key === 'Enter' && items[highlightedIndex]) {
      event.preventDefault();
      handleChoose(items[highlightedIndex].id);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center px-4 pt-[12vh] sm:pt-[15vh]"
      role="dialog"
      aria-modal="true"
      aria-label={t('quickJump.dialogLabel')}
      onKeyDown={handleKeyDown}
    >
      <div
        className={`nz-backdrop-enter fixed inset-0 bg-black/45 backdrop-blur-[2px] ${closing ? 'is-closing' : ''}`}
        onClick={close}
      />

      <div className={`nz-panel-enter relative z-10 w-full max-w-xl overflow-hidden rounded-[var(--nz-radius-card)] border border-[var(--nz-border-strong)] bg-[var(--nz-bg-surface)] shadow-[var(--nz-shadow-md)] ${closing ? 'is-closing' : ''}`}>
        <div className="flex items-center gap-3 border-b border-[var(--nz-border-subtle)] px-4 py-3">
          <AppIcon icon={Search} className="h-4 w-4 shrink-0 text-[var(--nz-accent-primary)]" />
          <input
            ref={inputRef}
            type="search"
            dir="auto"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setHighlightedIndex(0);
            }}
            placeholder={t('quickJump.placeholder')}
            aria-label={t('quickJump.placeholder')}
            className="nz-command-input w-full bg-transparent text-sm text-[var(--nz-text-primary)] placeholder:text-[var(--nz-text-muted)] focus:outline-none"
          />
          <button
            type="button"
            onClick={close}
            aria-label={t('quickJump.close')}
            className="nz-pressable flex h-7 w-7 shrink-0 items-center justify-center rounded-[var(--nz-radius-control)] text-[var(--nz-text-muted)] hover:bg-[var(--nz-bg-elevated)] hover:text-[var(--nz-text-primary)]"
          >
            <AppIcon icon={X} className="h-4 w-4" />
          </button>
        </div>

        <ul
          className="max-h-[52vh] overflow-y-auto p-2"
          role="listbox"
          aria-label={t('quickJump.resultsLabel')}
        >
          {items.length === 0 ? (
            <li className="px-4 py-8 text-center text-sm text-[var(--nz-text-muted)]">
              {t('quickJump.noResults')}
            </li>
          ) : (
            items.map((item, index) => {
              const isHighlighted = index === highlightedIndex;
              const isCurrent = item.id === activeSection;
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    role="option"
                    aria-selected={isHighlighted}
                    onMouseEnter={() => setHighlightedIndex(index)}
                    onClick={() => handleChoose(item.id)}
                    className={`nz-command-option nz-pressable flex w-full items-center justify-between gap-3 rounded-[var(--nz-radius-control)] px-3 py-2.5 text-start ${
                      isHighlighted
                        ? 'bg-[var(--nz-accent-soft)] text-[var(--nz-text-primary)]'
                        : 'text-[var(--nz-text-secondary)] hover:bg-[var(--nz-bg-elevated)]'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold text-[var(--nz-text-primary)]">
                          {item.title}
                        </span>
                        {isCurrent && (
                          <span className="rounded-[var(--nz-radius-pill)] bg-[var(--nz-accent-primary)] px-2 py-0.5 text-[10px] font-semibold text-[var(--nz-accent-contrast)]">
                            {t('quickJump.current')}
                          </span>
                        )}
                      </div>
                      <p className="truncate text-xs text-[var(--nz-text-muted)]">
                        {item.subtitle}
                      </p>
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                      <span className="rounded-[var(--nz-radius-pill)] border border-[var(--nz-border-subtle)] bg-[var(--nz-bg-card-muted)] px-2 py-0.5 text-[11px] font-medium text-[var(--nz-text-muted)]">
                        {item.hubLabel}
                      </span>
                      <span className="hidden font-[var(--nz-font-mono)] text-[10px] text-[var(--nz-text-muted)] sm:inline">
                        {item.id === 'settings'
                          ? '1A'
                          : t('sections.placeholderBadge', {
                              milestone: item.plannedMilestone,
                            })}
                      </span>
                      {isHighlighted && (
                        <AppIcon
                          icon={CornerDownLeft}
                          flipInRtl
                          className="h-3.5 w-3.5 text-[var(--nz-accent-primary)]"
                        />
                      )}
                    </div>
                  </button>
                </li>
              );
            })
          )}
        </ul>

        <div className="flex items-center justify-between border-t border-[var(--nz-border-subtle)] bg-[var(--nz-bg-card-muted)] px-4 py-2 text-[11px] text-[var(--nz-text-muted)]">
          <span>{t('quickJump.hintNavigate')}</span>
          <span className="font-[var(--nz-font-mono)]">Esc</span>
        </div>
      </div>
    </div>
  );
}
