import { type CSSProperties, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNazmli } from '../context/NazmliContext';
import { Icon } from './Icon';

function toISODate(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function fromISODate(value: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return null;
  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  if (
    Number.isNaN(date.getTime()) ||
    date.getFullYear() !== Number(match[1]) ||
    date.getMonth() !== Number(match[2]) - 1 ||
    date.getDate() !== Number(match[3])
  ) {
    return null;
  }
  return date;
}

function formatDate(date: Date, isAr: boolean): string {
  return new Intl.DateTimeFormat(isAr ? 'ar' : 'en', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(date);
}

function hijriMonth(date: Date, isAr: boolean): string {
  try {
    return new Intl.DateTimeFormat(isAr ? 'ar-SA-u-ca-islamic' : 'en-u-ca-islamic', {
      month: 'long',
      year: 'numeric',
    }).format(date);
  } catch {
    return '';
  }
}

function ModalFrame({
  title,
  subtitle,
  icon,
  isAr,
  dir,
  modalStyle,
  onClose,
  children,
}: {
  title: string;
  subtitle: string;
  icon: string;
  isAr: boolean;
  dir?: 'ltr' | 'rtl';
  modalStyle?: CSSProperties;
  onClose: () => void;
  children: React.ReactNode;
}) {
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    const previouslyFocused = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        event.stopImmediatePropagation();
        onCloseRef.current();
      }
    };
    document.addEventListener('keydown', handleKeyDown, true);
    return () => {
      document.removeEventListener('keydown', handleKeyDown, true);
      previouslyFocused?.focus();
    };
  }, []);

  const modal = (
    <div
      dir={dir}
      style={modalStyle}
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/72 p-4"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="nz-dropdown-in w-full max-w-[420px] overflow-hidden rounded-[var(--nz-radius-md)] border border-nz-outline-variant bg-nz-surface-low text-nz-on-surface shadow-2xl"
      >
        <header className="flex items-center justify-between gap-3 border-b border-nz-outline-variant px-4 py-3">
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[var(--nz-radius)] border border-nz-primary/50 bg-nz-surface-high text-nz-primary">
              <Icon name={icon} size={18} />
            </span>
            <div className="min-w-0">
              <h2 className="font-display text-[16px] text-nz-on-surface">{title}</h2>
              <p className="truncate font-mono text-[11px] text-nz-primary">{subtitle}</p>
            </div>
          </div>
          <button
            type="button"
            aria-label={isAr ? 'إغلاق' : 'Close'}
            onClick={onClose}
            className="nz-icon-btn nz-icon-spin flex h-8 w-8 shrink-0 items-center justify-center rounded-[var(--nz-radius-sm)] border border-transparent text-nz-on-surface-variant"
          >
            <Icon name="close" size={16} />
          </button>
        </header>
        {children}
      </section>
    </div>
  );
  return typeof document !== 'undefined' ? createPortal(modal, document.body) : modal;
}

export function DatePickerField({
  value,
  onChange,
  isAr,
  allowClear = true,
  className = '',
  ariaLabel,
  dir,
  modalStyle,
}: {
  value: string;
  onChange: (value: string) => void;
  isAr: boolean;
  allowClear?: boolean;
  className?: string;
  ariaLabel?: string;
  dir?: 'ltr' | 'rtl';
  modalStyle?: CSSProperties;
}) {
  const [open, setOpen] = useState(false);
  const selectedDate = fromISODate(value);
  const [viewMonth, setViewMonth] = useState(() => {
    const date = selectedDate ?? new Date();
    return new Date(date.getFullYear(), date.getMonth(), 1);
  });
  const [draftDate, setDraftDate] = useState<string | null>(value || null);
  const today = new Date();
  const todayISO = toISODate(today);
  const monthName = new Intl.DateTimeFormat(isAr ? 'ar' : 'en', {
    month: 'long',
    year: 'numeric',
  }).format(viewMonth);
  const weekdayLabels = isAr
    ? ['ح', 'ن', 'ث', 'ر', 'خ', 'ج', 'س']
    : ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
  const days = useMemo(() => {
    const firstDay = new Date(viewMonth.getFullYear(), viewMonth.getMonth(), 1);
    const gridStart = new Date(firstDay);
    gridStart.setDate(1 - firstDay.getDay());
    return Array.from({ length: 42 }, (_, index) => {
      const day = new Date(gridStart);
      day.setDate(gridStart.getDate() + index);
      return day;
    });
  }, [viewMonth]);
  const draftAsDate = draftDate ? fromISODate(draftDate) : null;

  const openPicker = () => {
    const initial = selectedDate ?? new Date();
    setDraftDate(value || null);
    setViewMonth(new Date(initial.getFullYear(), initial.getMonth(), 1));
    setOpen(true);
  };

  const setDraft = (date: Date) => {
    setDraftDate(toISODate(date));
    setViewMonth(new Date(date.getFullYear(), date.getMonth(), 1));
  };

  const shiftMonth = (amount: number) => {
    setViewMonth((current) => new Date(current.getFullYear(), current.getMonth() + amount, 1));
  };

  const choosePreset = (kind: 'today' | 'tomorrow' | 'friday' | 'next-week') => {
    const date = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    if (kind === 'tomorrow') date.setDate(date.getDate() + 1);
    if (kind === 'friday') {
      const daysUntilFriday = (5 - date.getDay() + 7) % 7;
      date.setDate(date.getDate() + daysUntilFriday);
    }
    if (kind === 'next-week') date.setDate(date.getDate() + 7);
    setDraft(date);
  };

  const presets: Array<{ id: 'today' | 'tomorrow' | 'friday' | 'next-week'; text: string }> = [
    { id: 'today', text: isAr ? 'اليوم' : 'Today' },
    { id: 'tomorrow', text: isAr ? 'غداً' : 'Tomorrow' },
    { id: 'friday', text: isAr ? 'الجمعة' : 'This Friday' },
    { id: 'next-week', text: isAr ? 'الأسبوع القادم' : 'Next Week' },
  ];

  return (
    <>
      <button
        type="button"
        aria-label={ariaLabel ?? (isAr ? 'اختر التاريخ' : 'Select date')}
        onClick={openPicker}
        className={`group nz-trigger-field inline-flex min-w-0 items-center gap-2 text-start ${className}`}
      >
        <Icon name="calendar_month" size={14} className="shrink-0 text-nz-on-surface-variant group-hover:text-nz-primary transition-colors" />
        <span className={`truncate ${value ? '' : 'text-nz-on-surface-variant'}`}>
          {selectedDate ? formatDate(selectedDate, isAr) : isAr ? 'اختر التاريخ' : 'Select date'}
        </span>
      </button>
      {open && (
        <ModalFrame
          title={isAr ? 'اختر التاريخ' : 'Select Date'}
          subtitle={draftAsDate ? formatDate(draftAsDate, isAr) : isAr ? 'لا يوجد تاريخ محدد' : 'No date selected'}
          icon="calendar_month"
          isAr={isAr}
          dir={dir}
          modalStyle={modalStyle}
          onClose={() => setOpen(false)}
        >
          <div className="flex flex-wrap gap-1 border-b border-nz-outline-variant bg-nz-surface-low px-4 py-2.5">
            {presets.map((preset) => {
              const targetIso = toISODate(
                preset.id === 'tomorrow'
                  ? new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1)
                  : preset.id === 'next-week'
                    ? new Date(today.getFullYear(), today.getMonth(), today.getDate() + 7)
                    : preset.id === 'friday'
                      ? new Date(today.getFullYear(), today.getMonth(), today.getDate() + ((5 - today.getDay() + 7) % 7))
                      : today
              );
              const isPresetActive = draftDate === targetIso;
              return (
                <button
                  key={preset.id}
                  type="button"
                  aria-pressed={isPresetActive}
                  onClick={() => choosePreset(preset.id)}
                  className={`nz-choice-btn rounded-[var(--nz-radius-sm)] border px-2 py-1 font-label text-[10px] ${
                    isPresetActive
                      ? 'border-nz-primary bg-nz-surface-high text-nz-primary font-semibold'
                      : 'border-nz-outline-variant bg-nz-surface text-nz-on-surface-variant'
                  }`}
                >
                  {preset.text}
                </button>
              );
            })}
          </div>
          <div className="flex flex-col gap-3 px-4 py-4">
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                aria-label={isAr ? 'الشهر السابق' : 'Previous month'}
                onClick={() => shiftMonth(-1)}
                className="nz-icon-btn nz-icon-nudge-start flex h-8 w-8 items-center justify-center rounded-[var(--nz-radius-sm)] border border-nz-outline-variant bg-nz-surface text-nz-on-surface-variant"
              >
                <Icon name={isAr ? 'chevron_right' : 'chevron_left'} size={16} />
              </button>
              <div className="text-center">
                <h3 className="font-display text-[14px] text-nz-on-surface">{monthName}</h3>
                <p className="font-mono text-[10px] text-gold">{hijriMonth(new Date(viewMonth.getFullYear(), viewMonth.getMonth(), 15), isAr)}</p>
              </div>
              <button
                type="button"
                aria-label={isAr ? 'الشهر التالي' : 'Next month'}
                onClick={() => shiftMonth(1)}
                className="nz-icon-btn nz-icon-nudge-end flex h-8 w-8 items-center justify-center rounded-[var(--nz-radius-sm)] border border-nz-outline-variant bg-nz-surface text-nz-on-surface-variant"
              >
                <Icon name={isAr ? 'chevron_left' : 'chevron_right'} size={16} />
              </button>
            </div>
            <div className="grid grid-cols-7 gap-1 text-center">
              {weekdayLabels.map((day, index) => (
                <span key={`${day}-${index}`} className={`py-1 font-label text-[10px] ${index === 5 ? 'text-gold' : 'text-nz-on-surface-variant'}`}>
                  {day}
                </span>
              ))}
              {days.map((date) => {
                const iso = toISODate(date);
                const inMonth = date.getMonth() === viewMonth.getMonth();
                const selected = iso === draftDate;
                const isToday = iso === todayISO;
                return (
                  <button
                    key={iso}
                    type="button"
                    disabled={!inMonth}
                    aria-pressed={selected}
                    onClick={() => setDraft(date)}
                    className={`nz-choice-btn h-8 rounded-[var(--nz-radius-sm)] font-mono text-[11px] tabular-nums ${
                      selected
                        ? 'bg-nz-primary font-semibold text-nz-on-primary'
                        : !inMonth
                          ? 'cursor-default text-nz-outline'
                          : isToday
                            ? 'border border-gold bg-nz-surface-high text-gold hover:bg-nz-surface-highest'
                            : 'text-nz-on-surface hover:bg-nz-surface-high'
                    }`}
                  >
                    {new Intl.NumberFormat(isAr ? 'ar' : 'en', { useGrouping: false }).format(date.getDate())}
                  </button>
                );
              })}
            </div>
          </div>
          <footer className="flex items-center justify-between gap-2 border-t border-nz-outline-variant bg-nz-surface-low px-4 py-3">
            {allowClear ? (
              <button
                type="button"
                onClick={() => {
                  onChange('');
                  setOpen(false);
                }}
                className="nz-btn-danger rounded-[var(--nz-radius-sm)] border border-transparent px-2.5 py-1.5 font-label text-[11px] text-nz-on-surface-variant"
              >
                {isAr ? 'مسح التاريخ' : 'Clear Date'}
              </button>
            ) : (
              <span />
            )}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="nz-btn-secondary rounded-[var(--nz-radius-sm)] border border-nz-outline-variant bg-nz-surface-high px-3 py-1.5 font-label text-[11px] text-nz-on-surface"
              >
                {isAr ? 'إلغاء' : 'Cancel'}
              </button>
              <button
                type="button"
                disabled={!draftDate}
                onClick={() => {
                  if (draftDate) onChange(draftDate);
                  setOpen(false);
                }}
                className="nz-btn-glow rounded-[var(--nz-radius-sm)] bg-nz-primary px-3 py-1.5 font-label text-[11px] font-semibold text-nz-on-primary disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isAr ? 'تطبيق' : 'Apply'}
              </button>
            </div>
          </footer>
        </ModalFrame>
      )}
    </>
  );
}

export function TimePickerField({
  value,
  onChange,
  isAr,
  allowClear = false,
  className = '',
  ariaLabel,
  dir,
  modalStyle,
}: {
  value: string;
  onChange: (value: string) => void;
  isAr: boolean;
  allowClear?: boolean;
  className?: string;
  ariaLabel?: string;
  dir?: 'ltr' | 'rtl';
  modalStyle?: CSSProperties;
}) {
  const [open, setOpen] = useState(false);
  const [draftTime, setDraftTime] = useState(value || '09:00');
  const [hour, minute, period] = useMemo(() => {
    const match = /^(\d{2}):(\d{2})$/.exec(draftTime);
    const h24 = match ? Number(match[1]) : 9;
    return [
      h24 % 12 || 12,
      match ? Number(match[2]) : 0,
      h24 >= 12 ? 'PM' : 'AM',
    ] as const;
  }, [draftTime]);

  const openPicker = () => {
    setDraftTime(value || '09:00');
    setOpen(true);
  };

  const setParts = (newHour: number, newMinute: number, newPeriod: 'AM' | 'PM') => {
    let h24 = newHour % 12;
    if (newPeriod === 'PM') h24 += 12;
    setDraftTime(`${String(h24).padStart(2, '0')}:${String(newMinute).padStart(2, '0')}`);
  };

  const displayTime = (raw: string) => {
    const match = /^(\d{2}):(\d{2})$/.exec(raw);
    if (!match) return '';
    const h24 = Number(match[1]);
    return `${String(h24 % 12 || 12).padStart(2, '0')}:${match[2]} ${h24 >= 12 ? 'PM' : 'AM'}`;
  };

  return (
    <>
      <button
        type="button"
        aria-label={ariaLabel ?? (isAr ? 'اختر الوقت' : 'Select time')}
        onClick={openPicker}
        className={`group nz-trigger-field inline-flex min-w-0 items-center gap-2 text-start ${className}`}
      >
        <Icon name="clock" size={14} className="shrink-0 text-nz-on-surface-variant group-hover:text-nz-primary transition-colors" />
        <span className={`truncate ${value ? '' : 'text-nz-on-surface-variant'}`}>
          {value ? displayTime(value) : isAr ? 'اختر الوقت' : 'Select time'}
        </span>
      </button>
      {open && (
        <ModalFrame
          title={isAr ? 'اختر الوقت' : 'Select Time'}
          subtitle={displayTime(draftTime)}
          icon="clock"
          isAr={isAr}
          dir={dir}
          modalStyle={modalStyle}
          onClose={() => setOpen(false)}
        >
          <div className="flex items-center justify-between gap-3 border-b border-nz-outline-variant bg-nz-surface-low px-4 py-4">
            <div className="flex items-center gap-1.5 font-display text-[28px] tabular-nums">
              <span className="rounded-[var(--nz-radius-sm)] border border-nz-primary bg-nz-surface-high px-2 py-1 text-nz-primary">
                {String(hour).padStart(2, '0')}
              </span>
              <span className="text-nz-on-surface-variant">:</span>
              <span className="rounded-[var(--nz-radius-sm)] border border-nz-outline-variant bg-nz-surface px-2 py-1 text-nz-on-surface">
                {String(minute).padStart(2, '0')}
              </span>
            </div>
            <div className="flex flex-col gap-1 rounded-[var(--nz-radius-sm)] border border-nz-outline-variant bg-nz-surface p-1">
              {(['AM', 'PM'] as const).map((item) => (
                <button
                  key={item}
                  type="button"
                  aria-pressed={period === item}
                  onClick={() => setParts(hour, minute, item)}
                  className={`nz-choice-btn rounded-[var(--nz-radius-sm)] px-3 py-1 font-label text-[10px] ${
                    period === item ? 'bg-nz-primary text-nz-on-primary' : 'text-nz-on-surface-variant hover:text-nz-on-surface hover:bg-nz-surface-high'
                  }`}
                >
                  {item}
                </button>
              ))}
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4 px-4 py-4">
            <div>
              <h3 className="mb-2 font-label text-[10px] uppercase tracking-wider text-nz-on-surface-variant">
                {isAr ? 'الساعة' : 'Hour'}
              </h3>
              <div className="grid grid-cols-3 gap-1">
                {Array.from({ length: 12 }, (_, index) => index + 1).map((item) => (
                  <button
                    key={item}
                    type="button"
                    aria-pressed={hour === item}
                    onClick={() => setParts(item, minute, period)}
                    className={`nz-choice-btn h-8 rounded-[var(--nz-radius-sm)] font-mono text-[11px] tabular-nums ${
                      hour === item
                        ? 'bg-nz-primary font-semibold text-nz-on-primary'
                        : 'border border-nz-outline-variant bg-nz-surface text-nz-on-surface hover:border-nz-primary/60'
                    }`}
                  >
                    {String(item).padStart(2, '0')}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <h3 className="mb-2 font-label text-[10px] uppercase tracking-wider text-nz-on-surface-variant">
                {isAr ? 'الدقيقة' : 'Minute'}
              </h3>
              <div className="grid grid-cols-3 gap-1">
                {Array.from({ length: 12 }, (_, index) => index * 5).map((item) => (
                  <button
                    key={item}
                    type="button"
                    aria-pressed={minute === item}
                    onClick={() => setParts(hour, item, period)}
                    className={`nz-choice-btn h-8 rounded-[var(--nz-radius-sm)] font-mono text-[11px] tabular-nums ${
                      minute === item
                        ? 'bg-nz-primary font-semibold text-nz-on-primary'
                        : 'border border-nz-outline-variant bg-nz-surface text-nz-on-surface hover:border-nz-primary/60'
                    }`}
                  >
                    {String(item).padStart(2, '0')}
                  </button>
                ))}
              </div>
            </div>
          </div>
          <footer className="flex items-center justify-between gap-2 border-t border-nz-outline-variant bg-nz-surface-low px-4 py-3">
            {allowClear ? (
              <button
                type="button"
                onClick={() => {
                  onChange('');
                  setOpen(false);
                }}
                className="nz-btn-danger rounded-[var(--nz-radius-sm)] border border-transparent px-2.5 py-1.5 font-label text-[11px] text-nz-on-surface-variant"
              >
                {isAr ? 'أي وقت' : 'Anytime'}
              </button>
            ) : (
              <span />
            )}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="nz-btn-secondary rounded-[var(--nz-radius-sm)] border border-nz-outline-variant bg-nz-surface-high px-3 py-1.5 font-label text-[11px] text-nz-on-surface"
              >
                {isAr ? 'إلغاء' : 'Cancel'}
              </button>
              <button
                type="button"
                onClick={() => {
                  onChange(draftTime);
                  setOpen(false);
                }}
                className="nz-btn-glow rounded-[var(--nz-radius-sm)] bg-nz-primary px-3 py-1.5 font-label text-[11px] font-semibold text-nz-on-primary"
              >
                {isAr ? 'تعيين الوقت' : 'Set Time'}
              </button>
            </div>
          </footer>
        </ModalFrame>
      )}
    </>
  );
}
