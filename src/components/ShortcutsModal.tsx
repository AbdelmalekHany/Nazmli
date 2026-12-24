import { useNazmli } from '../context/NazmliContext';
import { Icon } from './Icon';

export function ShortcutsModal() {
  const { shortcutsOpen, setShortcutsOpen, data } = useNazmli();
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
        ...(data.preferences.islamicMode
          ? [{ keys: ['T'], label: isAr ? 'عدّ تسبيحة واحدة' : 'Tap Tasbih counter (+1)' }]
          : []),
      ],
    },
  ];

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-[2px] flex items-center justify-center p-4"
      onClick={() => setShortcutsOpen(false)}
    >
      <div
        className="w-full max-w-md rounded-[var(--nz-radius-md)] bg-nz-surface-low border border-nz-outline-variant shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label={isAr ? 'اختصارات لوحة المفاتيح' : 'Keyboard shortcuts'}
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
            className="w-7 h-7 rounded-[var(--nz-radius-sm)] inline-flex items-center justify-center text-nz-on-surface-variant hover:text-nz-on-surface hover:bg-nz-surface-high"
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
