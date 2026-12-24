import { useEffect, useMemo, useRef, useState } from 'react';
import { useNazmli } from '../context/NazmliContext';
import { getTodayISO } from '../data/defaults';
import type { ViewId } from '../types/nazmli';
import { formatCountdown } from '../utils/prayerTimes';
import { localizePriority } from '../utils/i18n';
import { Icon } from './Icon';

export function CommandPalette() {
  const {
    data,
    commandOpen,
    setCommandOpen,
    setShortcutsOpen,
    searchQuery,
    setSearchQuery,
    setActiveView,
    addTask,
    prayers,
    updatePreferences,
    pushNotification,
    triggerAyahNow,
    triggerAzkarNow,
    triggerDuaaNow,
  } = useNazmli();

  const isAr = data.preferences.language === 'ar';
  const [quickTitle, setQuickTitle] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const itemRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const q = (quickTitle || searchQuery).trim().toLowerCase();

  const results = useMemo(() => {
    const pages: Array<{ id: string; label: string; sub: string; icon: string; action: () => void }> = [
      { id: 'nav-home', label: isAr ? 'الانتقال إلى الرئيسية' : 'Go to Home', sub: isAr ? 'نظرة عامة والصلاة القادمة' : 'Overview & next prayer', icon: 'home', action: () => setActiveView('home') },
      { id: 'nav-today', label: isAr ? 'الانتقال إلى اليوم' : 'Go to Today', sub: isAr ? 'الجدول اليومي والمراجعة المسائية' : 'Daily schedule & evening review', icon: 'today', action: () => setActiveView('today') },
      { id: 'nav-planner', label: isAr ? 'الانتقال إلى المخطط' : 'Go to Planner', sub: isAr ? 'التقويم والجدولة الأسبوعية' : 'Calendar & scheduling', icon: 'calendar_month', action: () => setActiveView('planner') },
      { id: 'nav-tasks', label: isAr ? 'الانتقال إلى المهام' : 'Go to Tasks', sub: isAr ? 'إدارة جميع المهام' : 'Manage all tasks', icon: 'check_circle', action: () => setActiveView('tasks') },
      { id: 'nav-pomodoro', label: isAr ? 'الانتقال إلى التركيز' : 'Go to Focus', sub: isAr ? 'مؤقت التركيز والجلسات' : 'Focus timer & sessions', icon: 'timer', action: () => setActiveView('pomodoro') },
      { id: 'nav-habits', label: isAr ? 'الانتقال إلى العادات' : 'Go to Habits', sub: isAr ? 'المتابعة اليومية والسلاسل' : 'Daily tracker & streaks', icon: 'spa', action: () => setActiveView('habits') },
      { id: 'nav-analytics', label: isAr ? 'الانتقال إلى التحليلات' : 'Go to Analytics', sub: isAr ? 'التقدم والرسوم الأسبوعية' : 'Progress & weekly charts', icon: 'analytics', action: () => setActiveView('analytics') },
      { id: 'nav-prefs', label: isAr ? 'فتح التفضيلات' : 'Open Preferences', sub: isAr ? 'المظهر، الصلاة، النسخ الاحتياطي' : 'Appearance, prayer, backups', icon: 'settings', action: () => setActiveView('preferences') },
      {
        id: 'act-shortcuts',
        label: isAr ? 'اختصارات لوحة المفاتيح (?)' : 'Keyboard shortcuts (?)',
        sub: isAr ? 'عرض جميع الاختصارات السريعة لسطح المكتب' : 'View all desktop quick keys',
        icon: 'keyboard',
        action: () => setShortcutsOpen(true),
      },
      {
        id: 'act-theme',
        label: isAr
          ? `التبديل إلى الوضع ${data.preferences.theme === 'dark' ? 'الفاتح' : 'الداكن'}`
          : `Switch to ${data.preferences.theme === 'dark' ? 'Light' : 'Dark'} theme`,
        sub: isAr ? 'تبديل ألوان مساحة العمل' : 'Toggle workspace palette',
        icon: data.preferences.theme === 'dark' ? 'light_mode' : 'dark_mode',
        action: () =>
          updatePreferences(
            data.preferences.theme === 'dark'
              ? { theme: 'light', bgColor: '#F1FCF8', bgPresetName: 'Soft Mint' }
              : { theme: 'dark', bgColor: '#0B1513', bgPresetName: 'Velvet Forest' }
          ),
      },
      ...(data.preferences.islamicMode
        ? [
            {
              id: 'act-send-ayah',
              label: isAr ? 'إرسال تذكير آية الآن' : 'Send Ayah reminder now',
              sub: isAr ? 'يستخدم إعدادات العرض والترتيب الحالية' : 'Uses your configured display & order settings',
              icon: 'menu_book',
              action: () => {
                void triggerAyahNow();
              },
            },
            {
              id: 'act-send-azkar',
              label: isAr ? 'إرسال تذكير أذكار الآن' : 'Send Azkar reminder now',
              sub: isAr ? 'يستخدم إعدادات الفئة والعرض الحالية' : 'Uses your configured category & display settings',
              icon: 'spa',
              action: () => {
                void triggerAzkarNow();
              },
            },
            {
              id: 'act-send-duaa',
              label: isAr ? 'إرسال دعاء الآن' : 'Send Duaa reminder now',
              sub: isAr ? 'يستخدم إعدادات فئة الدعاء والعرض الحالية' : 'Uses your configured Duaa category & display settings',
              icon: 'auto_awesome',
              action: () => {
                void triggerDuaaNow();
              },
            },
          ]
        : []),
      {
        id: 'act-test-notif',
        label: isAr ? 'إرسال إشعار تجريبي' : 'Send test floating alert',
        sub: isAr ? 'اختبار طابور الإشعارات العائمة دون تكدس' : 'Tests the single-slot floating popup queue',
        icon: 'notifications_active',
        action: () => {
          pushNotification(
            isAr ? 'اختبار إشعارات نظملي' : 'Nazmli Notification Test',
            isAr ? 'تعمل الإشعارات العائمة بتسلسل هادئ دون استخدام إشعارات النظام.' : 'Queued floating alerts are ready — one at a time, no OS toasts.',
            'system',
            true
          );
        },
      },
    ];

    const prayerRows = data.preferences.islamicMode
      ? [
          { key: 'fajr', label: isAr ? 'صلاة الفجر' : 'Fajr Prayer', time: prayers.fajr },
          { key: 'dhuhr', label: isAr ? 'صلاة الظهر' : 'Dhuhr Prayer', time: prayers.dhuhr },
          { key: 'asr', label: isAr ? 'صلاة العصر' : 'Asr Prayer', time: prayers.asr },
          { key: 'maghrib', label: isAr ? 'صلاة المغرب' : 'Maghrib Prayer', time: prayers.maghrib },
          { key: 'isha', label: isAr ? 'صلاة العشاء' : 'Isha Prayer', time: prayers.isha },
        ].map((p) => ({
          id: `prayer-${p.key}`,
          label: `${p.label} — ${p.time}`,
          sub:
            prayers.nextPrayer.key === p.key
              ? isAr
                ? `الصلاة القادمة خلال ${formatCountdown(prayers.nextPrayer.minutesUntil, true)}`
                : `Next prayer in ${formatCountdown(prayers.nextPrayer.minutesUntil, false)}`
              : isAr
                ? 'مجدولة اليوم'
                : 'Scheduled today',
          icon: 'mosque',
          action: () => setActiveView('today' as ViewId),
        }))
      : [];

    const taskRows = data.tasks.map((task) => ({
      id: task.id,
      label: task.title,
      sub: `${task.dueDate}${task.startTime ? ` · ${task.startTime}` : ''} · ${task.completed ? (isAr ? 'مكتملة' : 'Done') : localizePriority(task.priority, isAr)}`,
      icon: task.completed ? 'task_alt' : 'radio_button_unchecked',
      action: () => setActiveView('tasks'),
    }));

    const combined = [...pages, ...prayerRows, ...taskRows];
    if (!q) return combined.slice(0, 11);
    return combined.filter(
      (item) => item.label.toLowerCase().includes(q) || item.sub.toLowerCase().includes(q)
    );
  }, [isAr, data.preferences.theme, data.preferences.islamicMode, data.tasks, prayers, q, setActiveView, setShortcutsOpen, updatePreferences, pushNotification, triggerAyahNow, triggerAzkarNow, triggerDuaaNow]);

  useEffect(() => {
    setActiveIndex(0);
  }, [q, commandOpen]);

  useEffect(() => {
    itemRefs.current[activeIndex]?.scrollIntoView({ block: 'nearest' });
  }, [activeIndex]);

  if (!commandOpen) return null;

  const close = () => {
    setCommandOpen(false);
    setQuickTitle('');
    setSearchQuery('');
    setActiveIndex(0);
  };

  const handleQuickAdd = () => {
    const title = (quickTitle || searchQuery).trim();
    if (!title) return;
    addTask({ title, dueDate: getTodayISO(), durationMin: 25, priority: 'medium', category: 'personal' });
    close();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-[2px] flex items-start justify-center pt-[12vh] px-4" onClick={close}>
      <div
        className="w-full max-w-xl rounded-[var(--nz-radius-md)] bg-nz-surface-low border border-nz-outline-variant shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label={isAr ? 'لوحة الأوامر السريعة' : 'Quick command palette'}
      >
        <div className="flex items-center gap-2.5 px-4 py-3 border-b border-nz-outline-variant bg-nz-surface">
          <Icon name="search" size={18} className="text-nz-primary shrink-0" />
          <input
            type="text"
            autoFocus
            value={quickTitle || searchQuery}
            onChange={(e) => {
              setQuickTitle(e.target.value);
              setSearchQuery(e.target.value);
            }}
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown') {
                e.preventDefault();
                setActiveIndex((prev) => (results.length > 0 ? (prev + 1) % results.length : 0));
              } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                setActiveIndex((prev) => (results.length > 0 ? (prev - 1 + results.length) % results.length : 0));
              } else if (e.key === 'Enter' && results.length === 0 && (quickTitle || searchQuery).trim()) {
                handleQuickAdd();
              } else if (e.key === 'Enter' && results[activeIndex]) {
                results[activeIndex].action();
                close();
              }
            }}
            placeholder={
              isAr
                ? 'ابحث عن المهام، أوقات الصلاة، الإعدادات، أو اكتب مهمة جديدة...'
                : 'Search tasks, prayer times, settings, or type a new task...'
            }
            className="w-full bg-transparent font-body text-[14px] text-nz-on-surface placeholder:text-nz-on-surface-variant focus:outline-none"
          />
          <button
            type="button"
            onClick={close}
            className="px-2 py-0.5 rounded-[var(--nz-radius-sm)] bg-nz-surface-high border border-nz-outline-variant font-mono text-[11px] text-nz-on-surface-variant"
          >
            Esc
          </button>
        </div>

        <div className="max-h-80 overflow-y-auto py-1.5">
          {q && (
            <button
              type="button"
              onClick={handleQuickAdd}
              className="w-full px-4 py-2.5 flex items-center gap-3 hover:bg-nz-surface-high text-start border-b border-nz-outline-variant/60"
            >
              <Icon name="add_task" size={16} className="text-nz-primary shrink-0" />
              <span className="font-body text-[13px] text-nz-on-surface">
                {isAr ? 'إضافة مهمة سريعة:' : 'Quick add task:'}{' '}
                <strong className="font-semibold text-nz-primary">{quickTitle || searchQuery}</strong>
              </span>
            </button>
          )}

          {results.map((item, idx) => {
            const isActive = idx === activeIndex;
            return (
              <button
                key={item.id}
                ref={(el) => {
                  itemRefs.current[idx] = el;
                }}
                type="button"
                onMouseEnter={() => setActiveIndex(idx)}
                onClick={() => {
                  item.action();
                  close();
                }}
                className={`w-full px-4 py-2.5 flex items-center justify-between gap-3 text-start transition-colors ${
                  isActive ? 'bg-nz-surface-high' : 'hover:bg-nz-surface-high/60'
                }`}
              >
                <span className="flex items-center gap-3 min-w-0">
                  <Icon
                    name={item.icon}
                    size={16}
                    className={isActive ? 'text-nz-primary shrink-0' : 'text-nz-on-surface-variant shrink-0'}
                  />
                  <span className="flex flex-col min-w-0">
                    <span className={`font-label text-[13px] font-medium truncate ${isActive ? 'text-nz-primary' : 'text-nz-on-surface'}`}>
                      {item.label}
                    </span>
                    <span className="font-body text-[12px] text-nz-on-surface-variant truncate">{item.sub}</span>
                  </span>
                </span>
                <Icon
                  name="arrow_forward"
                  size={14}
                  className={isActive ? 'text-nz-primary shrink-0' : 'text-nz-on-surface-variant/60 shrink-0'}
                />
              </button>
            );
          })}
        </div>

        <div className="px-4 py-2 border-t border-nz-outline-variant bg-nz-surface flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] text-nz-on-surface-variant">
          <span>{isAr ? '↑↓ تنقل · Enter تنفيذ · Esc إغلاق · ? اختصارات' : '↑↓ Navigate · Enter Run · Esc Close · ? Shortcuts'}</span>
          {data.preferences.islamicMode && (
            <span className="tabular-nums text-gold">
              {isAr ? prayers.nextPrayer.labelAr : prayers.nextPrayer.label} {prayers.nextPrayer.time} · {formatCountdown(prayers.nextPrayer.minutesUntil, isAr)}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
