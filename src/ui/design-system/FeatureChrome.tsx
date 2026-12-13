import { useCallback, useEffect, useId, useRef, useState } from 'react';
import type { CSSProperties, KeyboardEvent, ReactNode, RefObject } from 'react';
import type { LucideIcon } from 'lucide-react';
import { createPortal } from 'react-dom';
import { CalendarDays, Check, ChevronDown, ChevronLeft, ChevronRight, Clock3, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useExitAnimation } from '@/ui/design-system/useExitAnimation';

export function FeatureHeading({
  icon: Icon,
  title,
  description,
  children,
}: {
  icon: LucideIcon;
  title: string;
  description: string;
  children?: ReactNode;
}) {
  return (
    <div className="nz-feature-heading flex flex-wrap items-center justify-between gap-5">
      <div className="flex min-w-0 items-center gap-4">
        <span className="nz-feature-icon flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-[var(--nz-accent-soft)] text-[var(--nz-accent-primary)] shadow-[var(--nz-shadow-xs)]">
          <Icon className="h-6 w-6" strokeWidth={1.8} />
        </span>
        <div className="min-w-0">
          <h2 className="truncate font-[var(--nz-font-display)] font-bold text-[var(--nz-text-primary)]">
            {title}
          </h2>
          <p className="mt-1 max-w-2xl text-sm text-[var(--nz-text-muted)]">
            {description}
          </p>
        </div>
      </div>
      {children}
    </div>
  );
}

export function FormField({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <label className="block space-y-2 text-xs font-semibold text-[var(--nz-text-secondary)]">
      {label}
      {children}
    </label>
  );
}

type SelectOption = { value: string; label: string };

function usePopover(open: boolean, trigger: RefObject<HTMLElement | null>, panel: RefObject<HTMLElement | null>, close: () => void) {
  const [style, setStyle] = useState<CSSProperties>({});
  const closeRef = useRef(close);
  useEffect(() => {
    closeRef.current = close;
  }, [close]);

  useEffect(() => {
    if (!open) return;
    const position = () => {
      const anchor = trigger.current;
      if (!anchor) return;
      const rect = anchor.getBoundingClientRect();
      const width = Math.min(Math.max(rect.width, 240), window.innerWidth - 24);
      const height = panel.current?.getBoundingClientRect().height ?? 320;
      const below = window.innerHeight - rect.bottom - 12;
      const above = rect.top - 12;
      const placeAbove = below < Math.min(height, 260) && above > below;
      const rightToLeft = document.documentElement.dir === 'rtl';
      const left = rightToLeft ? rect.right - width : rect.left;
      setStyle({
        position: 'fixed',
        zIndex: 80,
        width,
        left: Math.max(12, Math.min(left, window.innerWidth - width - 12)),
        top: placeAbove ? Math.max(12, rect.top - Math.min(height, above) - 6) : Math.min(rect.bottom + 6, window.innerHeight - 12),
        maxHeight: Math.max(120, (placeAbove ? above : below) - 8),
      });
    };
    position();
    window.addEventListener('resize', position);
    window.addEventListener('scroll', position, true);
    const dismiss = (event: PointerEvent) => {
      const target = event.target as Node;
      if (!trigger.current?.contains(target) && !panel.current?.contains(target)) closeRef.current();
    };
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Escape') closeRef.current();
    };
    document.addEventListener('pointerdown', dismiss);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('resize', position);
      window.removeEventListener('scroll', position, true);
      document.removeEventListener('pointerdown', dismiss);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open, trigger, panel]);

  return style;
}

function PopoverPanel({ children, className = '', style, panelRef, id, role = 'listbox', ariaLabel, closing = false }: {
  children: ReactNode;
  className?: string;
  style: CSSProperties;
  panelRef: RefObject<HTMLDivElement | null>;
  id: string;
  role?: 'listbox' | 'dialog';
  ariaLabel?: string;
  closing?: boolean;
}) {
  return createPortal(
    <div ref={panelRef} id={id} role={role} aria-label={ariaLabel} style={style} className={`nz-popover-panel ${closing ? 'is-closing' : ''} ${className}`}>
      {children}
    </div>,
    document.body,
  );
}

export function CustomSelect({
  value,
  options,
  onChange,
  ariaLabel,
  className = '',
  disabled = false,
}: {
  value: string;
  options: SelectOption[];
  onChange: (value: string) => void;
  ariaLabel: string;
  className?: string;
  disabled?: boolean;
}) {
  const { t } = useTranslation();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const id = useId();
  const [open, setOpen] = useState(false);
  const { closing, close } = useExitAnimation(open, () => setOpen(false));
  const [active, setActive] = useState(Math.max(0, options.findIndex((option) => option.value === value)));
  const typeahead = useRef('');
  const typeaheadTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const selected = options.find((option) => option.value === value);
  const style = usePopover(open, triggerRef, panelRef, close);

  useEffect(() => {
    if (!open) return;
    const option = panelRef.current?.querySelector<HTMLElement>('[data-active="true"]');
    option?.focus();
  }, [open]);

  const choose = (index: number) => {
    const option = options[index];
    if (option) onChange(option.value);
    close();
    triggerRef.current?.focus();
  };
  const handleKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      const direction = event.key === 'ArrowDown' ? 1 : -1;
      if (!open) {
        setActive(Math.max(0, options.findIndex((option) => option.value === value)));
        setOpen(true);
      } else {
        setActive((current) => (current + direction + options.length) % options.length);
      }
    } else if (event.key === 'Home' || event.key === 'End') {
      event.preventDefault();
      setActive(event.key === 'Home' ? 0 : options.length - 1);
    } else if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      if (open) choose(active);
      else setOpen(true);
    } else if (event.key === 'Escape') {
      event.stopPropagation();
      close();
      triggerRef.current?.focus();
    } else if (event.key.length === 1 && event.key.trim()) {
      typeahead.current += event.key.toLocaleLowerCase();
      if (typeaheadTimer.current) clearTimeout(typeaheadTimer.current);
      typeaheadTimer.current = setTimeout(() => { typeahead.current = ''; }, 600);
      const found = options.findIndex((option) => option.label.toLocaleLowerCase().startsWith(typeahead.current));
      if (found >= 0) {
        setActive(found);
        if (!open) setOpen(true);
      }
    }
  };

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        aria-label={ariaLabel}
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        onClick={() => {
          setActive(Math.max(0, options.findIndex((option) => option.value === value)));
          if (open) close();
          else setOpen(true);
        }}
        onKeyDown={handleKeyDown}
        className={`nz-select-trigger ${className}`}
      >
        <span className="truncate">{selected?.label ?? value}</span>
        <ChevronDown className={`h-4 w-4 shrink-0 text-[var(--nz-text-muted)] transition-transform duration-150 ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <PopoverPanel id={id} panelRef={panelRef} style={style} ariaLabel={ariaLabel} closing={closing} className="max-h-72 overflow-y-auto p-1.5">
          {options.map((option, index) => (
            <button
              key={option.value}
              type="button"
              role="option"
              aria-selected={value === option.value}
              data-active={active === index}
              onMouseMove={() => setActive(index)}
              onClick={() => choose(index)}
              onKeyDown={handleKeyDown}
              className={`nz-select-option flex w-full items-center gap-2 rounded-xl px-3 py-2.5 text-start text-sm ${active === index ? 'is-active' : ''}`}
            >
              <span className="min-w-0 flex-1 truncate">{option.label}</span>
              {value === option.value && <Check className="h-4 w-4 shrink-0 text-[var(--nz-accent-primary)]" />}
            </button>
          ))}
          {options.length === 0 && <p className="px-3 py-4 text-center text-sm text-[var(--nz-text-muted)]">{t('controls.noOptions')}</p>}
        </PopoverPanel>
      )}
    </>
  );
}

function parseDate(value: string) {
  const [year, month, day] = value.split('-').map(Number);
  return year && month && day ? new Date(year, month - 1, day) : new Date();
}

function dateValue(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

export function DatePicker({ value, onChange, ariaLabel, className = '' }: {
  value: string;
  onChange: (value: string) => void;
  ariaLabel: string;
  className?: string;
}) {
  const { t, i18n } = useTranslation();
  const locale = i18n.language.startsWith('ar') ? 'ar' : 'en';
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const id = useId();
  const [open, setOpen] = useState(false);
  const { closing, close } = useExitAnimation(open, () => setOpen(false));
  const [month, setMonth] = useState(() => {
    const date = parseDate(value);
    return new Date(date.getFullYear(), date.getMonth(), 1);
  });
  const [activeDate, setActiveDate] = useState(() => parseDate(value));
  const style = usePopover(open, triggerRef, panelRef, close);
  const monthLabel = month.toLocaleDateString(locale, { month: 'long', year: 'numeric' });
  const firstOffset = (month.getDay() + 6) % 7;
  const gridStart = new Date(month.getFullYear(), month.getMonth(), 1 - firstOffset);
  const dates = Array.from({ length: 42 }, (_, index) => {
    const date = new Date(gridStart);
    date.setDate(gridStart.getDate() + index);
    return date;
  });
  const weekdays = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(2024, 0, index + 1);
    return date.toLocaleDateString(locale, { weekday: 'short' });
  });
  const formattedValue = value
    ? parseDate(value).toLocaleDateString(locale, { year: 'numeric', month: 'short', day: 'numeric' })
    : '';
  const focusDate = (date: Date) => {
    setActiveDate(date);
    setMonth(new Date(date.getFullYear(), date.getMonth(), 1));
  };

  useEffect(() => {
    if (!open) return;
    panelRef.current?.querySelector<HTMLElement>('[data-active="true"]')?.focus();
  }, [open, month]);

  const moveFocus = (event: KeyboardEvent<HTMLButtonElement>, date: Date) => {
    const rtl = document.documentElement.dir === 'rtl';
    const next = new Date(date);
    if (event.key === 'ArrowLeft') next.setDate(next.getDate() + (rtl ? 1 : -1));
    else if (event.key === 'ArrowRight') next.setDate(next.getDate() + (rtl ? -1 : 1));
    else if (event.key === 'ArrowUp') next.setDate(next.getDate() - 7);
    else if (event.key === 'ArrowDown') next.setDate(next.getDate() + 7);
    else if (event.key === 'Home') next.setDate(next.getDate() - ((next.getDay() + 6) % 7));
    else if (event.key === 'End') next.setDate(next.getDate() + (6 - ((next.getDay() + 6) % 7)));
    else if (event.key === 'PageUp') next.setMonth(next.getMonth() - 1);
    else if (event.key === 'PageDown') next.setMonth(next.getMonth() + 1);
    else if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      onChange(dateValue(date));
      close();
      triggerRef.current?.focus();
      return;
    } else if (event.key === 'Escape') {
      close();
      triggerRef.current?.focus();
      return;
    } else return;
    event.preventDefault();
    focusDate(next);
  };

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        aria-label={ariaLabel}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        onClick={() => {
          const date = parseDate(value);
          focusDate(date);
          if (open) close();
          else setOpen(true);
        }}
        onKeyDown={(event) => {
          if (event.key === 'Escape' && open) {
            event.stopPropagation();
            close();
          }
        }}
        className={`nz-picker-trigger ${className}`}
      >
        <span className="min-w-0 flex-1 truncate text-start">{formattedValue || t('controls.chooseDate')}</span>
        <CalendarDays className="h-4 w-4 shrink-0 text-[var(--nz-accent-primary)]" />
      </button>
      {open && (
        <PopoverPanel id={id} panelRef={panelRef} style={style} ariaLabel={ariaLabel} closing={closing} className="p-3.5" role="dialog">
          <div className="mb-3 flex items-center justify-between gap-2">
            <button type="button" aria-label={t('controls.previousMonth')} onClick={() => setMonth((current) => new Date(current.getFullYear(), current.getMonth() - 1, 1))} className="nz-calendar-nav"><ChevronLeft className="h-4 w-4 rtl:rotate-180" /></button>
            <p className="text-sm font-bold text-[var(--nz-text-primary)]">{monthLabel}</p>
            <button type="button" aria-label={t('controls.nextMonth')} onClick={() => setMonth((current) => new Date(current.getFullYear(), current.getMonth() + 1, 1))} className="nz-calendar-nav"><ChevronRight className="h-4 w-4 rtl:rotate-180" /></button>
          </div>
          <div className="grid grid-cols-7 gap-1" role="grid" aria-label={monthLabel}>
            {weekdays.map((day, index) => <span key={`${day}-${index}`} role="columnheader" className="py-1 text-center text-[10px] font-bold text-[var(--nz-text-muted)]">{day}</span>)}
            {dates.map((date) => {
              const key = dateValue(date);
              const inMonth = date.getMonth() === month.getMonth();
              const active = key === dateValue(activeDate);
              return (
                <button
                  key={key}
                  type="button"
                  role="gridcell"
                  aria-label={date.toLocaleDateString(locale, { dateStyle: 'full' })}
                  aria-pressed={value === key}
                  data-active={active}
                  onClick={() => { onChange(key); close(); triggerRef.current?.focus(); }}
                  onKeyDown={(event) => moveFocus(event, date)}
                  className={`nz-calendar-day ${inMonth ? '' : 'is-outside'} ${value === key ? 'is-selected' : ''} ${active && !value ? 'is-active' : ''}`}
                >
                  {new Intl.NumberFormat(locale, { useGrouping: false }).format(date.getDate())}
                </button>
              );
            })}
          </div>
          <div className="mt-3 flex items-center justify-between border-t border-[var(--nz-border-subtle)] pt-3">
            <button type="button" onClick={() => { onChange(''); close(); triggerRef.current?.focus(); }} className="text-xs font-semibold text-[var(--nz-text-muted)] hover:text-[var(--nz-text-primary)]">{t('controls.clear')}</button>
            <button type="button" onClick={() => { const today = new Date(); onChange(dateValue(today)); close(); triggerRef.current?.focus(); }} className="rounded-lg bg-[var(--nz-accent-soft)] px-3 py-1.5 text-xs font-bold text-[var(--nz-accent-primary)] hover:bg-[var(--nz-accent-ring)]">{t('controls.today')}</button>
          </div>
        </PopoverPanel>
      )}
    </>
  );
}

export function TimePicker({ value, onChange, ariaLabel, className = '' }: {
  value: string;
  onChange: (value: string) => void;
  ariaLabel: string;
  className?: string;
}) {
  const { t, i18n } = useTranslation();
  const locale = i18n.language.startsWith('ar') ? 'ar' : 'en';
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const id = useId();
  const [open, setOpen] = useState(false);
  const { closing, close } = useExitAnimation(open, () => setOpen(false));
  const [draft, setDraft] = useState(value || '09:00');
  const style = usePopover(open, triggerRef, panelRef, close);
  const [hour = '09', minute = '00'] = draft.split(':');
  const hours = Array.from({ length: 24 }, (_, index) => ({ value: String(index).padStart(2, '0'), label: new Intl.NumberFormat(locale, { minimumIntegerDigits: 2, useGrouping: false }).format(index) }));
  const minutes = Array.from({ length: 60 }, (_, index) => ({ value: String(index).padStart(2, '0'), label: new Intl.NumberFormat(locale, { minimumIntegerDigits: 2, useGrouping: false }).format(index) }));
  const formatted = value ? new Date(2000, 0, 1, Number(value.slice(0, 2)), Number(value.slice(3, 5))).toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }) : '';
  const update = (nextHour: string, nextMinute: string) => {
    const next = `${nextHour}:${nextMinute}`;
    setDraft(next);
    onChange(next);
  };

  useEffect(() => {
    if (open) setDraft(value || '09:00');
  }, [open, value]);

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        aria-label={ariaLabel}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        onClick={() => {
          if (open) close();
          else setOpen(true);
        }}
        onKeyDown={(event) => {
          if (event.key === 'Escape' && open) {
            event.stopPropagation();
            close();
          }
        }}
        className={`nz-picker-trigger ${className}`}
      >
        <span className="min-w-0 flex-1 truncate text-start">{formatted || t('controls.chooseTime')}</span>
        <Clock3 className="h-4 w-4 shrink-0 text-[var(--nz-accent-primary)]" />
      </button>
      {open && (
        <PopoverPanel id={id} panelRef={panelRef} style={style} ariaLabel={ariaLabel} closing={closing} className="p-4" role="dialog">
          <div className="grid grid-cols-2 gap-3">
            <FormField label={t('controls.hour')}>
              <CustomSelect ariaLabel={t('controls.hour')} value={hour} options={hours} onChange={(next) => update(next, minute)} className="w-full" />
            </FormField>
            <FormField label={t('controls.minute')}>
              <CustomSelect ariaLabel={t('controls.minute')} value={minute} options={minutes} onChange={(next) => update(hour, next)} className="w-full" />
            </FormField>
          </div>
          <div className="mt-4 flex items-center justify-between border-t border-[var(--nz-border-subtle)] pt-3">
            <button type="button" onClick={() => { onChange(''); close(); triggerRef.current?.focus(); }} className="text-xs font-semibold text-[var(--nz-text-muted)] hover:text-[var(--nz-text-primary)]">{t('controls.clear')}</button>
            <button type="button" onClick={() => { onChange(draft); close(); triggerRef.current?.focus(); }} className="rounded-lg bg-[var(--nz-accent-primary)] px-3 py-1.5 text-xs font-bold text-[var(--nz-on-accent)] hover:bg-[var(--nz-accent-hover)]">{t('controls.done')}</button>
          </div>
        </PopoverPanel>
      )}
    </>
  );
}

export function DateTimePicker({ value, onChange, ariaLabel, className = '' }: {
  value: string;
  onChange: (value: string) => void;
  ariaLabel: string;
  className?: string;
}) {
  const { t } = useTranslation();
  const [date, setDate] = useState(value.slice(0, 10));
  const [time, setTime] = useState(value.slice(11, 16));
  useEffect(() => {
    setDate(value.slice(0, 10));
    setTime(value.slice(11, 16));
  }, [value]);
  const setDateValue = (nextDate: string) => {
    setDate(nextDate);
    if (nextDate) {
      const nextTime = time || '09:00';
      setTime(nextTime);
      onChange(`${nextDate}T${nextTime}`);
    } else onChange('');
  };
  const setTimeValue = (nextTime: string) => {
    setTime(nextTime);
    if (nextTime && date) onChange(`${date}T${nextTime}`);
    else if (!nextTime) onChange('');
  };
  return (
    <div className={`grid grid-cols-2 gap-2 ${className}`}>
      <DatePicker value={date} onChange={setDateValue} ariaLabel={`${ariaLabel} ${t('controls.date')}`} />
      <TimePicker value={time} onChange={setTimeValue} ariaLabel={`${ariaLabel} ${t('controls.time')}`} />
    </div>
  );
}

export function DialogFrame({
  icon: Icon,
  title,
  description,
  closeLabel,
  onClose,
  children,
  size = 'max-w-xl',
  closeRef,
}: {
  icon: LucideIcon;
  title: string;
  description?: string;
  closeLabel: string;
  onClose: () => void;
  children: ReactNode;
  size?: string;
  closeRef?: { current: () => void };
}) {
  const [closing, setClosing] = useState(false);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const requestClose = useCallback(() => {
    if (closing) return;
    setClosing(true);
    closeTimer.current = setTimeout(onClose, 160);
  }, [closing, onClose]);
  useEffect(() => () => {
    if (closeTimer.current) clearTimeout(closeTimer.current);
  }, []);
  useEffect(() => {
    if (!closeRef) return;
    closeRef.current = requestClose;
    return () => { closeRef.current = () => {}; };
  }, [closeRef, requestClose]);

  return createPortal(
    <div
      className={`nz-dialog-backdrop fixed inset-0 z-50 flex items-center justify-center p-4 ${closing ? 'is-closing' : ''}`}
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onKeyDown={(event) => {
        if (event.key === 'Escape') {
          event.stopPropagation();
          requestClose();
        }
      }}
    >
      <div className={`nz-dialog-panel w-full ${size} ${closing ? 'is-closing' : ''}`}>
        <header className="flex items-start justify-between gap-4 border-b border-[var(--nz-border-subtle)] px-6 py-5 sm:px-7">
          <div className="flex min-w-0 items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--nz-accent-soft)] text-[var(--nz-accent-primary)]">
              <Icon className="h-5 w-5" />
            </span>
            <div className="min-w-0 pt-0.5">
              <h2 className="text-lg font-bold text-[var(--nz-text-primary)]">
                {title}
              </h2>
              {description && (
                <p className="mt-1 text-sm text-[var(--nz-text-muted)]">
                  {description}
                </p>
              )}
            </div>
          </div>
          <button
            type="button"
            aria-label={closeLabel}
            onClick={requestClose}
            className="nz-icon-button flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-[var(--nz-text-muted)] hover:bg-[var(--nz-bg-elevated)] hover:text-[var(--nz-text-primary)]"
          >
            <X className="h-4 w-4" />
          </button>
        </header>
        {children}
      </div>
    </div>,
    document.body,
  );
}
