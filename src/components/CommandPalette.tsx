import { useEffect, useMemo, useRef, useState } from 'react';
import { useNazmli } from '../context/NazmliContext';
import { formatCountdown } from '../utils/prayerTimes';
import { buildSearchItems } from '../utils/searchItems';
import { Icon } from './Icon';

export function CommandPalette() {
  const {
    data,
    commandOpen,
    setCommandOpen,
    setShortcutsOpen,
    startGuide,
    setQuickNotesOpen,
    searchQuery,
    setSearchQuery,
    setActiveView,
    setTaskDetailsId,
    setHabitCalendarId,
    openAddTaskModal,
    setDailyReviewOpen,
    addTask,
    todayISO,
    prayers,
    timerRunning,
    toggleTimerRunning,
    toggleFullscreen,
    switchThemeMode,
    updatePreferences,
    tapTasbih,
    setTasbihPhrase,
    allAyat,
    allAzkar,
    allDuaa,
    allDhikrPhrases,
    pushNotification,
    triggerAyahNow,
    triggerAzkarNow,
    triggerDuaaNow,
    sendAyahItemNow,
    sendAzkarItemNow,
    sendDuaaItemNow,
  } = useNazmli();

  const isAr = data.preferences.language === 'ar';
  const [activeIndex, setActiveIndex] = useState(0);
  const itemRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const dialogRef = useRef<HTMLDivElement>(null);
  const q = searchQuery.trim();

  const results = useMemo(
    () =>
      buildSearchItems(
        {
          data,
          prayers,
          todayISO,
          timerRunning,
          allAyat,
          allAzkar,
          allDuaa,
          allDhikrPhrases,
          setActiveView,
          setTaskDetailsId,
          setHabitCalendarId,
          openAddTaskModal,
          setDailyReviewOpen,
          setShortcutsOpen,
          startGuide,
          setQuickNotesOpen,
          toggleTimerRunning,
          toggleFullscreen,
          switchThemeMode,
          updatePreferences,
          tapTasbih,
          setTasbihPhrase,
          triggerAyahNow,
          triggerAzkarNow,
          triggerDuaaNow,
          sendAyahItemNow,
          sendAzkarItemNow,
          sendDuaaItemNow,
          pushNotification,
        },
        searchQuery
      ),
    [
      data,
      prayers,
      todayISO,
      timerRunning,
      allAyat,
      allAzkar,
      allDuaa,
      allDhikrPhrases,
      setActiveView,
      setTaskDetailsId,
      setHabitCalendarId,
      openAddTaskModal,
      setDailyReviewOpen,
      setShortcutsOpen,
      startGuide,
      setQuickNotesOpen,
      toggleTimerRunning,
      toggleFullscreen,
      switchThemeMode,
      updatePreferences,
      tapTasbih,
      setTasbihPhrase,
      triggerAyahNow,
      triggerAzkarNow,
      triggerDuaaNow,
      sendAyahItemNow,
      sendAzkarItemNow,
      sendDuaaItemNow,
      pushNotification,
      searchQuery,
    ]
  );

  useEffect(() => {
    setActiveIndex(0);
  }, [q, commandOpen]);

  useEffect(() => {
    itemRefs.current[activeIndex]?.scrollIntoView({ block: 'nearest' });
  }, [activeIndex]);

  useEffect(() => {
    if (!commandOpen) return;
    const previouslyFocused = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const dialog = dialogRef.current;
    if (!dialog) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setCommandOpen(false);
        setSearchQuery('');
        return;
      }
      if (event.key !== 'Tab') return;

      const focusable = Array.from(
        dialog.querySelectorAll<HTMLElement>(
          'button:not([disabled]), input:not([disabled]), [href], [tabindex]:not([tabindex="-1"])'
        )
      ).filter((element) => element.offsetParent !== null);
      if (focusable.length === 0) {
        event.preventDefault();
        dialog.focus();
        return;
      }
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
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
  }, [commandOpen, setCommandOpen, setSearchQuery]);

  if (!commandOpen) return null;

  const close = () => {
    setCommandOpen(false);
    setActiveIndex(0);
  };

  const handleQuickAdd = () => {
    if (!q) return;
    addTask({ title: q, dueDate: todayISO, durationMin: 25, priority: 'medium', category: 'personal' });
    setSearchQuery('');
    close();
  };

  return (
    <div className="nz-backdrop-in fixed inset-0 z-50 bg-black/68 flex items-start justify-center pt-[12vh] px-4" onClick={close}>
      <div
        ref={dialogRef}
        className="nz-palette-in w-full max-w-xl rounded-[var(--nz-radius-md)] bg-nz-surface-low border border-nz-outline-variant shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label={isAr ? 'لوحة الأوامر السريعة' : 'Quick command palette'}
        tabIndex={-1}
      >
        <div className="flex items-center gap-2.5 px-4 py-3 border-b border-nz-outline-variant bg-nz-surface">
          <Icon name="search" size={18} className="text-nz-primary shrink-0" />
          <input
            type="text"
            autoFocus
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown') {
                e.preventDefault();
                setActiveIndex((prev) => (results.length > 0 ? (prev + 1) % results.length : 0));
              } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                setActiveIndex((prev) => (results.length > 0 ? (prev - 1 + results.length) % results.length : 0));
              } else if (e.key === 'Enter' && results.length === 0 && q) {
                handleQuickAdd();
              } else if (e.key === 'Enter' && results[activeIndex]) {
                results[activeIndex].action();
                close();
              }
            }}
            placeholder={
              isAr
                ? 'ابحث عن المهام، العادات، الصلوات، الإعدادات، أو اكتب مهمة جديدة...'
                : 'Search tasks, habits, prayers, settings, or type a new task...'
            }
            className="w-full bg-transparent font-body text-[14px] text-nz-on-surface placeholder:text-nz-on-surface-variant focus:outline-none"
          />
          {q && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label={isAr ? 'مسح البحث' : 'Clear search'}
              className="nz-icon-btn-danger nz-icon-spin w-6 h-6 rounded-full border border-transparent flex items-center justify-center text-nz-on-surface-variant"
            >
              <Icon name="close" size={13} />
            </button>
          )}
          <button
            type="button"
            onClick={close}
            className="nz-btn-secondary px-2 py-0.5 rounded-[var(--nz-radius-sm)] bg-nz-surface-high border border-nz-outline-variant font-mono text-[11px] text-nz-on-surface-variant"
          >
            Esc
          </button>
        </div>

        <div className="max-h-80 overflow-y-auto py-1.5">
          {q && (
            <button
              type="button"
              onClick={handleQuickAdd}
              className="nz-row-glow w-full px-4 py-2.5 flex items-center gap-3 text-start border-b border-nz-outline-variant/60"
            >
              <Icon name="add_task" size={16} className="text-nz-primary shrink-0" />
              <span className="font-body text-[13px] text-nz-on-surface">
                {isAr ? 'إضافة مهمة سريعة:' : 'Quick add task:'}{' '}
                <strong className="font-semibold text-nz-primary">{q}</strong>
              </span>
            </button>
          )}

          {results.length === 0 ? (
            <div className="px-4 py-8 text-center font-body text-[13px] text-nz-on-surface-variant">
              {isAr ? 'لا توجد نتائج مطابقة.' : 'No matching items found.'}
            </div>
          ) : (
            results.map((item, idx) => {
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
                  className={`nz-option-row group w-full px-4 py-2.5 flex items-center justify-between gap-3 text-start ${
                    isActive ? 'bg-nz-surface-high' : ''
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
                  <span className="inline-flex items-center gap-2 shrink-0">
                    <span className="px-1.5 py-0.5 rounded-[var(--nz-radius-sm)] bg-nz-surface border border-nz-outline-variant/70 font-mono text-[10px] text-nz-on-surface-variant">
                      {item.tag}
                    </span>
                    <Icon
                      name="arrow_forward"
                      size={14}
                      className={`shrink-0 transition-transform duration-150 rtl:rotate-180 ${
                        isActive
                          ? 'text-nz-primary translate-x-0.5 rtl:-translate-x-0.5'
                          : 'text-nz-on-surface-variant/60 group-hover:translate-x-0.5 rtl:group-hover:-translate-x-0.5'
                      }`}
                    />
                  </span>
                </button>
              );
            })
          )}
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
