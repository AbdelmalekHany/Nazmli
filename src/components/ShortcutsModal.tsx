import { useEffect, useRef } from 'react';
import { useNazmli } from '../context/NazmliContext';
import { Icon } from './Icon';

export function ShortcutsModal() {
  const { shortcutsOpen, setShortcutsOpen, data } = useNazmli();
  const dialogRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!shortcutsOpen) return;
    const previouslyFocused = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const dialog = dialogRef.current;
    if (!dialog) return;

    const focusableSelector =
      'button:not([disabled]), input:not([disabled]), [href], [tabindex]:not([tabindex="-1"])';
    const focusable = Array.from(dialog.querySelectorAll<HTMLElement>(focusableSelector));
    (focusable[0] ?? dialog).focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setShortcutsOpen(false);
        return;
      }
      if (event.key !== 'Tab') return;

      const currentFocusable = Array.from(dialog.querySelectorAll<HTMLElement>(focusableSelector))
        .filter((element) => element.offsetParent !== null);
      if (currentFocusable.length === 0) {
        event.preventDefault();
        dialog.focus();
        return;
      }
      const first = currentFocusable[0];
      const last = currentFocusable[currentFocusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      previouslyFocused?.focus();
    };
  }, [shortcutsOpen, setShortcutsOpen]);

  if (!shortcutsOpen) return null;
  const isAr = data.preferences.language === 'ar';

  const groups = [
    {
      title: isAr ? 'التنقل والأوامر' : 'Navigation & Commands',
      items: [
        { keys: ['Ctrl', 'K'], label: isAr ? 'فتح لوحة الأوامر والبحث' : 'Open command palette & search' },
        { keys: ['1–8'], label: isAr ? 'التبديل السريع بين الصفحات' : 'Switch between views' },
        { keys: ['?'], label: isAr ? 'إظهار/إخفاء الاختصارات' : 'Toggle keyboard shortcuts' },
        { keys: ['Esc'], label: isAr ? 'إغلاق أي نافذة مفتوحة' : 'Close any open modal' },
      ],
    },
    {
      title: isAr ? 'إجراءات سريعة' : 'Quick Actions',
      items: [
        { keys: ['N'], label: isAr ? 'إضافة مهمة جديدة' : 'Add a new task' },
        { keys: ['Space'], label: isAr ? 'تشغيل / إيقاف مؤقت التركيز' : 'Start / pause Focus timer' },
        ...(data.preferences.islamicMode && data.preferences.showTasbih
          ? [{ keys: ['T'], label: isAr ? 'عدّ تسبيحة واحدة' : 'Tap Tasbih counter (+1)' }]
          : []),
      ],
    },
  ];

  return (
    <div
      className="nz-backdrop-in fixed inset-0 z-50 bg-black/68 flex items-center justify-center p-4"
      onClick={() => setShortcutsOpen(false)}
    >
      <div
        ref={dialogRef}
        className="nz-modal-in w-full max-w-md rounded-[var(--nz-radius-md)] bg-nz-surface-low border border-nz-outline-variant shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label={isAr ? 'اختصارات لوحة المفاتيح' : 'Keyboard shortcuts'}
        tabIndex={-1}
      >
        <div className="px-5 py-3.5 border-b border-nz-outline-variant bg-nz-surface flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Icon name="bolt" size={16} className="text-nz-primary" />
            <h2 className="font-display text-[17px] text-nz-on-surface">
              {isAr ? 'اختصارات لوحة المفاتيح' : 'Keyboard Shortcuts'}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setShortcutsOpen(false)}
            aria-label={isAr ? 'إغلاق' : 'Close'}
            className="nz-icon-btn nz-icon-spin w-7 h-7 rounded-[var(--nz-radius-sm)] border border-transparent inline-flex items-center justify-center text-nz-on-surface-variant"
          >
            <Icon name="close" size={15} />
          </button>
        </div>

        <div className="p-5 flex flex-col gap-5">
          {groups.map((g) => (
            <div key={g.title} className="flex flex-col gap-2">
              <div className="font-label text-[11px] font-semibold uppercase tracking-wider text-nz-on-surface-variant">
                {g.title}
              </div>
              <div className="divide-y divide-nz-outline-variant/55">
                {g.items.map((item) => (
                  <div key={item.label} className="py-2 flex items-center justify-between gap-3">
                    <span className="font-body text-[13px] text-nz-on-surface">{item.label}</span>
                    <span className="inline-flex items-center gap-1 shrink-0" dir="ltr">
                      {item.keys.map((k) => (
                        <kbd
                          key={k}
                          className="px-2 py-0.5 rounded-[var(--nz-radius-sm)] bg-nz-surface border border-nz-outline-variant font-mono text-[11px] text-nz-primary"
                        >
                          {k}
                        </kbd>
                      ))}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
