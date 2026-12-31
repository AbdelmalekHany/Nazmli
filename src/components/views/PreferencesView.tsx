import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useNazmli } from '../../context/NazmliContext';
import {
  ACCENT_PRESETS,
  BG_PRESETS,
  CADENCE_PRESETS,
  CITY_COORDS,
  SECONDARY_PRESETS,
  clampCustomCadenceMinutes,
  formatCadenceShort,
} from '../../data/defaults';
import { normalizeDesktopIslandCollapsedContent } from '../../utils/islandPill';
import { CustomColorPicker } from '../CustomColorPicker';
import { CustomSelect } from '../CustomSelect';
import { TimePickerField } from '../DateTimePickers';
import { Icon } from '../Icon';
import { NumberStepper } from '../NumberStepper';
import { PageContextBar } from '../PageContextBar';
import { RosetteWatermark } from '../RosetteWatermark';
import type {
  AlarmLength,
  AlarmTone,
  AppDataState,
  AsrMethod,
  AzkarCategory,
  AzkarFilter,
  BackgroundStyle,
  Cadence,
  CalculationMethod,
  CityPreset,
  CloseBehavior,
  CornerRoundness,
  DesktopIslandCollapsedContent,
  DuaaCategory,
  DuaaFilter,
  PatternIntensity,
  PrePrayerReminder,
  PrayerSound,
  ProactivePacing,
  ReminderDisplayMode,
  ReminderOrder,
  ScreenMode,
  SidebarDefault,
  TaskLeadTime,
  TextSize,
  VoiceCueKind,
  WeekStart,
  WindowsPopupKind,
} from '../../types/nazmli';
import {
  isLongPrayerSound,
  normalizeSoundStyle,
  playAlarmTone,
  playPrayerPreview,
  stopPrayerPreview,
  playVoiceCue,
  setCustomPrayerAudioFile,
  subscribePrayerAudio,
  SOUND_STYLE_OPTIONS,
} from '../../utils/audio';
import { getBackgroundPreviewStyle } from '../../utils/backgroundStyles';
import { isNativeHostAvailable } from '../../utils/desktopBridge';
import { getT, localizePrayerName } from '../../utils/i18n';
import { applyThemeTokensToRoot, pickReadableInkOnColor, resolveThemeTokens } from '../../utils/theme';

function ToggleSwitch({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      data-checked={checked}
      className="nz-switch-track nz-switch-track-md w-9 h-5 focus:outline-none focus-visible:ring-2 focus-visible:ring-nz-primary"
    >
      <span className="nz-switch-knob w-4 h-4" />
    </button>
  );
}

export function PreferencesView() {
  const {
    data,
    levelInfo,
    prayers,
    updatePreferences,
    resetPreferences,
    downloadBackupFile,
    copyBackupToClipboard,
    inspectBackupJSON,
    applyParsedBackup,
    pushNotification,
    triggerAyahNow,
    triggerAzkarNow,
    triggerDuaaNow,
    sendAyahItemNow,
    sendAzkarItemNow,
    sendDuaaItemNow,
    setPopupPreviewKind,
    setSetupModalOpen,
    startGuide,
    setShortcutsOpen,
    allAyat,
    allAzkar,
    allDuaa,
    allDhikrPhrases,
    addCustomAyah,
    deleteCustomAyah,
    addCustomAzkar,
    deleteCustomAzkar,
    addCustomDuaa,
    deleteCustomDuaa,
    addCustomDhikr,
    deleteCustomDhikr,
    browserNotificationPermission,
    enableBrowserNotifications,
    triggerProactiveCheckInNow,
    showToast,
    enqueueNotification,
    activeNotification,
    dismissActiveNotification,
  } = useNazmli();

  const p = data.preferences;
  const isAr = p.language === 'ar';
  const t = getT(p.language).prefs;

  const [activeTab, setActiveTab] = useState<string>('pref-appearance');
  const [navFloating, setNavFloating] = useState(false);
  const [ayahUnit, setAyahUnit] = useState<'m' | 'h'>(() =>
    p.ayahCustomMinutes >= 60 && p.ayahCustomMinutes % 60 === 0 ? 'h' : 'm'
  );
  const [azkarUnit, setAzkarUnit] = useState<'m' | 'h'>(() =>
    p.azkarCustomMinutes >= 60 && p.azkarCustomMinutes % 60 === 0 ? 'h' : 'm'
  );
  const [duaaUnit, setDuaaUnit] = useState<'m' | 'h'>(() =>
    p.duaaCustomMinutes >= 60 && p.duaaCustomMinutes % 60 === 0 ? 'h' : 'm'
  );
  const [libTab, setLibTab] = useState<'ayah' | 'azkar' | 'duaa' | 'dhikr'>('ayah');
  const [confirmResetDefaults, setConfirmResetDefaults] = useState(false);
  const [azkarLibFilter, setAzkarLibFilter] = useState<AzkarFilter>('all');
  const [duaaLibFilter, setDuaaLibFilter] = useState<DuaaFilter>('all');
  const [newAyahAr, setNewAyahAr] = useState('');
  const [newAyahEn, setNewAyahEn] = useState('');
  const [newAyahRef, setNewAyahRef] = useState('');
  const [newAzkarAr, setNewAzkarAr] = useState('');
  const [newAzkarEn, setNewAzkarEn] = useState('');
  const [newAzkarCat, setNewAzkarCat] = useState<AzkarCategory>('daily');
  const [newDuaaAr, setNewDuaaAr] = useState('');
  const [newDuaaEn, setNewDuaaEn] = useState('');
  const [newDuaaRef, setNewDuaaRef] = useState('');
  const [newDuaaCat, setNewDuaaCat] = useState<DuaaCategory>('quranic');
  const [newDhikrAr, setNewDhikrAr] = useState('');
  const [newDhikrEn, setNewDhikrEn] = useState('');

  const [pasteModalOpen, setPasteModalOpen] = useState(false);
  const [pasteValue, setPasteValue] = useState('');
  const [pasteError, setPasteError] = useState('');
  const [pendingBackup, setPendingBackup] = useState<{
    tasksCount: number;
    habitsCount: number;
    sessionsCount: number;
    data: Partial<AppDataState>;
  } | null>(null);

  const [advancedColorsOpen, setAdvancedColorsOpen] = useState(false);
  const [prayerPreviewPlaying, setPrayerPreviewPlaying] = useState(false);
  const activeNotifEventIdRef = useRef<string | null>(null);
  activeNotifEventIdRef.current = activeNotification?.eventId ?? null;

  useEffect(() => {
    return subscribePrayerAudio((state) => {
      setPrayerPreviewPlaying(state.playing);
    });
  }, []);
  const audioFileRef = useRef<HTMLInputElement>(null);
  const restoreFileRef = useRef<HTMLInputElement>(null);
  const navRef = useRef<HTMLElement>(null);
  const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const [tabIndicator, setTabIndicator] = useState<{ left: number; width: number; ready: boolean }>({
    left: 0,
    width: 0,
    ready: false,
  });

  const navFloatingRef = useRef(false);
  const activeTabRef = useRef('pref-appearance');
  const pendingTabRef = useRef<string | null>(null);

  useLayoutEffect(() => {
    const nav = navRef.current;
    const btn = tabRefs.current[activeTab];
    if (!nav || !btn) return;
    const measure = () => {
      const nextLeft = btn.offsetLeft;
      const nextWidth = btn.offsetWidth;
      setTabIndicator((prev) =>
        prev.ready && prev.left === nextLeft && prev.width === nextWidth
          ? prev
          : { left: nextLeft, width: nextWidth, ready: true }
      );
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(nav);
    ro.observe(btn);
    return () => ro.disconnect();
  }, [activeTab, isAr]);

  useEffect(() => {
    const nav = navRef.current;
    const btn = tabRefs.current[activeTab];
    if (!nav || !btn || nav.scrollWidth <= nav.clientWidth) return;
    const targetLeft = btn.offsetLeft - nav.clientWidth / 2 + btn.clientWidth / 2;
    nav.scrollTo({ left: Math.max(0, targetLeft), behavior: 'smooth' });
  }, [activeTab]);

  const jumpTo = (id: string) => {
    pendingTabRef.current = id;
    activeTabRef.current = id;
    setActiveTab(id);
    const el = document.getElementById(id);
    el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  useEffect(() => {
    const sectionIds = [
      'pref-appearance',
      'pref-profile',
      'pref-alarms',
      'pref-islamic',
      'pref-window',
      'pref-backup',
    ];
    const scrollEl = document.getElementById('nz-main-scroll');
    let offsets: Array<{ id: string; top: number }> = [];
    let rafId = 0;

    const measureOffsets = () => {
      const containerTop = scrollEl ? scrollEl.getBoundingClientRect().top : 0;
      const baseScroll = scrollEl ? scrollEl.scrollTop : window.scrollY;
      offsets = sectionIds
        .map((id) => {
          const el = document.getElementById(id);
          if (!el) return null;
          return { id, top: el.getBoundingClientRect().top - containerTop + baseScroll };
        })
        .filter((x): x is { id: string; top: number } => x !== null);
    };

    const updateFromScroll = () => {
      rafId = 0;
      const scrollTop = scrollEl ? scrollEl.scrollTop : window.scrollY;
      const nextFloating = scrollTop > 88;
      if (nextFloating !== navFloatingRef.current) {
        navFloatingRef.current = nextFloating;
        setNavFloating(nextFloating);
      }
      let current = offsets[0]?.id ?? sectionIds[0];
      if (pendingTabRef.current) {
        current = pendingTabRef.current;
      } else if (
        scrollEl &&
        scrollEl.scrollTop + scrollEl.clientHeight >= scrollEl.scrollHeight - 2
      ) {
        current = offsets[offsets.length - 1]?.id ?? current;
      } else {
        const marker = scrollTop + 120;
        for (const item of offsets) {
          if (item.top <= marker) current = item.id;
        }
      }
      if (current !== activeTabRef.current) {
        activeTabRef.current = current;
        setActiveTab(current);
      }
    };

    const onScroll = () => {
      if (rafId) return;
      rafId = window.requestAnimationFrame(updateFromScroll);
    };

    const onUserScrollIntent = () => {
      pendingTabRef.current = null;
      onScroll();
    };
    const onPointerDown = (event: Event) => {
      if (!scrollEl || event.target === scrollEl) onUserScrollIntent();
    };
    const onKeyDown = (event: Event) => {
      if (
        event instanceof KeyboardEvent &&
        ['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', 'Home', 'End', ' '].includes(event.key)
      ) {
        onUserScrollIntent();
      }
    };

    measureOffsets();
    updateFromScroll();

    const target: EventTarget = scrollEl ?? window;
    target.addEventListener('scroll', onScroll, { passive: true });
    target.addEventListener('wheel', onUserScrollIntent, { passive: true });
    target.addEventListener('touchstart', onUserScrollIntent, { passive: true });
    target.addEventListener('pointerdown', onPointerDown);
    target.addEventListener('keydown', onKeyDown);
    window.addEventListener('resize', measureOffsets, { passive: true });
    const ro = typeof ResizeObserver !== 'undefined' && scrollEl?.firstElementChild
      ? new ResizeObserver(() => {
          measureOffsets();
          onScroll();
        })
      : null;
    if (ro && scrollEl?.firstElementChild) {
      ro.observe(scrollEl.firstElementChild);
    }

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      target.removeEventListener('scroll', onScroll);
      target.removeEventListener('wheel', onUserScrollIntent);
      target.removeEventListener('touchstart', onUserScrollIntent);
      target.removeEventListener('pointerdown', onPointerDown);
      target.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('resize', measureOffsets);
      ro?.disconnect();
    };
  }, []);

  const handleScreenModeChange = (mode: ScreenMode) => {
    updatePreferences({ screenMode: mode });
    if (mode === 'fullscreen') {
      document.documentElement.requestFullscreen?.().catch(() => {});
    } else if (document.fullscreenElement) {
      document.exitFullscreen?.().catch(() => {});
    }
  };

  const handleAudioUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    stopPrayerPreview();
    setCustomPrayerAudioFile(file);
    updatePreferences({ customPrayerSoundName: file.name });
    showToast(isAr ? `تم تحميل "${file.name}" لمعاينة الأذان` : `Loaded "${file.name}" for prayer preview`);
  };

  const handleRestoreFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const result = inspectBackupJSON(String(reader.result ?? ''));
      if (!result.ok) {
        setPendingBackup(null);
        setPasteError(result.error);
        showToast(result.error, 'warning');
      } else {
        setPasteError('');
        setPendingBackup({
          tasksCount: result.tasksCount,
          habitsCount: result.habitsCount,
          sessionsCount: result.sessionsCount,
          data: result.data,
        });
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handlePasteRestore = () => {
    const res = inspectBackupJSON(pasteValue);
    if (!res.ok) {
      setPasteError(res.error);
      setPendingBackup(null);
      return;
    }
    setPasteError('');
    setPendingBackup({
      tasksCount: res.tasksCount,
      habitsCount: res.habitsCount,
      sessionsCount: res.sessionsCount,
      data: res.data,
    });
    setPasteModalOpen(false);
    setPasteValue('');
  };

  const tokens = resolveThemeTokens(p);
  const isSecondaryAuto = p.secondaryColorMode !== 'custom';
  const secondaryPresetMatch = SECONDARY_PRESETS.find(
    (s) => s.hex.toLowerCase() === (p.secondaryColor || '').toLowerCase()
  );
  const secondaryStatusLabel = isSecondaryAuto
    ? t.secondaryAutoLabel
    : isAr
      ? secondaryPresetMatch?.nameAr ?? (p.secondaryPresetName === 'Custom' ? 'مخصص' : p.secondaryPresetName)
      : secondaryPresetMatch?.name ?? p.secondaryPresetName;
  const styleIds: BackgroundStyle[] = [
    'geometric',
    'moving-glow',
    'soft-glow',
    'dots',
    'grid',
    'waves',
    'constellation',
    'lattice',
    'rings',
    'plain',
  ];

  const styleOptions: Array<{ id: BackgroundStyle; label: string; previewStyle: React.CSSProperties }> =
    styleIds.map((id) => ({
      id,
      label: t.styles[id],
      previewStyle: getBackgroundPreviewStyle({
        bgStyle: id,
        patternIntensity: p.patternIntensity,
        theme: p.theme,
        tokens,
      }),
    }));

  const tabs = [
    { id: 'pref-appearance', label: t.tabs.appearance },
    { id: 'pref-profile', label: t.tabs.profile },
    { id: 'pref-alarms', label: t.tabs.alarms },
    { id: 'pref-islamic', label: t.tabs.islamic },
    { id: 'pref-window', label: t.tabs.window },
    { id: 'pref-backup', label: t.tabs.backup },
  ];

  const selectCls =
    'nz-input-field w-full px-gutter-md py-2 rounded-[var(--nz-radius)] bg-nz-surface border border-nz-outline-variant font-body text-body-md text-nz-on-surface focus:outline-none';

  return (
    <div className="w-full flex flex-col gap-gutter-lg pb-12">
      {/* Unified Page Header */}
      <PageContextBar
        title={isAr ? 'التفضيلات' : 'Preferences'}
        icon="preferences"
        className="border-b-0 pb-1"
        stats={[
          {
            label: isAr ? 'المظهر' : 'Mode',
            value: `${p.theme === 'dark' ? (isAr ? 'داكن' : 'Dark') : isAr ? 'فاتح' : 'Light'} · ${p.language.toUpperCase()}`,
          },
          {
            label: isAr ? 'التنبيهات' : 'Alerts',
            value: p.notificationsEnabled ? (isAr ? 'مفعّلة' : 'On') : isAr ? 'متوقفة' : 'Off',
            tone: p.notificationsEnabled ? 'primary' : 'default',
          },
          {
            label: isAr ? 'المستوى' : 'Level',
            value: isAr ? `المستوى ${levelInfo.level}` : `Lv. ${levelInfo.level}`,
            tone: 'gold',
          },
        ]}
        actions={
          confirmResetDefaults ? (
            <div className="inline-flex items-center gap-1.5 px-1.5 py-1 rounded-[var(--nz-radius)] border border-nz-secondary/40 bg-nz-secondary-container/20 shrink-0">
              <span className="font-label text-[11.5px] text-nz-on-surface-variant px-1">
                {isAr ? 'إعادة الإعدادات؟' : 'Reset preferences?'}
              </span>
              <button
                type="button"
                onClick={() => {
                  resetPreferences();
                  setConfirmResetDefaults(false);
                }}
                className="nz-btn-danger-solid px-2 py-0.5 rounded-[var(--nz-radius-sm)] bg-nz-secondary text-nz-on-secondary font-label text-[11.5px] font-semibold"
              >
                {isAr ? 'إعادة' : 'Reset'}
              </button>
              <button
                type="button"
                onClick={() => setConfirmResetDefaults(false)}
                className="nz-btn-ghost px-2 py-0.5 rounded-[var(--nz-radius-sm)] text-nz-on-surface-variant font-label text-[11.5px]"
              >
                {isAr ? 'إلغاء' : 'Cancel'}
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmResetDefaults(true)}
              className="nz-btn-danger inline-flex items-center gap-1.5 px-gutter-md py-1.5 rounded-[var(--nz-radius)] bg-nz-surface border border-nz-outline-variant text-nz-on-surface-variant font-label text-[12.5px] whitespace-nowrap shrink-0"
            >
              <Icon name="restart_alt" size={15} />
              <span>{t.resetDefaults}</span>
            </button>
          )
        }
      >
        <span>{t.subtitle}</span>
      </PageContextBar>

      {/* Sticky / Floating Category Navigation */}
      <div className="sticky top-0 z-20 pt-0.5">
        <nav
          ref={navRef}
          aria-label={isAr ? 'أقسام التفضيلات' : 'Preferences sections'}
          className={`relative w-full flex items-center gap-1 overflow-x-auto p-1 rounded-[var(--nz-radius-md)] border transition-[background-color,border-color,box-shadow] duration-200 ${
            navFloating
              ? 'bg-nz-surface-low border-nz-outline-variant shadow-[0_10px_28px_-8px_rgba(var(--nz-accent-rgb),0.16)] dark:shadow-[0_12px_28px_rgba(0,0,0,0.42)]'
              : 'bg-nz-surface-low/95 border-nz-outline-variant/75'
          }`}
        >
          {tabIndicator.ready && (
            <span
              aria-hidden="true"
              className="pointer-events-none absolute top-1 bottom-1 left-0 rounded-[var(--nz-radius)] bg-nz-primary shadow-[0_2px_12px_-3px_rgba(var(--nz-accent-rgb),0.48)] transition-[transform,width] duration-300 ease-[cubic-bezier(0.22,1.12,0.36,1)] motion-reduce:transition-none"
              style={{
                width: `${tabIndicator.width}px`,
                transform: `translate3d(${tabIndicator.left}px, 0, 0)`,
              }}
            />
          )}
          {tabs.map((tab) => (
            <button
              key={tab.id}
              ref={(el) => {
                tabRefs.current[tab.id] = el;
              }}
              type="button"
              aria-pressed={activeTab === tab.id}
              onClick={() => jumpTo(tab.id)}
              className={`relative z-10 flex-1 min-w-fit text-center px-3.5 py-1.5 rounded-[var(--nz-radius)] font-label text-label-sm whitespace-nowrap transition-[color,transform] duration-200 active:scale-[0.97] ${
                activeTab === tab.id
                  ? 'text-nz-on-primary font-semibold'
                  : 'text-nz-on-surface-variant hover:text-nz-on-surface'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </nav>
      </div>

      {/* 1. Appearance */}
      <section id="pref-appearance" className="relative flex flex-col gap-gutter-lg pb-gutter-xl border-b border-nz-outline-variant/70 scroll-mt-[72px]">
        <RosetteWatermark className="pointer-events-none select-none z-0 absolute bottom-2 end-2 w-36 h-36 text-nz-primary opacity-[0.04]" />
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-gutter-sm">
          <div className="flex flex-col gap-0.5">
            <h2 className="font-display text-title-lg text-nz-on-surface">{t.appearanceTitle}</h2>
            <p className="font-body text-body-md text-nz-on-surface-variant">{t.appearanceDesc}</p>
          </div>
          <span className="font-mono text-mono-sm text-nz-primary">
            {isAr
              ? `${BG_PRESETS.find((b) => b.name === p.bgPresetName)?.nameAr ?? (p.bgPresetName === 'Custom' ? 'مخصص' : p.bgPresetName)} · ${ACCENT_PRESETS.find((a) => a.name === p.accentPresetName)?.nameAr ?? (p.accentPresetName === 'Custom' ? 'مخصص' : p.accentPresetName)}`
              : `${p.bgPresetName} · ${p.accentPresetName}`}
          </span>
        </div>

        {/* Background & Accent Swatches */}
        <div className="relative z-10 grid grid-cols-1 sm:grid-cols-2 gap-gutter-lg">
          <div className="flex flex-col gap-2.5">
            <span className="font-label text-label-sm text-nz-on-surface-variant">{t.bgColor}</span>
            <div className="flex flex-wrap items-center gap-2.5">
              {BG_PRESETS.map((preset) => {
                const selected = tokens.bg.toLowerCase() === preset.hex.toLowerCase();
                return (
                  <button
                    key={preset.name}
                    type="button"
                    aria-label={preset.name}
                    aria-pressed={selected}
                    title={isAr ? preset.nameAr : preset.name}
                    onClick={() =>
                      updatePreferences({
                        bgColor: preset.hex,
                        bgPresetName: preset.name,
                        theme: preset.mode,
                      })
                    }
                    className={`nz-swatch-btn w-8 h-8 rounded-full flex items-center justify-center ${
                      selected ? 'border-2 border-nz-primary ring-2 ring-nz-primary/30' : 'border border-nz-outline-variant'
                    }`}
                    style={{ backgroundColor: preset.hex, color: pickReadableInkOnColor(preset.hex) }}
                  >
                    {selected && <Icon name="check" size={14} strokeWidth={2.8} />}
                  </button>
                );
              })}
              <CustomColorPicker
                value={p.bgColor}
                variant="background"
                isAr={isAr}
                label={isAr ? 'اختر لون خلفية مخصص' : 'Custom background color'}
                triggerLabel={t.custom}
                templates={BG_PRESETS}
                isCustomActive={p.bgPresetName === 'Custom'}
                onPreviewChange={(hex, meta) => {
                  applyThemeTokensToRoot(
                    document.documentElement,
                    resolveThemeTokens({
                      theme: meta?.mode ?? p.theme,
                      bgColor: hex,
                      accentColor: p.accentColor,
                      secondaryColorMode: p.secondaryColorMode,
                      secondaryColor: p.secondaryColor,
                    })
                  );
                }}
                onChange={(hex, meta) => {
                  updatePreferences({
                    bgColor: hex,
                    bgPresetName: meta?.templateName ?? 'Custom',
                    theme: meta?.mode ?? p.theme,
                  });
                }}
              />
            </div>
          </div>

          <div className="flex flex-col gap-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="font-label text-label-sm text-nz-on-surface-variant">{t.accentColor}</span>
              <button
                type="button"
                aria-expanded={advancedColorsOpen}
                title={`${t.secondaryColor}: ${secondaryStatusLabel}`}
                onClick={() => setAdvancedColorsOpen((prev) => !prev)}
                className={`nz-glow-chip inline-flex items-center gap-1.5 px-2 py-0.5 rounded-[var(--nz-radius-sm)] border font-mono text-[11px] ${
                  advancedColorsOpen || !isSecondaryAuto
                    ? 'bg-nz-surface-high border-nz-outline text-nz-on-surface'
                    : 'bg-nz-surface/70 border-nz-outline-variant text-nz-on-surface-variant hover:text-nz-on-surface'
                }`}
              >
                <span
                  aria-hidden="true"
                  className="w-2.5 h-2.5 rounded-full border border-nz-outline-variant shrink-0"
                  style={{ backgroundColor: tokens.gold }}
                />
                <span>
                  {t.secondaryColor}
                  <span className="text-nz-on-surface-variant/80">
                    {' · '}
                    {isSecondaryAuto ? (isAr ? 'تلقائي' : 'Auto') : secondaryStatusLabel}
                  </span>
                </span>
                <Icon name={advancedColorsOpen ? 'chevron_up' : 'chevron_down'} size={12} />
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {ACCENT_PRESETS.map((preset) => {
                const selected = tokens.primaryContainer.toLowerCase() === preset.hex.toLowerCase();
                return (
                  <button
                    key={preset.name}
                    type="button"
                    aria-label={preset.name}
                    aria-pressed={selected}
                    title={isAr ? preset.nameAr : preset.name}
                    onClick={() =>
                      updatePreferences({
                        accentColor: preset.hex,
                        accentPresetName: preset.name,
                      })
                    }
                    className={`nz-swatch-btn w-8 h-8 rounded-full flex items-center justify-center ${
                      selected ? 'border-2 border-nz-on-surface ring-2 ring-nz-primary/30' : 'border border-nz-outline-variant'
                    }`}
                    style={{ backgroundColor: preset.hex, color: pickReadableInkOnColor(preset.hex) }}
                  >
                    {selected && <Icon name="check" size={14} strokeWidth={2.8} />}
                  </button>
                );
              })}
              <CustomColorPicker
                value={p.accentColor}
                variant="accent"
                isAr={isAr}
                label={isAr ? 'اختر لون تمييز مخصص' : 'Custom accent color'}
                triggerLabel={t.custom}
                templates={ACCENT_PRESETS}
                isCustomActive={p.accentPresetName === 'Custom'}
                contrastAgainst={tokens.surface}
                onPreviewChange={(hex) => {
                  applyThemeTokensToRoot(
                    document.documentElement,
                    resolveThemeTokens({
                      theme: p.theme,
                      bgColor: p.bgColor,
                      accentColor: hex,
                      secondaryColorMode: p.secondaryColorMode,
                      secondaryColor: p.secondaryColor,
                    })
                  );
                }}
                onChange={(hex, meta) => {
                  updatePreferences({
                    accentColor: hex,
                    accentPresetName: meta?.templateName ?? 'Custom',
                  });
                }}
              />
            </div>

            {advancedColorsOpen && (
              <div className="mt-1 p-3 rounded-[var(--nz-radius)] bg-nz-surface/85 border border-nz-outline-variant flex flex-col gap-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-label text-label-sm text-nz-on-surface">{t.secondaryAutoLabel}</span>
                  <ToggleSwitch
                    checked={isSecondaryAuto}
                    onChange={(nextAuto) => {
                      const fallbackHex = isSecondaryAuto ? tokens.gold : p.secondaryColor || tokens.gold;
                      const matchedPreset = SECONDARY_PRESETS.find(
                        (s) => s.hex.toLowerCase() === fallbackHex.toLowerCase()
                      );
                      updatePreferences({
                        secondaryColorMode: nextAuto ? 'auto' : 'custom',
                        secondaryColorUserSet: true,
                        secondaryColor: fallbackHex,
                        secondaryPresetName: matchedPreset?.name ?? (p.secondaryPresetName || 'Custom'),
                      });
                    }}
                    label={t.secondaryAutoLabel}
                  />
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-nz-outline-variant/60">
                  {SECONDARY_PRESETS.map((preset) => {
                    const selected =
                      !isSecondaryAuto && p.secondaryColor.toLowerCase() === preset.hex.toLowerCase();
                    return (
                      <button
                        key={preset.name}
                        type="button"
                        aria-label={preset.name}
                        aria-pressed={selected}
                        title={isAr ? preset.nameAr : preset.name}
                        onClick={() =>
                          updatePreferences({
                            secondaryColorMode: 'custom',
                            secondaryColorUserSet: true,
                            secondaryColor: preset.hex,
                            secondaryPresetName: preset.name,
                          })
                        }
                        className={`nz-swatch-btn w-7 h-7 rounded-full flex items-center justify-center ${
                          selected
                            ? 'border-2 border-nz-on-surface ring-2 ring-nz-primary/30'
                            : 'border border-nz-outline-variant'
                        }`}
                        style={{ backgroundColor: preset.hex, color: pickReadableInkOnColor(preset.hex) }}
                      >
                        {selected && <Icon name="check" size={12} strokeWidth={2.8} />}
                      </button>
                    );
                  })}
                  <CustomColorPicker
                    value={p.secondaryColor || tokens.gold}
                    variant="secondary"
                    isAr={isAr}
                    compact
                    label={isAr ? 'اختر لوناً ثانوياً مخصصاً' : 'Custom secondary color'}
                    triggerLabel={t.custom}
                    templates={SECONDARY_PRESETS}
                    isCustomActive={!isSecondaryAuto && p.secondaryPresetName === 'Custom'}
                    contrastAgainst={tokens.surface}
                    onPreviewChange={(hex) => {
                      applyThemeTokensToRoot(
                        document.documentElement,
                        resolveThemeTokens({
                          theme: p.theme,
                          bgColor: p.bgColor,
                          accentColor: p.accentColor,
                          secondaryColorMode: 'custom',
                          secondaryColor: hex,
                        })
                      );
                    }}
                    onChange={(hex, meta) => {
                      updatePreferences({
                        secondaryColorMode: 'custom',
                        secondaryColorUserSet: true,
                        secondaryColor: hex,
                        secondaryPresetName: meta?.templateName ?? 'Custom',
                      });
                    }}
                  />
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Visual Background Style Picker */}
        <div id="pref-bg-style" className="relative z-10 flex flex-col gap-2.5 scroll-mt-[84px] rounded-[var(--nz-radius)]">
          <div className="flex items-center justify-between">
            <span className="font-label text-label-sm text-nz-on-surface-variant">{t.bgStyle}</span>
            <span className="font-mono text-mono-sm text-nz-on-surface-variant">{t.stylesCount}</span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-gutter-sm">
            {styleOptions.map((opt) => {
              const active = p.bgStyle === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => updatePreferences({ bgStyle: opt.id })}
                  className={`nz-choice-btn flex flex-col gap-1.5 p-2 rounded-[var(--nz-radius-md)] text-start transition-all duration-150 ${
                    active
                      ? 'bg-nz-surface-high border-2 border-nz-primary shadow-sm'
                      : 'bg-nz-surface border border-nz-outline-variant hover:border-nz-outline hover:-translate-y-0.5'
                  }`}
                >
                  <div
                    className={`w-full h-16 rounded-[var(--nz-radius)] bg-nz-bg border overflow-hidden relative ${
                      active ? 'border-nz-primary/40' : 'border-nz-outline-variant/70'
                    } ${opt.id === 'moving-glow' ? 'nz-preview-moving-glow' : ''}`}
                    style={opt.previewStyle}
                  />
                  <span
                    className={`font-label text-label-sm ${
                      active ? 'text-nz-primary' : 'text-nz-on-surface'
                    }`}
                  >
                    {opt.label}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Pattern Intensity, Text Size, Corner Style, Sidebar */}
        <div id="pref-layout-options" className="relative z-10 grid grid-cols-1 sm:grid-cols-2 gap-gutter-md scroll-mt-[84px] rounded-[var(--nz-radius)]">
          <div className="flex flex-col gap-1.5">
            <span className="font-label text-label-sm text-nz-on-surface-variant">{t.patternIntensity}</span>
            <CustomSelect<PatternIntensity>
              value={p.patternIntensity}
              onChange={(val) => updatePreferences({ patternIntensity: val })}
              ariaLabel={t.patternIntensity}
              className="w-full"
              options={[
                { value: 'subtle', label: isAr ? 'خفيف' : 'Subtle', badge: '5%' },
                { value: 'medium', label: isAr ? 'متوسط' : 'Medium', badge: '10%' },
                { value: 'vivid', label: isAr ? 'واضح' : 'Vivid', badge: '16%' },
              ]}
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <span className="font-label text-label-sm text-nz-on-surface-variant">{t.textSize}</span>
            <CustomSelect<TextSize>
              value={p.textSize}
              onChange={(val) => updatePreferences({ textSize: val })}
              ariaLabel={t.textSize}
              className="w-full"
              options={[
                { value: 'default', label: isAr ? 'افتراضي (100%)' : 'Default (100%)' },
                { value: 'compact', label: isAr ? 'مضغوط (90%)' : 'Compact (90%)' },
                { value: 'large', label: isAr ? 'كبير (112%)' : 'Large (112%)' },
              ]}
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <span className="font-label text-label-sm text-nz-on-surface-variant">{t.cornerRoundness}</span>
            <CustomSelect<CornerRoundness>
              value={p.cornerRoundness}
              onChange={(val) => updatePreferences({ cornerRoundness: val })}
              ariaLabel={t.cornerRoundness}
              className="w-full"
              options={[
                { value: 'rounded', label: isAr ? 'مستدير (8px)' : 'Rounded (8px)', badge: '8px' },
                { value: 'sharp', label: isAr ? 'حاد (4px)' : 'Sharp (4px)', badge: '4px' },
                { value: 'soft', label: isAr ? 'ناعم (12px)' : 'Soft (12px)', badge: '12px' },
              ]}
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <span className="font-label text-label-sm text-nz-on-surface-variant">{t.sidebarDefault}</span>
            <CustomSelect<SidebarDefault>
              value={p.sidebarDefault}
              onChange={(val) => updatePreferences({ sidebarDefault: val })}
              ariaLabel={t.sidebarDefault}
              className="w-full"
              options={[
                { value: 'expanded', label: isAr ? 'موسعة' : 'Expanded', icon: 'right_panel_close' },
                { value: 'collapsed', label: isAr ? 'مطوية' : 'Collapsed', icon: 'left_panel_close' },
              ]}
            />
          </div>
        </div>
      </section>

      {/* 2. Profile & Goals */}
      <section id="pref-profile" className="flex flex-col gap-gutter-md pb-gutter-xl border-b border-nz-outline-variant scroll-mt-[72px]">
        <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
          <div className="flex flex-col gap-0.5">
            <h2 className="font-display text-title-lg text-nz-on-surface">{t.profileTitle}</h2>
            <p className="font-body text-body-md text-nz-on-surface-variant">{t.profileDesc}</p>
          </div>
          <span className="px-gutter-md py-1 rounded-full bg-nz-surface border border-nz-outline-variant font-mono text-mono-sm text-nz-primary tabular-nums">
            {isAr
              ? `المستوى ${levelInfo.level} · ${data.xp.toLocaleString()} XP`
              : `Level ${levelInfo.level} · ${data.xp.toLocaleString()} XP`}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-sm text-nz-on-surface-variant">{t.yourName}</span>
            <input
              type="text"
              value={p.userName}
              maxLength={24}
              placeholder={isAr ? 'اسمك…' : 'Your name…'}
              onChange={(e) => updatePreferences({ userName: e.target.value })}
              className={selectCls}
            />
          </label>
          <div className="flex flex-col gap-1.5">
            <span className="font-label text-label-sm text-nz-on-surface-variant">{t.weeklyGoal}</span>
            <NumberStepper
              min={1}
              max={200}
              step={1}
              ariaLabel={t.weeklyGoal}
              value={p.weeklyGoal}
              onChange={(val) => updatePreferences({ weeklyGoal: val })}
              className="w-full"
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <span className="font-label text-label-sm text-nz-on-surface-variant">{t.dailyFocusTarget}</span>
            <NumberStepper
              min={15}
              max={600}
              step={15}
              ariaLabel={t.dailyFocusTarget}
              value={p.dailyFocusTarget}
              onChange={(val) => updatePreferences({ dailyFocusTarget: val })}
              className="w-full"
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <span className="font-label text-label-sm text-nz-on-surface-variant">{t.weekStartsOn}</span>
            <CustomSelect<WeekStart>
              value={p.weekStartsOn}
              onChange={(val) => updatePreferences({ weekStartsOn: val })}
              ariaLabel={t.weekStartsOn}
              className="w-full"
              options={[
                { value: 'saturday', label: isAr ? 'السبت' : 'Saturday' },
                { value: 'sunday', label: isAr ? 'الأحد' : 'Sunday' },
                { value: 'monday', label: isAr ? 'الاثنين' : 'Monday' },
              ]}
            />
          </div>
        </div>
      </section>

      {/* 3. Alarms & Focus */}
      <section id="pref-alarms" className="flex flex-col gap-gutter-md pb-gutter-xl border-b border-nz-outline-variant scroll-mt-[72px]">
        <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
          <div className="flex flex-col gap-0.5">
            <h2 className="font-display text-title-lg text-nz-on-surface">{t.alarmsTitle}</h2>
            <p className="font-body text-body-md text-nz-on-surface-variant">{t.alarmsDesc}</p>
          </div>
          <button
            type="button"
            onClick={async () => {
              await pushNotification(
                isAr ? 'إشعار تجريبي' : 'Nazmli Alert Test',
                isAr
                  ? 'مثال على إشعار داخل التطبيق.'
                  : 'Sample in-app notification.',
                'task',
                true,
                { force: true }
              );
            }}
            className="nz-btn-secondary inline-flex items-center gap-1.5 px-gutter-md py-1.5 rounded-[var(--nz-radius)] bg-nz-surface-high border border-nz-outline-variant text-nz-primary hover:text-nz-primary font-label text-label-sm whitespace-nowrap"
          >
            <Icon name="notifications_active" size={14} />
            <span>{isAr ? 'اختبار الإشعار' : 'Test Alert'}</span>
          </button>
        </div>

        <div className="flex flex-col divide-y divide-nz-outline-variant border-y border-nz-outline-variant">
          <div id="pref-task-reminder" className="nz-switch-row py-3 px-2 -mx-2 rounded-[var(--nz-radius)] flex flex-wrap items-center justify-between gap-gutter-sm scroll-mt-[84px]">
            <span className="font-body text-body-md text-nz-on-surface">{t.remindTaskStart}</span>
            <div className="flex items-center gap-gutter-sm">
              <CustomSelect<TaskLeadTime>
                ariaLabel={isAr ? 'توقيت تنبيه المهمة' : 'Task reminder lead time'}
                value={p.taskLeadTime}
                onChange={(val) => updatePreferences({ taskLeadTime: val })}
                size="sm"
                mono
                className="min-w-[126px]"
                options={[
                  { value: '0', label: isAr ? 'عند البدء' : 'At start' },
                  { value: '5', label: isAr ? 'قبل ٥ دقائق' : '5m before' },
                  { value: '10', label: isAr ? 'قبل ١٠ دقائق' : '10m before' },
                ]}
              />
              <ToggleSwitch
                checked={p.remindTaskStart}
                onChange={(v) => updatePreferences({ remindTaskStart: v })}
                label={t.remindTaskStart}
              />
            </div>
          </div>

          <div id="pref-evening-review" className="nz-switch-row py-3 px-2 -mx-2 rounded-[var(--nz-radius)] flex flex-wrap items-center justify-between gap-gutter-sm scroll-mt-[84px]">
            <span className="font-body text-body-md text-nz-on-surface">{t.eveningReview}</span>
            <div className="flex items-center gap-gutter-md">
              <TimePickerField
                ariaLabel={isAr ? 'وقت المراجعة المسائية' : 'Evening review time'}
                value={p.eveningReviewTime}
                onChange={(value) => updatePreferences({ eveningReviewTime: value })}
                isAr={isAr}
                className="px-2 py-0.5 rounded-[var(--nz-radius-sm)] bg-nz-surface border border-nz-outline-variant font-mono text-mono-sm text-nz-on-surface-variant tabular-nums focus:outline-none focus-visible:ring-2 focus-visible:ring-nz-primary"
              />
              <ToggleSwitch
                checked={p.eveningReviewEnabled}
                onChange={(v) => updatePreferences({ eveningReviewEnabled: v })}
                label={t.eveningReview}
              />
            </div>
          </div>

          <div id="pref-auto-breaks" className="nz-switch-row py-3 px-2 -mx-2 rounded-[var(--nz-radius)] flex items-center justify-between gap-gutter-md scroll-mt-[84px]">
            <span className="font-body text-body-md text-nz-on-surface">{t.autoStartBreaks}</span>
            <ToggleSwitch
              checked={p.autoStartBreaks}
              onChange={(v) => updatePreferences({ autoStartBreaks: v })}
              label={t.autoStartBreaks}
            />
          </div>
        </div>

        <div id="pref-alarm-tone" className="grid grid-cols-1 sm:grid-cols-[1fr_130px_auto] items-end gap-gutter-md scroll-mt-[84px] rounded-[var(--nz-radius)]">
          <div className="flex flex-col gap-1.5">
            <span className="font-label text-label-sm text-nz-on-surface-variant">{t.alarmTone}</span>
            <CustomSelect<AlarmTone>
              value={p.alarmTone}
              onChange={(val) => updatePreferences({ alarmTone: val })}
              ariaLabel={t.alarmTone}
              className="w-full"
              options={[
                { value: 'soft-bell', label: isAr ? 'جرس هادئ' : 'Soft Bell', icon: 'notifications' },
                { value: 'warm-chime', label: isAr ? 'رنين دافئ' : 'Warm Chime', icon: 'volume_up' },
                { value: 'fajr-flute', label: isAr ? 'ناي الفجر' : 'Fajr Flute', icon: 'spa' },
              ]}
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <span className="font-label text-label-sm text-nz-on-surface-variant">{t.length}</span>
            <CustomSelect<string>
              value={String(p.alarmLength)}
              onChange={(val) => updatePreferences({ alarmLength: Number(val) as AlarmLength })}
              ariaLabel={t.length}
              mono
              className="w-full"
              options={[
                { value: '10', label: isAr ? '١٠ ثوانٍ' : '10s' },
                { value: '20', label: isAr ? '٢٠ ثانية' : '20s' },
                { value: '30', label: isAr ? '٣٠ ثانية' : '30s' },
              ]}
            />
          </div>
          <button
            type="button"
            onClick={() => {
              playAlarmTone(p.alarmTone, p.alarmLength);
              showToast(
                isAr ? 'جاري معاينة نغمة التنبيه' : `Previewing ${p.alarmTone.replace('-', ' ')}`,
                'info'
              );
            }}
            className="nz-btn-secondary px-gutter-md py-2 rounded-[var(--nz-radius)] bg-nz-surface-high border border-nz-outline-variant text-nz-primary hover:text-nz-primary font-label text-label-sm inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
          >
            <Icon name="play_arrow" size={15} />
            <span>{t.preview}</span>
          </button>
        </div>

        {/* Smart Companion & Follow-Ups */}
        <div id="pref-companion" className="mt-2 rounded-[var(--nz-radius-md)] border border-nz-primary/25 bg-nz-surface-low p-4 flex flex-col gap-3.5 scroll-mt-[84px]">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-start gap-2.5 min-w-0">
              <span className="w-8 h-8 rounded-[var(--nz-radius)] bg-nz-primary/12 border border-nz-primary/30 flex items-center justify-center shrink-0 mt-0.5">
                <Icon name="auto_awesome" size={15} className="text-nz-primary" />
              </span>
              <div className="flex flex-col gap-0.5 min-w-0">
                <span className="font-display text-[16px] text-nz-on-surface">{t.proactiveTitle}</span>
                <span className="font-body text-[12.5px] text-nz-on-surface-variant">{t.proactiveDesc}</span>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                data-testid="try-checkin-btn"
                onClick={() => void triggerProactiveCheckInNow()}
                className="nz-btn-secondary inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[var(--nz-radius-sm)] bg-nz-surface border border-nz-outline-variant font-label text-[12px] font-medium text-nz-primary"
              >
                <Icon name="auto_awesome" size={13} />
                <span>{t.testSmartCheckIn}</span>
              </button>
              <ToggleSwitch
                checked={p.proactiveCheckInsEnabled}
                onChange={(v) => updatePreferences({ proactiveCheckInsEnabled: v })}
                label={t.proactiveToggle}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-nz-outline-variant/60">
            <div className="flex flex-col gap-1.5">
              <span className="font-label text-[11.5px] text-nz-on-surface-variant">{t.proactivePacing}</span>
              <CustomSelect<ProactivePacing>
                ariaLabel={t.proactivePacing}
                value={p.proactivePacing}
                onChange={(val) => updatePreferences({ proactivePacing: val })}
                size="sm"
                className="w-full"
                options={[
                  { value: 'gentle', label: t.proactiveGentle },
                  { value: 'balanced', label: t.proactiveBalanced },
                ]}
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <span className="font-label text-[11.5px] text-nz-on-surface-variant">{t.missedTaskGrace}</span>
              <CustomSelect<string>
                ariaLabel={t.missedTaskGrace}
                value={String(p.missedTaskFollowUpMin)}
                onChange={(val) =>
                  updatePreferences({
                    missedTaskFollowUpMin: val === '15' ? 15 : val === '30' ? 30 : 20,
                  })
                }
                size="sm"
                mono
                className="w-full"
                options={[
                  { value: '15', label: isAr ? 'بعد ١٥ دقيقة' : 'After 15m' },
                  { value: '20', label: isAr ? 'بعد ٢٠ دقيقة' : 'After 20m' },
                  { value: '30', label: isAr ? 'بعد ٣٠ دقيقة' : 'After 30m' },
                ]}
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <span className="font-label text-[11.5px] text-nz-on-surface-variant">{t.habitNudgeTime}</span>
              <TimePickerField
                ariaLabel={t.habitNudgeTime}
                value={p.habitNudgeTime}
                onChange={(value) => updatePreferences({ habitNudgeTime: value })}
                isAr={isAr}
                className="w-full px-2.5 py-1.5 rounded-[var(--nz-radius)] bg-nz-surface border border-nz-outline-variant font-mono text-mono-sm text-nz-on-surface tabular-nums focus:outline-none focus-visible:ring-2 focus-visible:ring-nz-primary"
              />
            </div>
          </div>

          {!isNativeHostAvailable() && (
            <div className="pt-2.5 border-t border-nz-outline-variant/60 flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex flex-col gap-0.5 min-w-0">
                <span className="font-label text-[13px] font-medium text-nz-on-surface">
                  {t.browserNotifications}
                </span>
                <span className="font-body text-[12px] text-nz-on-surface-variant">
                  {browserNotificationPermission === 'denied'
                    ? isAr
                      ? 'تم حظر إشعارات المتصفح من إعدادات الموقع.'
                      : 'Browser notifications are currently blocked in site settings.'
                    : t.browserNotificationsDesc}
                </span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {browserNotificationPermission !== 'granted' && browserNotificationPermission !== 'unsupported' && browserNotificationPermission !== 'denied' && (
                  <button
                    type="button"
                    onClick={() => void enableBrowserNotifications()}
                    className="nz-btn-secondary px-2.5 py-1 rounded-[var(--nz-radius-sm)] bg-nz-surface border border-nz-primary/35 font-label text-[12px] font-medium text-nz-primary"
                  >
                    {t.enableBrowserAlerts}
                  </button>
                )}
                <ToggleSwitch
                  checked={p.browserNotificationsEnabled && browserNotificationPermission === 'granted'}
                  onChange={(next) => {
                    if (next && browserNotificationPermission !== 'granted') {
                      void enableBrowserNotifications();
                    } else {
                      updatePreferences({ browserNotificationsEnabled: next });
                    }
                  }}
                  label={t.browserNotifications}
                />
              </div>
            </div>
          )}
        </div>

        {/* Signature Sound Cues (pure harmonic tones — NO spoken lines, NO ambient loops) */}
        <div id="pref-sound-cues" className="mt-2 rounded-[var(--nz-radius-md)] border border-nz-primary/25 bg-nz-surface-low p-4 flex flex-col gap-3.5 scroll-mt-[84px]">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-start gap-2.5 min-w-0">
              <span className="w-8 h-8 rounded-[var(--nz-radius)] bg-nz-primary/12 border border-nz-primary/30 flex items-center justify-center shrink-0 mt-0.5">
                <Icon name="volume_up" size={15} className="text-nz-primary" />
              </span>
              <div className="flex flex-col gap-0.5 min-w-0">
                <span className="font-display text-[16px] text-nz-on-surface">{t.voiceCuesTitle}</span>
                <span className="font-body text-[12.5px] text-nz-on-surface-variant">{t.voiceCuesDesc}</span>
              </div>
            </div>
            <ToggleSwitch
              checked={p.voiceCuesEnabled}
              onChange={(v) => updatePreferences({ voiceCuesEnabled: v })}
              label={t.voiceCuesEnable}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-nz-outline-variant/60">
            <div className="flex flex-col gap-1.5">
              <span className="font-label text-[11.5px] text-nz-on-surface-variant">{t.voiceSelect}</span>
              <CustomSelect<string>
                value={normalizeSoundStyle(p.voiceCuesName)}
                onChange={(style) => {
                  updatePreferences({ voiceCuesName: style });
                  playVoiceCue('pomodoro-start', { ...p, voiceCuesName: style }, true);
                }}
                ariaLabel={t.voiceSelect}
                className="w-full"
                options={SOUND_STYLE_OPTIONS.map((opt) => ({
                  value: opt.id,
                  label: isAr ? opt.labelAr : opt.labelEn,
                  icon: 'volume_up',
                }))}
              />
            </div>

            <label className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between">
                <span className="font-label text-[11.5px] text-nz-on-surface-variant">{t.voiceVolume}</span>
                <span className="font-mono text-[11.5px] text-nz-primary tabular-nums">
                  {Math.round(p.voiceCuesVolume * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0.1}
                max={1}
                step={0.05}
                value={p.voiceCuesVolume}
                onChange={(e) => updatePreferences({ voiceCuesVolume: Number(e.target.value) })}
                className="nz-slider w-full mt-2"
                style={{
                  background: `linear-gradient(${isAr ? 'to left' : 'to right'}, var(--nz-primary) 0%, var(--nz-primary) ${Math.round(
                    ((p.voiceCuesVolume - 0.1) / 0.9) * 100
                  )}%, var(--nz-surface-highest) ${Math.round(
                    ((p.voiceCuesVolume - 0.1) / 0.9) * 100
                  )}%, var(--nz-surface-highest) 100%)`,
                }}
              />
            </label>
          </div>

          <div className="divide-y divide-nz-outline-variant/55 border-y border-nz-outline-variant/55">
            {(
              [
                {
                  key: 'voiceCueOnPomodoro' as const,
                  label: t.voiceOnPomodoro,
                  cue: 'pomodoro-start' as VoiceCueKind,
                },
                {
                  key: 'voiceCueOnTaskDone' as const,
                  label: t.voiceOnTaskDone,
                  cue: 'task-done' as VoiceCueKind,
                },
                {
                  key: 'voiceCueOnTasbihComplete' as const,
                  label: t.voiceOnTasbih,
                  cue: 'tasbih-complete' as VoiceCueKind,
                },
              ]
            ).map((row) => (
              <div key={row.key} className="nz-switch-row py-2.5 px-2 -mx-2 rounded-[var(--nz-radius)] flex items-center justify-between gap-2">
                <span className="font-body text-[13px] text-nz-on-surface">{row.label}</span>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => playVoiceCue(row.cue, p, true)}
                    className="nz-glow-chip px-2 py-1 rounded-[var(--nz-radius-sm)] bg-nz-surface border border-nz-outline-variant text-nz-on-surface-variant hover:text-nz-primary font-label text-[11px] inline-flex items-center gap-1"
                  >
                    <Icon name="play_arrow" size={11} />
                    <span>{t.testReminder}</span>
                  </button>
                  <ToggleSwitch
                    checked={p[row.key]}
                    onChange={(v) => updatePreferences({ [row.key]: v })}
                    label={row.label}
                  />
                </div>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'pomodoro-start', label: isAr ? 'بدء التركيز' : 'Focus start' },
                { id: 'pomodoro-pause', label: isAr ? 'إيقاف مؤقت' : 'Pause' },
                { id: 'break-start', label: isAr ? 'استراحة' : 'Break' },
                { id: 'focus-complete', label: isAr ? 'اكتمال الجلسة' : 'Session complete' },
                { id: 'task-done', label: isAr ? 'إنجاز مهمة' : 'Task done' },
                { id: 'tasbih-complete', label: isAr ? 'اكتمال التسبيح' : 'Tasbih cycle' },
              ] as Array<{ id: VoiceCueKind; label: string }>
            ).map((btn) => (
              <button
                key={btn.id}
                type="button"
                onClick={() => playVoiceCue(btn.id, p, true)}
                className="nz-glow-chip px-2.5 py-1 rounded-[var(--nz-radius-sm)] bg-nz-surface border border-nz-outline-variant text-nz-on-surface hover:text-nz-primary font-label text-[11.5px] inline-flex items-center gap-1"
              >
                <Icon name="volume_up" size={11} />
                <span>{btn.label}</span>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* 4. Islamic Notifications & Prayer Times */}
      <section id="pref-islamic" className="flex flex-col gap-gutter-lg pb-gutter-xl border-b border-nz-outline-variant scroll-mt-[72px]">
        <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
          <div className="flex flex-col gap-0.5">
            <h2 className="font-display text-title-lg text-nz-on-surface">{t.islamicTitle}</h2>
            <p className="font-body text-body-md text-nz-on-surface-variant">{t.islamicDesc}</p>
          </div>
          <span className="font-mono text-mono-sm text-nz-primary tabular-nums">
            {isAr
              ? `القادمة: ${prayers.nextPrayer.labelAr} ${prayers.nextPrayer.time}`
              : `Next: ${prayers.nextPrayer.label} ${prayers.nextPrayer.time}`}
          </span>
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-3 gap-gutter-md">
          {/* Ayah Customization Card */}
          <div id="pref-ayah-reminders" className="rounded-[var(--nz-radius-md)] border border-nz-primary/25 bg-nz-surface-low p-4 flex flex-col gap-3 scroll-mt-[84px]">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <Icon name="menu_book" size={15} className="text-nz-primary shrink-0" />
                <span className="font-label text-label-lg font-semibold text-nz-on-surface truncate">
                  {t.ayahEvery}
                </span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span className="font-mono text-[11.5px] text-nz-primary tabular-nums">
                  {formatCadenceShort(p.ayahEvery, p.ayahCustomMinutes, p.language)}
                </span>
                <button
                  type="button"
                  onClick={() => void triggerAyahNow()}
                  className="nz-btn-secondary px-2 py-0.5 rounded-[var(--nz-radius-sm)] bg-nz-surface border border-nz-outline-variant text-nz-on-surface hover:text-nz-primary font-label text-[11px]"
                >
                  {t.testReminder}
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <CustomSelect<Cadence>
                ariaLabel={t.ayahEvery}
                value={p.ayahEvery}
                onChange={(val) => updatePreferences({ ayahEvery: val })}
                className="flex-1 min-w-[140px]"
                options={CADENCE_PRESETS.map((opt) => ({
                  value: opt.value,
                  label: p.language === 'ar' ? opt.labelAr : opt.labelEn,
                  icon: opt.value === 'off' ? 'notifications_off' : opt.value === 'custom' ? 'tune' : 'clock',
                }))}
              />

              {p.ayahEvery === 'custom' && (
                <div className="flex items-center gap-1.5">
                  <NumberStepper
                    min={ayahUnit === 'h' ? 1 : 5}
                    max={ayahUnit === 'h' ? 24 : 1440}
                    step={ayahUnit === 'h' ? 0.5 : 5}
                    allowDecimal={ayahUnit === 'h'}
                    ariaLabel={`${t.ayahEvery} ${t.customInterval}`}
                    value={ayahUnit === 'h' ? Number((p.ayahCustomMinutes / 60).toFixed(2)) : p.ayahCustomMinutes}
                    onChange={(raw) =>
                      updatePreferences({
                        ayahCustomMinutes: clampCustomCadenceMinutes(ayahUnit === 'h' ? raw * 60 : raw),
                      })
                    }
                    className="w-[126px]"
                  />
                  <CustomSelect<'m' | 'h'>
                    ariaLabel={isAr ? 'وحدة تكرار الآية' : 'Ayah custom unit'}
                    value={ayahUnit}
                    onChange={setAyahUnit}
                    className="min-w-[82px]"
                    options={[
                      { value: 'm', label: t.minutesUnit },
                      { value: 'h', label: t.hoursUnit },
                    ]}
                  />
                </div>
              )}
            </div>

            {p.ayahEvery !== 'off' && (
              <div className="grid grid-cols-2 gap-2 pt-2 border-t border-nz-outline-variant/60">
                <div className="flex flex-col gap-1">
                  <span className="font-label text-[11px] text-nz-on-surface-variant">{t.contentMode}</span>
                  <CustomSelect<ReminderDisplayMode>
                    value={p.ayahDisplayMode}
                    onChange={(val) => updatePreferences({ ayahDisplayMode: val })}
                    ariaLabel={t.contentMode}
                    size="sm"
                    className="w-full"
                    options={[
                      { value: 'both', label: t.displayBoth },
                      { value: 'arabic', label: t.displayArabic },
                      { value: 'translation', label: t.displayTranslation },
                    ]}
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <span className="font-label text-[11px] text-nz-on-surface-variant">{t.orderMode}</span>
                  <CustomSelect<ReminderOrder>
                    value={p.ayahOrder}
                    onChange={(val) => updatePreferences({ ayahOrder: val })}
                    ariaLabel={t.orderMode}
                    size="sm"
                    className="w-full"
                    options={[
                      { value: 'random', label: t.orderRandom },
                      { value: 'sequential', label: t.orderSequential },
                    ]}
                  />
                </div>
              </div>
            )}
          </div>

          {/* Azkar Customization Card */}
          <div id="pref-azkar-reminders" className="rounded-[var(--nz-radius-md)] border border-gold/25 bg-nz-surface-low p-4 flex flex-col gap-3 scroll-mt-[84px]">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <Icon name="spa" size={15} className="text-gold shrink-0" />
                <span className="font-label text-label-lg font-semibold text-nz-on-surface truncate">
                  {t.azkarEvery}
                </span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span className="font-mono text-[11.5px] text-gold tabular-nums">
                  {formatCadenceShort(p.azkarEvery, p.azkarCustomMinutes, p.language)}
                </span>
                <button
                  type="button"
                  onClick={() => void triggerAzkarNow()}
                  className="nz-btn-gold px-2 py-0.5 rounded-[var(--nz-radius-sm)] bg-nz-surface border border-nz-outline-variant text-nz-on-surface font-label text-[11px]"
                >
                  {t.testReminder}
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <CustomSelect<Cadence>
                ariaLabel={t.azkarEvery}
                value={p.azkarEvery}
                onChange={(val) => updatePreferences({ azkarEvery: val })}
                accent="gold"
                className="flex-1 min-w-[140px]"
                options={CADENCE_PRESETS.map((opt) => ({
                  value: opt.value,
                  label: p.language === 'ar' ? opt.labelAr : opt.labelEn,
                  icon: opt.value === 'off' ? 'notifications_off' : opt.value === 'custom' ? 'tune' : 'clock',
                }))}
              />

              {p.azkarEvery === 'custom' && (
                <div className="flex items-center gap-1.5">
                  <NumberStepper
                    min={azkarUnit === 'h' ? 1 : 5}
                    max={azkarUnit === 'h' ? 24 : 1440}
                    step={azkarUnit === 'h' ? 0.5 : 5}
                    allowDecimal={azkarUnit === 'h'}
                    ariaLabel={`${t.azkarEvery} ${t.customInterval}`}
                    value={azkarUnit === 'h' ? Number((p.azkarCustomMinutes / 60).toFixed(2)) : p.azkarCustomMinutes}
                    onChange={(raw) =>
                      updatePreferences({
                        azkarCustomMinutes: clampCustomCadenceMinutes(azkarUnit === 'h' ? raw * 60 : raw),
                      })
                    }
                    className="w-[126px]"
                  />
                  <CustomSelect<'m' | 'h'>
                    ariaLabel={isAr ? 'وحدة تكرار الأذكار' : 'Azkar custom unit'}
                    value={azkarUnit}
                    onChange={setAzkarUnit}
                    accent="gold"
                    className="min-w-[82px]"
                    options={[
                      { value: 'm', label: t.minutesUnit },
                      { value: 'h', label: t.hoursUnit },
                    ]}
                  />
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-2 border-t border-nz-outline-variant/60">
              <div className="flex flex-col gap-1">
                <span className="font-label text-[11px] text-nz-on-surface-variant">{t.azkarCategoryFilter}</span>
                <CustomSelect<AzkarFilter>
                  value={p.azkarFilter}
                  onChange={(val) => updatePreferences({ azkarFilter: val })}
                  ariaLabel={t.azkarCategoryFilter}
                  accent="gold"
                  size="sm"
                  className="w-full"
                  options={[
                    { value: 'all', label: t.filterAll },
                    { value: 'morning', label: t.filterMorning },
                    { value: 'evening', label: t.filterEvening },
                    { value: 'daily', label: t.filterDaily },
                  ]}
                />
              </div>
              <div className="flex flex-col gap-1">
                <span className="font-label text-[11px] text-nz-on-surface-variant">{t.contentMode}</span>
                <CustomSelect<ReminderDisplayMode>
                  value={p.azkarDisplayMode}
                  onChange={(val) => updatePreferences({ azkarDisplayMode: val })}
                  ariaLabel={t.contentMode}
                  accent="gold"
                  size="sm"
                  className="w-full"
                  options={[
                    { value: 'both', label: t.displayBoth },
                    { value: 'arabic', label: t.displayArabic },
                    { value: 'translation', label: t.displayTranslation },
                  ]}
                />
              </div>
              <div className="flex flex-col gap-1">
                <span className="font-label text-[11px] text-nz-on-surface-variant">{t.orderMode}</span>
                <CustomSelect<ReminderOrder>
                  value={p.azkarOrder}
                  onChange={(val) => updatePreferences({ azkarOrder: val })}
                  ariaLabel={t.orderMode}
                  accent="gold"
                  size="sm"
                  className="w-full"
                  options={[
                    { value: 'random', label: t.orderRandom },
                    { value: 'sequential', label: t.orderSequential },
                  ]}
                />
              </div>
            </div>

            <div className="nz-switch-row pt-2 px-2 -mx-2 pb-1 rounded-[var(--nz-radius)] border-t border-nz-outline-variant/60 flex items-center justify-between gap-3">
              <span className="font-body text-[12.5px] text-nz-on-surface-variant leading-snug">
                {t.azkarAfterPrayers}
              </span>
              <ToggleSwitch
                checked={p.azkarAfterPrayers}
                onChange={(v) => updatePreferences({ azkarAfterPrayers: v })}
                label={t.azkarAfterPrayers}
              />
            </div>
          </div>

          {/* Duaa Customization Card */}
          <div id="pref-duaa-reminders" className="rounded-[var(--nz-radius-md)] border border-nz-primary/25 bg-nz-surface-low p-4 flex flex-col gap-3 scroll-mt-[84px]">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <Icon name="auto_awesome" size={15} className="text-nz-primary shrink-0" />
                <span className="font-label text-label-lg font-semibold text-nz-on-surface truncate">
                  {t.duaaEvery}
                </span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span className="font-mono text-[11.5px] text-nz-primary tabular-nums">
                  {formatCadenceShort(p.duaaEvery, p.duaaCustomMinutes, p.language)}
                </span>
                <button
                  type="button"
                  onClick={() => void triggerDuaaNow()}
                  className="nz-btn-secondary px-2 py-0.5 rounded-[var(--nz-radius-sm)] bg-nz-surface border border-nz-outline-variant text-nz-on-surface hover:text-nz-primary font-label text-[11px]"
                >
                  {t.testReminder}
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <CustomSelect<Cadence>
                ariaLabel={t.duaaEvery}
                value={p.duaaEvery}
                onChange={(val) => updatePreferences({ duaaEvery: val })}
                className="flex-1 min-w-[140px]"
                options={CADENCE_PRESETS.map((opt) => ({
                  value: opt.value,
                  label: p.language === 'ar' ? opt.labelAr : opt.labelEn,
                  icon: opt.value === 'off' ? 'notifications_off' : opt.value === 'custom' ? 'tune' : 'clock',
                }))}
              />

              {p.duaaEvery === 'custom' && (
                <div className="flex items-center gap-1.5">
                  <NumberStepper
                    min={duaaUnit === 'h' ? 1 : 5}
                    max={duaaUnit === 'h' ? 24 : 1440}
                    step={duaaUnit === 'h' ? 0.5 : 5}
                    allowDecimal={duaaUnit === 'h'}
                    ariaLabel={`${t.duaaEvery} ${t.customInterval}`}
                    value={duaaUnit === 'h' ? Number((p.duaaCustomMinutes / 60).toFixed(2)) : p.duaaCustomMinutes}
                    onChange={(raw) =>
                      updatePreferences({
                        duaaCustomMinutes: clampCustomCadenceMinutes(duaaUnit === 'h' ? raw * 60 : raw),
                      })
                    }
                    className="w-[126px]"
                  />
                  <CustomSelect<'m' | 'h'>
                    ariaLabel={isAr ? 'وحدة تكرار الدعاء' : 'Duaa custom unit'}
                    value={duaaUnit}
                    onChange={setDuaaUnit}
                    className="min-w-[82px]"
                    options={[
                      { value: 'm', label: t.minutesUnit },
                      { value: 'h', label: t.hoursUnit },
                    ]}
                  />
                </div>
              )}
            </div>

            {p.duaaEvery !== 'off' && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-2 border-t border-nz-outline-variant/60">
                <div className="flex flex-col gap-1">
                  <span className="font-label text-[11px] text-nz-on-surface-variant">{t.azkarCategoryFilter}</span>
                  <CustomSelect<DuaaFilter>
                    value={p.duaaFilter}
                    onChange={(val) => updatePreferences({ duaaFilter: val })}
                    ariaLabel={t.azkarCategoryFilter}
                    size="sm"
                    className="w-full"
                    options={[
                      { value: 'all', label: t.filterAll },
                      { value: 'quranic', label: t.filterQuranic },
                      { value: 'prophetic', label: t.filterProphetic },
                      { value: 'daily', label: t.filterDaily },
                    ]}
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <span className="font-label text-[11px] text-nz-on-surface-variant">{t.contentMode}</span>
                  <CustomSelect<ReminderDisplayMode>
                    value={p.duaaDisplayMode}
                    onChange={(val) => updatePreferences({ duaaDisplayMode: val })}
                    ariaLabel={t.contentMode}
                    size="sm"
                    className="w-full"
                    options={[
                      { value: 'both', label: t.displayBoth },
                      { value: 'arabic', label: t.displayArabic },
                      { value: 'translation', label: t.displayTranslation },
                    ]}
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <span className="font-label text-[11px] text-nz-on-surface-variant">{t.orderMode}</span>
                  <CustomSelect<ReminderOrder>
                    value={p.duaaOrder}
                    onChange={(val) => updatePreferences({ duaaOrder: val })}
                    ariaLabel={t.orderMode}
                    size="sm"
                    className="w-full"
                    options={[
                      { value: 'random', label: t.orderRandom },
                      { value: 'sequential', label: t.orderSequential },
                    ]}
                  />
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="flex flex-col divide-y divide-nz-outline-variant border-y border-nz-outline-variant">
          <div id="pref-quiet-hours" className="nz-switch-row py-3 px-2 -mx-2 rounded-[var(--nz-radius)] flex flex-wrap items-center justify-between gap-gutter-sm scroll-mt-[84px]">
            <span className="font-body text-body-md text-nz-on-surface">{t.quietHours}</span>
            <div className="flex items-center gap-gutter-sm">
              <TimePickerField
                ariaLabel={isAr ? 'بداية ساعات الهدوء' : 'Quiet hours start'}
                value={p.quietHoursStart}
                onChange={(value) => updatePreferences({ quietHoursStart: value })}
                isAr={isAr}
                className="px-2 py-0.5 rounded-[var(--nz-radius-sm)] bg-nz-surface border border-nz-outline-variant font-mono text-mono-sm text-nz-on-surface-variant tabular-nums"
              />
              <span className="text-nz-on-surface-variant">–</span>
              <TimePickerField
                ariaLabel={isAr ? 'نهاية ساعات الهدوء' : 'Quiet hours end'}
                value={p.quietHoursEnd}
                onChange={(value) => updatePreferences({ quietHoursEnd: value })}
                isAr={isAr}
                className="px-2 py-0.5 rounded-[var(--nz-radius-sm)] bg-nz-surface border border-nz-outline-variant font-mono text-mono-sm text-nz-on-surface-variant tabular-nums"
              />
              <ToggleSwitch
                checked={p.quietHoursEnabled}
                onChange={(v) => updatePreferences({ quietHoursEnabled: v })}
                label={t.quietHours}
              />
            </div>
          </div>

          <div className="nz-switch-row py-3 px-2 -mx-2 rounded-[var(--nz-radius)] flex items-center justify-between gap-gutter-md">
            <span className="font-body text-body-md text-nz-on-surface">{t.pauseDuringFocus}</span>
            <ToggleSwitch
              checked={p.pauseDuringFocus}
              onChange={(v) => updatePreferences({ pauseDuringFocus: v })}
              label={t.pauseDuringFocus}
            />
          </div>

          <div
            id="pref-show-tasbih"
            className="nz-switch-row py-3 px-2 -mx-2 rounded-[var(--nz-radius)] flex items-center justify-between gap-gutter-md scroll-mt-[84px]"
          >
            <div className="flex flex-col gap-0.5 min-w-0">
              <span className="font-body text-body-md text-nz-on-surface">{t.showTasbih}</span>
              <span className="font-body text-[12px] text-nz-on-surface-variant">{t.showTasbihDesc}</span>
            </div>
            <ToggleSwitch
              checked={p.showTasbih}
              onChange={(v) => updatePreferences({ showTasbih: v })}
              label={t.showTasbih}
            />
          </div>
        </div>

        {/* Ayah, Azkar, Duaa & Dhikr Library */}
        <div id="pref-islamic-library" className="rounded-[var(--nz-radius-md)] border border-nz-outline-variant bg-nz-surface-low p-4 flex flex-col gap-3 scroll-mt-[84px]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-[16px] text-nz-on-surface">{t.customLibraryTitle}</h3>
              <p className="font-body text-[12px] text-nz-on-surface-variant">{t.customLibraryDesc}</p>
            </div>
            <div className="inline-flex flex-wrap items-center p-0.5 rounded-[var(--nz-radius)] bg-nz-surface border border-nz-outline-variant gap-0.5">
              {(
                [
                  { id: 'ayah', label: isAr ? 'الآيات' : 'Ayahs', count: allAyat.length },
                  { id: 'azkar', label: isAr ? 'الأذكار' : 'Azkar', count: allAzkar.length },
                  { id: 'duaa', label: isAr ? 'الأدعية' : 'Duaa', count: allDuaa.length },
                  { id: 'dhikr', label: isAr ? 'التسبيح' : 'Dhikr', count: allDhikrPhrases.length },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  aria-pressed={libTab === tab.id}
                  onClick={() => setLibTab(tab.id)}
                  className={`nz-choice-btn px-2.5 py-1 rounded-[var(--nz-radius-sm)] font-label text-[11.5px] whitespace-nowrap ${
                    libTab === tab.id
                      ? 'bg-nz-surface-highest text-nz-primary font-semibold'
                      : 'text-nz-on-surface-variant'
                  }`}
                >
                  {tab.label} ({tab.count})
                </button>
              ))}
            </div>
          </div>

          {libTab === 'ayah' && (
            <div className="flex flex-col gap-3">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!newAyahAr.trim() && !newAyahEn.trim()) return;
                  addCustomAyah({
                    arabic: newAyahAr.trim() || newAyahEn.trim(),
                    translation: newAyahEn.trim() || newAyahAr.trim(),
                    ref: newAyahRef.trim() || 'Custom',
                    refAr: newAyahRef.trim() || 'مخصص',
                  });
                  setNewAyahAr('');
                  setNewAyahEn('');
                  setNewAyahRef('');
                }}
                className="grid grid-cols-1 sm:grid-cols-2 gap-2"
              >
                <input
                  type="text"
                  dir="rtl"
                  value={newAyahAr}
                  onChange={(e) => setNewAyahAr(e.target.value)}
                  placeholder={isAr ? 'النص العربي للآية...' : 'Arabic verse text...'}
                  className={selectCls}
                />
                <input
                  type="text"
                  value={newAyahEn}
                  onChange={(e) => setNewAyahEn(e.target.value)}
                  placeholder={isAr ? 'الترجمة أو المعنى...' : 'Translation / meaning...'}
                  className={selectCls}
                />
                <input
                  type="text"
                  value={newAyahRef}
                  onChange={(e) => setNewAyahRef(e.target.value)}
                  placeholder={isAr ? 'المرجع (مثال: البقرة 286)' : 'Reference (e.g. Al-Baqarah 2:286)'}
                  className={selectCls}
                />
                <button
                  type="submit"
                  className="nz-btn-glow px-3 py-2 rounded-[var(--nz-radius)] bg-nz-primary text-nz-on-primary font-label text-[12.5px] font-semibold inline-flex items-center justify-center gap-1.5"
                >
                  <Icon name="add" size={14} />
                  <span>{isAr ? 'إضافة آية' : 'Add Ayah'}</span>
                </button>
              </form>
              <div className="max-h-72 overflow-y-auto divide-y divide-nz-outline-variant/50 border-t border-nz-outline-variant/60 pe-1">
                {allAyat.map((item) => (
                  <div key={item.id} className="py-2.5 flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <p className="font-arabic text-[15.5px] leading-relaxed text-nz-on-surface" dir="rtl">{item.arabic}</p>
                      <p className="font-body text-[12px] text-nz-on-surface-variant">{item.translation}</p>
                      <span className="font-mono text-[10.5px] text-gold">
                        {isAr ? item.refAr : item.ref} {item.custom ? (isAr ? '· مخصص' : '· Custom') : ''}
                      </span>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => void sendAyahItemNow(item)}
                        title={isAr ? 'إرسال كتذكير الآن' : 'Send as alert now'}
                        className="nz-btn-secondary px-2 py-1 rounded-[var(--nz-radius-sm)] bg-nz-surface border border-nz-outline-variant/80 text-nz-on-surface-variant hover:text-nz-primary font-label text-[10.5px]"
                      >
                        {isAr ? 'إرسال' : 'Send'}
                      </button>
                      {item.custom && (
                        <button
                          type="button"
                          onClick={() => deleteCustomAyah(item.id)}
                          aria-label={isAr ? 'حذف الآية المخصصة' : 'Delete custom ayah'}
                          className="nz-icon-btn-danger w-7 h-7 rounded-[var(--nz-radius-sm)] border border-transparent text-nz-on-surface-variant flex items-center justify-center shrink-0"
                        >
                          <Icon name="delete" size={14} />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {libTab === 'azkar' && (
            <div className="flex flex-col gap-3">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!newAzkarAr.trim() && !newAzkarEn.trim()) return;
                  const catRef =
                    newAzkarCat === 'morning'
                      ? { en: 'Morning Azkar', ar: 'أذكار الصباح' }
                      : newAzkarCat === 'evening'
                        ? { en: 'Evening Azkar', ar: 'أذكار المساء' }
                        : { en: 'Custom Zikr', ar: 'ذكر مخصص' };
                  addCustomAzkar({
                    arabic: newAzkarAr.trim() || newAzkarEn.trim(),
                    translation: newAzkarEn.trim() || newAzkarAr.trim(),
                    ref: catRef.en,
                    refAr: catRef.ar,
                    category: newAzkarCat,
                  });
                  setNewAzkarAr('');
                  setNewAzkarEn('');
                }}
                className="grid grid-cols-1 sm:grid-cols-2 gap-2"
              >
                <input
                  type="text"
                  dir="rtl"
                  value={newAzkarAr}
                  onChange={(e) => setNewAzkarAr(e.target.value)}
                  placeholder={isAr ? 'نص الذكر بالعربية...' : 'Arabic remembrance...'}
                  className={selectCls}
                />
                <input
                  type="text"
                  value={newAzkarEn}
                  onChange={(e) => setNewAzkarEn(e.target.value)}
                  placeholder={isAr ? 'الترجمة أو المعنى...' : 'Translation / meaning...'}
                  className={selectCls}
                />
                <CustomSelect<AzkarCategory>
                  value={newAzkarCat}
                  onChange={setNewAzkarCat}
                  ariaLabel={t.azkarCategoryFilter}
                  accent="gold"
                  className="w-full"
                  options={[
                    { value: 'morning', label: t.filterMorning, icon: 'sunrise' },
                    { value: 'evening', label: t.filterEvening, icon: 'sunset' },
                    { value: 'daily', label: t.filterDaily, icon: 'spa' },
                  ]}
                />
                <button
                  type="submit"
                  className="nz-btn-glow-gold px-3 py-2 rounded-[var(--nz-radius)] bg-gold text-nz-on-gold font-label text-[12.5px] font-semibold inline-flex items-center justify-center gap-1.5"
                >
                  <Icon name="add" size={14} />
                  <span>{isAr ? 'إضافة ذكر' : 'Add Zikr'}</span>
                </button>
              </form>
              <div className="flex flex-wrap items-center gap-1.5">
                {(['all', 'morning', 'evening', 'daily'] as const).map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    aria-pressed={azkarLibFilter === cat}
                    onClick={() => setAzkarLibFilter(cat)}
                    className={`nz-choice-btn px-2.5 py-1 rounded-[var(--nz-radius-sm)] font-label text-[11px] border ${
                      azkarLibFilter === cat
                        ? 'bg-gold/15 text-gold border-gold/45 font-semibold'
                        : 'bg-nz-surface text-nz-on-surface-variant border-nz-outline-variant/60'
                    }`}
                  >
                    {cat === 'all' ? t.filterAll : cat === 'morning' ? t.filterMorning : cat === 'evening' ? t.filterEvening : t.filterDaily}
                  </button>
                ))}
              </div>
              <div className="max-h-72 overflow-y-auto divide-y divide-nz-outline-variant/50 border-t border-nz-outline-variant/60 pe-1">
                {allAzkar
                  .filter((item) => azkarLibFilter === 'all' || item.category === azkarLibFilter)
                  .map((item) => (
                    <div key={item.id} className="py-2.5 flex items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <p className="font-arabic text-[15.5px] leading-relaxed text-nz-on-surface" dir="rtl">{item.arabic}</p>
                        <p className="font-body text-[12px] text-nz-on-surface-variant">{item.translation}</p>
                        <span className="font-mono text-[10.5px] text-gold capitalize">
                          {item.category === 'morning' ? t.filterMorning : item.category === 'evening' ? t.filterEvening : t.filterDaily}
                          {` · ${isAr ? item.refAr : item.ref}`}
                          {item.custom ? (isAr ? ' · مخصص' : ' · Custom') : ''}
                        </span>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => void sendAzkarItemNow(item)}
                          title={isAr ? 'إرسال كتذكير الآن' : 'Send as alert now'}
                          className="nz-btn-gold px-2 py-1 rounded-[var(--nz-radius-sm)] bg-nz-surface border border-nz-outline-variant/80 text-nz-on-surface-variant font-label text-[10.5px]"
                        >
                          {isAr ? 'إرسال' : 'Send'}
                        </button>
                        {item.custom && (
                          <button
                            type="button"
                            onClick={() => deleteCustomAzkar(item.id)}
                            aria-label={isAr ? 'حذف الذكر المخصص' : 'Delete custom azkar'}
                            className="nz-icon-btn-danger w-7 h-7 rounded-[var(--nz-radius-sm)] border border-transparent text-nz-on-surface-variant flex items-center justify-center shrink-0"
                          >
                            <Icon name="delete" size={14} />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
              </div>
            </div>
          )}

          {libTab === 'duaa' && (
            <div className="flex flex-col gap-3">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!newDuaaAr.trim() && !newDuaaEn.trim()) return;
                  const catRef =
                    newDuaaCat === 'quranic'
                      ? { en: 'Quranic Duaa', ar: 'دعاء قرآني' }
                      : newDuaaCat === 'prophetic'
                        ? { en: 'Prophetic Duaa', ar: 'دعاء نبوي' }
                        : { en: 'Daily Duaa', ar: 'دعاء يومي' };
                  const refText = newDuaaRef.trim();
                  addCustomDuaa({
                    arabic: newDuaaAr.trim() || newDuaaEn.trim(),
                    translation: newDuaaEn.trim() || newDuaaAr.trim(),
                    ref: refText || catRef.en,
                    refAr: refText || catRef.ar,
                    category: newDuaaCat,
                  });
                  setNewDuaaAr('');
                  setNewDuaaEn('');
                  setNewDuaaRef('');
                }}
                className="grid grid-cols-1 sm:grid-cols-2 gap-2"
              >
                <input
                  type="text"
                  dir="rtl"
                  value={newDuaaAr}
                  onChange={(e) => setNewDuaaAr(e.target.value)}
                  placeholder={isAr ? 'نص الدعاء بالعربية...' : 'Arabic supplication...'}
                  className={selectCls}
                />
                <input
                  type="text"
                  value={newDuaaEn}
                  onChange={(e) => setNewDuaaEn(e.target.value)}
                  placeholder={isAr ? 'الترجمة أو المعنى...' : 'Translation / meaning...'}
                  className={selectCls}
                />
                <input
                  type="text"
                  value={newDuaaRef}
                  onChange={(e) => setNewDuaaRef(e.target.value)}
                  placeholder={isAr ? 'المرجع (اختياري)' : 'Reference (optional)'}
                  className={selectCls}
                />
                <div className="flex items-center gap-2">
                  <CustomSelect<DuaaCategory>
                    value={newDuaaCat}
                    onChange={setNewDuaaCat}
                    ariaLabel={t.azkarCategoryFilter}
                    className="flex-1"
                    options={[
                      { value: 'quranic', label: t.filterQuranic, icon: 'menu_book' },
                      { value: 'prophetic', label: t.filterProphetic, icon: 'auto_awesome' },
                      { value: 'daily', label: t.filterDaily, icon: 'spa' },
                    ]}
                  />
                  <button
                    type="submit"
                    className="nz-btn-glow px-3.5 py-2 rounded-[var(--nz-radius)] bg-nz-primary text-nz-on-primary font-label text-[12.5px] font-semibold inline-flex items-center justify-center gap-1.5 shrink-0"
                  >
                    <Icon name="add" size={14} />
                    <span>{isAr ? 'إضافة دعاء' : 'Add Duaa'}</span>
                  </button>
                </div>
              </form>
              <div className="flex flex-wrap items-center gap-1.5">
                {(['all', 'quranic', 'prophetic', 'daily'] as const).map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    aria-pressed={duaaLibFilter === cat}
                    onClick={() => setDuaaLibFilter(cat)}
                    className={`nz-choice-btn px-2.5 py-1 rounded-[var(--nz-radius-sm)] font-label text-[11px] border ${
                      duaaLibFilter === cat
                        ? 'bg-nz-primary/15 text-nz-primary border-nz-primary/45 font-semibold'
                        : 'bg-nz-surface text-nz-on-surface-variant border-nz-outline-variant/60'
                    }`}
                  >
                    {cat === 'all' ? t.filterAll : cat === 'quranic' ? t.filterQuranic : cat === 'prophetic' ? t.filterProphetic : t.filterDaily}
                  </button>
                ))}
              </div>
              <div className="max-h-72 overflow-y-auto divide-y divide-nz-outline-variant/50 border-t border-nz-outline-variant/60 pe-1">
                {allDuaa
                  .filter((item) => duaaLibFilter === 'all' || item.category === duaaLibFilter)
                  .map((item) => (
                    <div key={item.id} className="py-2.5 flex items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <p className="font-arabic text-[15.5px] leading-relaxed text-nz-on-surface" dir="rtl">{item.arabic}</p>
                        <p className="font-body text-[12px] text-nz-on-surface-variant">{item.translation}</p>
                        <span className="font-mono text-[10.5px] text-nz-primary">
                          {item.category === 'quranic' ? t.filterQuranic : item.category === 'prophetic' ? t.filterProphetic : t.filterDaily}
                          {` · ${isAr ? item.refAr : item.ref}`}
                          {item.custom ? (isAr ? ' · مخصص' : ' · Custom') : ''}
                        </span>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => void sendDuaaItemNow(item)}
                          title={isAr ? 'إرسال كتذكير الآن' : 'Send as alert now'}
                          className="nz-btn-secondary px-2 py-1 rounded-[var(--nz-radius-sm)] bg-nz-surface border border-nz-outline-variant/80 text-nz-on-surface-variant hover:text-nz-primary font-label text-[10.5px]"
                        >
                          {isAr ? 'إرسال' : 'Send'}
                        </button>
                        {item.custom && (
                          <button
                            type="button"
                            onClick={() => deleteCustomDuaa(item.id)}
                            aria-label={isAr ? 'حذف الدعاء المخصص' : 'Delete custom duaa'}
                            className="nz-icon-btn-danger w-7 h-7 rounded-[var(--nz-radius-sm)] border border-transparent text-nz-on-surface-variant flex items-center justify-center shrink-0"
                          >
                            <Icon name="delete" size={14} />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
              </div>
            </div>
          )}

          {libTab === 'dhikr' && (
            <div className="flex flex-col gap-3">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!newDhikrAr.trim() && !newDhikrEn.trim()) return;
                  const arText = newDhikrAr.trim() || newDhikrEn.trim();
                  const enText = newDhikrEn.trim() || newDhikrAr.trim();
                  addCustomDhikr({
                    ar: arText,
                    en: enText,
                    meaning: enText,
                  });
                  setNewDhikrAr('');
                  setNewDhikrEn('');
                }}
                className="grid grid-cols-1 sm:grid-cols-[1fr_1fr_auto] gap-2"
              >
                <input
                  type="text"
                  dir="rtl"
                  value={newDhikrAr}
                  onChange={(e) => setNewDhikrAr(e.target.value)}
                  placeholder={isAr ? 'العبارة بالعربية...' : 'Arabic phrase...'}
                  className={selectCls}
                />
                <input
                  type="text"
                  value={newDhikrEn}
                  onChange={(e) => setNewDhikrEn(e.target.value)}
                  placeholder={isAr ? 'الاسم بالإنجليزية...' : 'Short English label...'}
                  className={selectCls}
                />
                <button
                  type="submit"
                  className="nz-btn-glow px-3.5 py-2 rounded-[var(--nz-radius)] bg-nz-primary text-nz-on-primary font-label text-[12.5px] font-semibold inline-flex items-center justify-center gap-1.5"
                >
                  <Icon name="add" size={14} />
                  <span>{isAr ? 'إضافة' : 'Add'}</span>
                </button>
              </form>
              <div className="max-h-72 overflow-y-auto divide-y divide-nz-outline-variant/50 border-t border-nz-outline-variant/60 pe-1">
                {allDhikrPhrases.map((item) => (
                  <div key={item.id} className="py-2 flex items-center justify-between gap-3">
                    <div className="min-w-0 flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-3">
                      <span className="font-arabic text-[15.5px] text-nz-on-surface" dir="rtl">{item.ar}</span>
                      <span className="font-body text-[12.5px] text-nz-on-surface-variant">{item.en}</span>
                      {item.custom && (
                        <span className="font-mono text-[10.5px] text-nz-primary">{isAr ? 'مخصص' : 'Custom'}</span>
                      )}
                    </div>
                    {item.custom && (
                      <button
                        type="button"
                        onClick={() => deleteCustomDhikr(item.id)}
                        aria-label={isAr ? 'حذف التسبيح المخصص' : 'Delete custom dhikr'}
                        className="nz-icon-btn-danger w-7 h-7 rounded-[var(--nz-radius-sm)] border border-transparent text-nz-on-surface-variant flex items-center justify-center shrink-0"
                      >
                        <Icon name="delete" size={14} />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <div id="pref-prayer-sound" className="grid grid-cols-1 sm:grid-cols-[1fr_auto_auto] items-end gap-gutter-sm scroll-mt-[84px] rounded-[var(--nz-radius)]">
          <div className="flex flex-col gap-1.5">
            <span className="font-label text-label-sm text-nz-on-surface-variant flex items-center justify-between gap-2">
              <span>
                {t.prayerSound}
                {p.customPrayerSoundName ? ` (${p.customPrayerSoundName})` : ''}
              </span>
              {p.customPrayerSoundName && (
                <button
                  type="button"
                  onClick={() => {
                    stopPrayerPreview();
                    setCustomPrayerAudioFile(null);
                    updatePreferences({ customPrayerSoundName: null });
                    showToast(isAr ? 'تمت استعادة صوت الأذان الافتراضي' : 'Reverted to built-in prayer sound', 'info');
                  }}
                  className="nz-btn-danger px-2 py-0.5 rounded-[var(--nz-radius-sm)] border border-transparent text-nz-on-surface-variant font-label text-[11px]"
                >
                  {isAr ? 'مسح' : 'Clear'}
                </button>
              )}
            </span>
            <CustomSelect<PrayerSound>
              value={p.prayerSound}
              onChange={(val) => {
                stopPrayerPreview();
                updatePreferences({ prayerSound: val });
              }}
              ariaLabel={t.prayerSound}
              className="w-full"
              options={[
                { value: 'makkah-adhan', label: isAr ? 'الأذان الافتراضي' : 'Default Adhan', icon: 'mosque' },
                { value: 'soft-chime', label: isAr ? 'رنين هادئ' : 'Soft Chime', icon: 'volume_up' },
                { value: 'calm-tones', label: isAr ? 'نغمات هادئة' : 'Calm Tones', icon: 'spa' },
                { value: 'silent', label: isAr ? 'إشعار صامت' : 'Silent Banner', icon: 'notifications_off' },
              ]}
            />
          </div>
          <button
            type="button"
            onClick={() => {
              if (prayerPreviewPlaying) {
                stopPrayerPreview();
                if (activeNotification?.eventId === 'prayer-sound-preview') {
                  dismissActiveNotification();
                }
                return;
              }
              if (p.prayerSound !== 'silent') {
                const longSound = isLongPrayerSound(p.prayerSound);
                playPrayerPreview(p.prayerSound, () => {
                  if (activeNotifEventIdRef.current === 'prayer-sound-preview') {
                    dismissActiveNotification();
                  }
                });
                if (longSound) {
                  enqueueNotification({
                    eventId: 'prayer-sound-preview',
                    kind: 'prayer',
                    title: isAr ? 'جاري تشغيل صوت الأذان' : 'Playing prayer sound',
                    body: p.customPrayerSoundName
                      ? isAr
                        ? `المقطع: ${p.customPrayerSoundName}`
                        : `Track: ${p.customPrayerSoundName}`
                      : isAr
                        ? 'اضغط إيقاف الصوت لإسكات الأذان في أي وقت.'
                        : 'Click Stop sound to silence the adhan anytime.',
                    durationMs: 240_000,
                    priority: 5,
                    forceInApp: true,
                    actions: [
                      {
                        id: 'stop-sound',
                        label: isAr ? 'إيقاف الصوت' : 'Stop sound',
                        variant: 'primary',
                      },
                    ],
                    onAction: (actionId) => {
                      if (actionId === 'stop-sound') {
                        stopPrayerPreview();
                      }
                    },
                  });
                  return;
                }
              }
              showToast(
                p.prayerSound === 'silent'
                  ? isAr ? 'تم اختيار وضع الإشعار الصامت' : 'Silent banner mode selected'
                  : isAr ? 'جاري معاينة تنبيه الصلاة' : 'Playing prayer alert preview',
                'info'
              );
            }}
            aria-pressed={prayerPreviewPlaying}
            className="nz-btn-secondary px-gutter-md py-2 rounded-[var(--nz-radius)] bg-nz-surface-high border border-nz-outline-variant text-nz-primary hover:text-nz-primary font-label text-label-sm whitespace-nowrap"
          >
            {prayerPreviewPlaying ? isAr ? 'إيقاف المعاينة' : 'Stop preview' : t.preview}
          </button>
          <input
            ref={audioFileRef}
            type="file"
            accept="audio/*"
            onChange={handleAudioUpload}
            className="sr-only"
          />
          <button
            type="button"
            onClick={() => audioFileRef.current?.click()}
            className="nz-btn-secondary px-gutter-md py-2 rounded-[var(--nz-radius)] bg-nz-surface border border-nz-outline-variant text-nz-on-surface font-label text-label-sm whitespace-nowrap"
          >
            {t.chooseFile}
          </button>
        </div>

        <div id="pref-prayer-times" className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md scroll-mt-[84px] rounded-[var(--nz-radius)]">
          <div className="flex flex-col gap-1.5">
            <span className="font-label text-label-sm text-nz-on-surface-variant">{t.prePrayerReminder}</span>
            <CustomSelect<PrePrayerReminder>
              value={p.prePrayerReminder}
              onChange={(val) => updatePreferences({ prePrayerReminder: val })}
              ariaLabel={t.prePrayerReminder}
              className="w-full"
              options={[
                { value: '10', label: isAr ? 'قبل ١٠ دقائق' : '10 min before', icon: 'clock' },
                { value: '15', label: isAr ? 'قبل ١٥ دقيقة' : '15 min before', icon: 'clock' },
                { value: '20', label: isAr ? 'قبل ٢٠ دقيقة' : '20 min before', icon: 'clock' },
                { value: 'off', label: isAr ? 'إيقاف' : 'Off', icon: 'notifications_off' },
              ]}
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <span className="font-label text-label-sm text-nz-on-surface-variant">{t.city}</span>
            <CustomSelect<CityPreset>
              value={p.city}
              onChange={(val) => updatePreferences({ city: val })}
              ariaLabel={t.city}
              searchable
              searchPlaceholder={isAr ? 'ابحث عن مدينة…' : 'Search city…'}
              className="w-full"
              options={[
                ...Object.entries(CITY_COORDS).map(([key, cfg]) => ({
                  value: key as CityPreset,
                  label: isAr ? cfg.labelAr : cfg.label,
                  icon: 'location',
                })),
                { value: 'custom' as CityPreset, label: isAr ? 'إحداثيات مخصصة' : 'Custom Coordinates', icon: 'tune' },
              ]}
            />
          </div>
          {p.city === 'custom' && (
            <div className="sm:col-span-2 grid grid-cols-1 sm:grid-cols-3 gap-gutter-sm">
              <div className="flex flex-col gap-1">
                <span className="font-label text-[11px] text-nz-on-surface-variant">{isAr ? 'خط العرض' : 'Latitude'}</span>
                <NumberStepper
                  min={-90}
                  max={90}
                  step={0.1}
                  allowDecimal
                  allowNegative
                  ariaLabel={isAr ? 'خط العرض' : 'Latitude'}
                  value={p.customLat}
                  onChange={(val) => updatePreferences({ customLat: val })}
                  className="w-full"
                />
              </div>
              <div className="flex flex-col gap-1">
                <span className="font-label text-[11px] text-nz-on-surface-variant">{isAr ? 'خط الطول' : 'Longitude'}</span>
                <NumberStepper
                  min={-180}
                  max={180}
                  step={0.1}
                  allowDecimal
                  allowNegative
                  ariaLabel={isAr ? 'خط الطول' : 'Longitude'}
                  value={p.customLng}
                  onChange={(val) => updatePreferences({ customLng: val })}
                  className="w-full"
                />
              </div>
              <div className="flex flex-col gap-1">
                <span className="font-label text-[11px] text-nz-on-surface-variant">{isAr ? 'فارق التوقيت' : 'UTC Offset'}</span>
                <NumberStepper
                  min={-12}
                  max={14}
                  step={0.5}
                  allowDecimal
                  allowNegative
                  ariaLabel={isAr ? 'فارق التوقيت' : 'UTC Offset'}
                  value={p.customTimezone}
                  onChange={(val) => updatePreferences({ customTimezone: val })}
                  className="w-full"
                />
              </div>
            </div>
          )}
          <div className="flex flex-col gap-1.5">
            <span className="font-label text-label-sm text-nz-on-surface-variant">{t.calcMethod}</span>
            <CustomSelect<CalculationMethod>
              value={p.calculationMethod}
              onChange={(val) => updatePreferences({ calculationMethod: val })}
              ariaLabel={t.calcMethod}
              className="w-full"
              options={[
                { value: 'egypt', label: isAr ? 'الهيئة المصرية للمساحة' : 'Egyptian Authority' },
                { value: 'umm-al-qura', label: isAr ? 'أم القرى' : 'Umm al-Qura' },
                { value: 'mwl', label: isAr ? 'رابطة العالم الإسلامي' : 'Muslim World League' },
                { value: 'isna', label: isAr ? 'ISNA (أمريكا الشمالية)' : 'ISNA' },
              ]}
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <span className="font-label text-label-sm text-nz-on-surface-variant">{t.asrMethod}</span>
            <CustomSelect<AsrMethod>
              value={p.asrMethod}
              onChange={(val) => updatePreferences({ asrMethod: val })}
              ariaLabel={t.asrMethod}
              className="w-full"
              options={[
                { value: 'shafi', label: isAr ? 'الجمهور (الشافعي)' : "Standard (Shafi'i)" },
                { value: 'hanafi', label: isAr ? 'الحنفي' : 'Hanafi' },
              ]}
            />
          </div>
        </div>

        {/* Live Calculated Prayer Times Preview Strip */}
        <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 pt-1">
          {[
            { key: 'fajr', time: prayers.fajr },
            { key: 'sunrise', time: prayers.sunrise },
            { key: 'dhuhr', time: prayers.dhuhr },
            { key: 'asr', time: prayers.asr },
            { key: 'maghrib', time: prayers.maghrib },
            { key: 'isha', time: prayers.isha },
          ].map((slot) => {
            const isNext = prayers.nextPrayer.key === slot.key;
            return (
              <div
                key={slot.key}
                className={`px-2.5 py-2 rounded-[var(--nz-radius)] border flex flex-col items-center gap-0.5 ${
                  isNext
                    ? 'bg-nz-surface-high border-nz-primary/60 text-nz-primary'
                    : 'bg-nz-surface border-nz-outline-variant text-nz-on-surface'
                }`}
              >
                <span className="font-label text-[11px] text-nz-on-surface-variant">
                  {localizePrayerName(slot.key, isAr)}
                </span>
                <span className="font-mono text-mono-sm font-semibold tabular-nums">{slot.time}</span>
              </div>
            );
          })}
        </div>
      </section>

      {/* 5. Window & System Tray */}
      <section id="pref-window" className="flex flex-col gap-gutter-md pb-gutter-xl border-b border-nz-outline-variant scroll-mt-[72px]">
        <div className="flex flex-col gap-0.5">
          <h2 className="font-display text-title-lg text-nz-on-surface">{t.windowTitle}</h2>
          <p className="font-body text-body-md text-nz-on-surface-variant">{t.windowDesc}</p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
          <div className="flex flex-col gap-1.5">
            <span className="font-label text-label-sm text-nz-on-surface-variant">{t.screenMode}</span>
            <CustomSelect<ScreenMode>
              value={p.screenMode}
              onChange={handleScreenModeChange}
              ariaLabel={t.screenMode}
              className="w-full"
              options={[
                { value: 'windowed', label: isAr ? 'نافذة عادية' : 'Windowed', icon: 'crop_square' },
                { value: 'maximized', label: isAr ? 'مكبّرة' : 'Maximized', icon: 'fullscreen' },
                { value: 'fullscreen', label: isAr ? 'ملء الشاشة (F11)' : 'Fullscreen (F11)', icon: 'fullscreen_exit' },
              ]}
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <span className="font-label text-label-sm text-nz-on-surface-variant">{t.onClose}</span>
            <CustomSelect<CloseBehavior>
              value={p.closeBehavior}
              onChange={(val) => updatePreferences({ closeBehavior: val })}
              ariaLabel={t.onClose}
              className="w-full"
              options={[
                { value: 'tray', label: isAr ? 'إبقاء في الخلفية' : 'Minimize to tray', icon: 'minimize' },
                { value: 'exit', label: isAr ? 'إنهاء نظملي' : 'Exit Nazmli', icon: 'close' },
              ]}
            />
          </div>
        </div>

        <div id="pref-desktop-island" className="rounded-[var(--nz-radius-md)] border border-nz-primary/35 bg-nz-primary/5 p-4 sm:p-5 scroll-mt-[84px]">
          <div className="flex items-start justify-between gap-gutter-md">
            <div className="flex items-start gap-3 min-w-0">
              <span className="w-10 h-10 rounded-[var(--nz-radius)] bg-nz-primary/12 border border-nz-primary/25 flex items-center justify-center text-nz-primary shrink-0">
                <Icon name="notifications" size={19} />
              </span>
              <div className="flex flex-col gap-0.5 min-w-0">
                <span className="font-display text-title-md text-nz-on-surface">
                  {isAr ? 'الشريط العائم' : 'Desktop Island'}
                </span>
                <span className="font-body text-body-md text-nz-on-surface-variant">
                  {isAr
                    ? 'مرر المؤشر أعلى الشاشة للتركيز والصلوات والمهام والتنبيهات.'
                    : 'Hover at the top of your screen for Focus, prayers, tasks, and alerts.'}
                </span>
              </div>
            </div>
            <ToggleSwitch
              checked={p.desktopIslandEnabled}
              onChange={(v) => updatePreferences({ desktopIslandEnabled: v })}
              label={isAr ? 'الشريط العائم' : 'Desktop Island'}
            />
          </div>
          {p.desktopIslandEnabled && (
            <>
          <div className="mt-4 flex flex-col gap-2.5 border-t border-nz-outline-variant/70 pt-3">
            <div className="flex flex-col gap-0.5">
              <span className="font-label text-label-sm text-nz-on-surface">
                {isAr ? 'موضع الشريط على الشاشة' : 'Island position'}
              </span>
              <span className="font-body text-body-md text-nz-on-surface-variant">
                {isAr
                  ? 'اختر إن كان عائماً أو مثبتاً أعلى الشاشة.'
                  : 'Choose floating or docked to the top edge.'}
              </span>
            </div>
            <div
              className="grid grid-cols-1 gap-2 sm:grid-cols-2"
              role="radiogroup"
              aria-label={isAr ? 'موضع الشريط على الشاشة' : 'Island position'}
            >
              {(
                [
                  {
                    dockTop: false,
                    label: isAr ? 'عائم' : 'Floating',
                    desc: isAr ? 'يظهر قرب الأعلى؛ اسحبه لتغيير مكانه' : 'Floats near the top; drag to reposition',
                    preview: (
                      <div className="relative h-12 w-full overflow-hidden rounded-[var(--nz-radius)] border border-nz-outline-variant/60 bg-gradient-to-b from-nz-primary/15 via-nz-surface/50 to-nz-surface-high/60">
                        <div className="absolute left-1/2 top-2.5 flex h-5.5 w-24 -translate-x-1/2 items-center justify-center gap-1.5 rounded-full border border-nz-on-surface/20 bg-nz-surface-low px-2 shadow-sm">
                          <span className="h-2.5 w-2.5 rounded-full bg-nz-primary/80" />
                          <span className="h-1.5 w-10 rounded-full bg-nz-on-surface/30" />
                        </div>
                      </div>
                    ),
                  },
                  {
                    dockTop: true,
                    label: isAr ? 'مثبت أعلى الشاشة' : 'Stick to top (Notch)',
                    desc: isAr ? 'ملتصق بحافة الشاشة؛ اسحبه يميناً أو يساراً' : 'Docked at the top edge; slides horizontally',
                    preview: (
                      <div className="relative h-12 w-full overflow-hidden rounded-[var(--nz-radius)] border border-nz-outline-variant/60 bg-gradient-to-b from-nz-primary/15 via-nz-surface/50 to-nz-surface-high/60">
                        <div className="absolute left-1/2 top-0 flex h-7 w-28 -translate-x-1/2 items-center justify-center gap-1.5 rounded-b-[12px] bg-nz-surface-low px-2 shadow-md">
                          <svg
                            viewBox="0 0 10 10"
                            aria-hidden="true"
                            className="pointer-events-none absolute -left-[10px] top-0 h-[10px] w-[10px] text-nz-surface-low"
                          >
                            <path d="M 0 0 L 10 0 L 10 10 A 10 10 0 0 0 0 0 Z" fill="currentColor" />
                          </svg>
                          <svg
                            viewBox="0 0 10 10"
                            aria-hidden="true"
                            className="pointer-events-none absolute -right-[10px] top-0 h-[10px] w-[10px] -scale-x-100 text-nz-surface-low"
                          >
                            <path d="M 0 0 L 10 0 L 10 10 A 10 10 0 0 0 0 0 Z" fill="currentColor" />
                          </svg>
                          <span className="h-2.5 w-2.5 rounded-full bg-gold/85" />
                          <span className="h-1.5 w-12 rounded-full bg-nz-on-surface/35" />
                        </div>
                      </div>
                    ),
                  },
                ] as const
              ).map((option) => {
                const selected = Boolean(p.desktopIslandDockTop) === option.dockTop;
                return (
                  <button
                    key={String(option.dockTop)}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => updatePreferences({ desktopIslandDockTop: option.dockTop })}
                    className={`flex flex-col items-start gap-2 rounded-[var(--nz-radius-md)] border p-2.5 text-start transition-all duration-150 ${
                      selected
                        ? 'border-nz-primary/60 bg-nz-primary/10 ring-1 ring-nz-primary/30'
                        : 'border-nz-outline-variant/70 bg-nz-surface/60 hover:border-nz-outline hover:bg-nz-surface'
                    }`}
                  >
                    {option.preview}
                    <div className="flex w-full items-start justify-between gap-2 px-0.5">
                      <div className="flex flex-col gap-0.5 min-w-0">
                        <span className={`font-label text-[12px] font-semibold ${selected ? 'text-nz-primary' : 'text-nz-on-surface'}`}>
                          {option.label}
                        </span>
                        <span className="font-body text-[11px] text-nz-on-surface-variant leading-snug">
                          {option.desc}
                        </span>
                      </div>
                      {selected && (
                        <Icon name="check_circle" size={14} className="text-nz-primary shrink-0 mt-0.5" />
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
          <div className="mt-4 flex flex-col gap-2.5 border-t border-nz-outline-variant/70 pt-3">
            <div className="flex flex-col gap-0.5">
              <span className="font-label text-label-sm text-nz-on-surface">
                {isAr ? 'المعروض عند التصغير' : 'Minimized pill shows'}
              </span>
              <span className="font-body text-body-md text-nz-on-surface-variant">
                {isAr
                  ? 'اختر ما يظهر عند التصغير. يمكنك تغييره من داخل الشريط أيضاً.'
                  : 'Choose what appears when collapsed. You can also switch it inside the island.'}
              </span>
            </div>
            {(() => {
              const pillOptions: Array<{
                value: DesktopIslandCollapsedContent;
                label: string;
                accent: 'primary' | 'gold';
                preview: ReactNode;
              }> = [
                ...(p.islamicMode
                  ? [
                      {
                        value: 'next-prayer' as DesktopIslandCollapsedContent,
                        label: isAr ? 'الصلاة التالية' : 'Next prayer',
                        accent: 'gold' as const,
                        preview: (
                          <div className="flex h-10 w-full items-center gap-2 rounded-full border border-gold/40 bg-nz-surface-low px-2">
                            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 border-gold/70 bg-gold/10 text-gold">
                              <Icon name="dark_mode" size={12} />
                            </span>
                            <span className="flex min-w-0 flex-1 flex-col leading-tight">
                              <span className="flex items-center justify-between gap-1 text-[9px] text-nz-on-surface-variant">
                                <span className="truncate">{isAr ? 'المغرب' : 'Maghrib'}</span>
                                <span className="rounded-full bg-gold/15 px-1 text-[8px] font-bold text-gold">2/5</span>
                              </span>
                              <span className="font-mono text-[10.5px] font-bold text-nz-on-surface tabular-nums">
                                {isAr ? '1س 4د' : '1h 4m'}
                              </span>
                            </span>
                          </div>
                        ),
                      },
                    ]
                  : []),
                {
                  value: 'up-next',
                  label: isAr ? 'القادم في يومك' : 'Up next',
                  accent: 'primary',
                  preview: (
                    <div className="flex h-10 w-full items-center gap-1.5 rounded-full border border-nz-primary/35 bg-nz-surface-low px-2">
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-[8px] border border-nz-primary/40 bg-nz-primary/12 text-nz-primary">
                        <Icon name="calendar_clock" size={12} />
                      </span>
                      <span className="flex min-w-0 flex-1 flex-col leading-tight">
                        <span className="flex items-center justify-between gap-1 text-[8.5px] text-nz-on-surface-variant">
                          <span>14:30</span>
                          <span className="rounded-full bg-nz-primary/15 px-1 text-[7.5px] font-bold text-nz-primary">
                            {isAr ? 'خلال ١٨د' : 'in 18m'}
                          </span>
                        </span>
                        <span className="truncate text-[10px] font-semibold text-nz-on-surface">
                          {isAr ? 'مراجعة Sprint' : 'Design sync'}
                        </span>
                      </span>
                    </div>
                  ),
                },
                {
                  value: 'clock',
                  label: isAr ? 'الوقت المحلي' : 'Local time',
                  accent: 'primary',
                  preview: (
                    <div className="flex h-10 w-full items-center gap-2 rounded-full border border-nz-outline-variant/80 bg-nz-surface-low px-2">
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-[7px] border border-nz-outline-variant/70 bg-nz-surface text-nz-primary">
                        <Icon name="schedule" size={12} />
                      </span>
                      <span className="flex min-w-0 flex-1 flex-col leading-none">
                        <span className="font-mono text-[11.5px] font-bold text-nz-on-surface tabular-nums">
                          4:00 <span className="text-[8px] text-nz-on-surface-variant">PM</span>
                        </span>
                        <span className="mt-0.5 truncate text-[8.5px] text-nz-on-surface-variant">
                          {isAr ? 'الوقت المحلي' : 'Local time'}
                        </span>
                      </span>
                    </div>
                  ),
                },
                {
                  value: 'focus',
                  label: isAr ? 'مؤقت التركيز' : 'Focus timer',
                  accent: 'primary',
                  preview: (
                    <div className="flex h-10 w-full items-center gap-1.5 rounded-full border border-nz-primary/35 bg-nz-surface-low px-2">
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 border-nz-primary/70 bg-nz-primary/10 text-nz-primary">
                        <Icon name="timer" size={12} />
                      </span>
                      <span className="flex min-w-0 flex-1 flex-col leading-tight">
                        <span className="text-[8.5px] text-nz-on-surface-variant">{isAr ? 'تركيز' : 'Focus'}</span>
                        <span className="font-mono text-[11px] font-bold text-nz-on-surface tabular-nums">25:00</span>
                      </span>
                      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-nz-primary/40 bg-nz-primary/15 text-nz-primary">
                        <Icon name="play_arrow" size={11} />
                      </span>
                    </div>
                  ),
                },
                {
                  value: 'task',
                  label: isAr ? 'المهمة التالية' : 'Next task',
                  accent: 'primary',
                  preview: (
                    <div className="flex h-10 w-full items-center gap-1.5 rounded-full border border-nz-outline-variant/80 bg-nz-surface-low px-2">
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-[8px] border border-nz-secondary/40 bg-nz-secondary/12 text-nz-secondary">
                        <Icon name="list_checks" size={12} />
                      </span>
                      <span className="flex min-w-0 flex-1 flex-col leading-tight">
                        <span className="text-[8.5px] text-nz-on-surface-variant">{isAr ? 'التالية' : 'Next'}</span>
                        <span className="truncate text-[10px] font-semibold text-nz-on-surface">
                          {isAr ? 'مراجعة الخطة' : 'Review plan'}
                        </span>
                      </span>
                      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-nz-primary/40 bg-nz-primary/15 text-nz-primary">
                        <Icon name="check" size={10} />
                      </span>
                    </div>
                  ),
                },
                {
                  value: 'habits',
                  label: isAr ? 'عادات اليوم' : 'Habits',
                  accent: 'primary',
                  preview: (
                    <div className="flex h-10 w-full items-center gap-1.5 rounded-full border border-nz-primary/35 bg-nz-surface-low px-2">
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 border-nz-primary/70 bg-nz-primary/10 text-nz-primary">
                        <Icon name="habits" size={12} />
                      </span>
                      <span className="flex min-w-0 flex-1 flex-col leading-tight">
                        <span className="flex items-center justify-between gap-1 text-[8.5px] text-nz-on-surface-variant">
                          <span>{isAr ? 'العادات' : 'Habits'}</span>
                          <span className="rounded-full bg-nz-primary/15 px-1 text-[7.5px] font-bold text-nz-primary">3/5</span>
                        </span>
                        <span className="truncate text-[10px] font-semibold text-nz-on-surface">
                          {isAr ? 'قراءة ٢٠ دقيقة' : 'Read 20 min'}
                        </span>
                      </span>
                      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-nz-primary/40 bg-nz-primary/15 text-nz-primary">
                        <Icon name="check" size={10} />
                      </span>
                    </div>
                  ),
                },
                {
                  value: 'focus-goal',
                  label: isAr ? 'هدف التركيز اليومي' : 'Daily focus goal',
                  accent: 'primary',
                  preview: (
                    <div className="flex h-10 w-full items-center gap-1.5 rounded-full border border-nz-primary/35 bg-nz-surface-low px-2">
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 border-nz-primary/70 bg-nz-primary/10 text-nz-primary">
                        <Icon name="flame" size={12} />
                      </span>
                      <span className="flex min-w-0 flex-1 flex-col leading-tight">
                        <span className="flex items-center justify-between gap-1 text-[8.5px] text-nz-on-surface-variant">
                          <span>{isAr ? 'الهدف' : 'Goal'}</span>
                          <span className="rounded-full bg-nz-primary/15 px-1 text-[7.5px] font-bold text-nz-primary">75%</span>
                        </span>
                        <span className="font-mono text-[10.5px] font-bold text-nz-on-surface tabular-nums">
                          {isAr ? '45/60 د' : '45/60m'}
                        </span>
                      </span>
                      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-nz-primary/40 bg-nz-primary/15 text-nz-primary">
                        <Icon name="play_arrow" size={11} />
                      </span>
                    </div>
                  ),
                },
                {
                  value: 'note',
                  label: isAr ? 'ملاحظة مثبتة' : 'Quick note',
                  accent: 'primary',
                  preview: (
                    <div className="flex h-10 w-full items-center gap-1.5 rounded-full border border-nz-outline-variant/80 bg-nz-surface-low px-2">
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-[8px] border border-nz-primary/35 bg-nz-primary/10 text-nz-primary">
                        <Icon name="sticky_note" size={12} />
                      </span>
                      <span className="flex min-w-0 flex-1 flex-col leading-tight">
                        <span className="text-[8.5px] text-nz-on-surface-variant">{isAr ? 'ملاحظة' : 'Note'}</span>
                        <span className="truncate text-[10px] font-semibold text-nz-on-surface">
                          {isAr ? 'شراء المستلزمات' : 'Send weekly summary'}
                        </span>
                      </span>
                      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-nz-primary/40 bg-nz-primary/15 text-nz-primary text-[11px] font-bold">
                        +
                      </span>
                    </div>
                  ),
                },
                ...(p.islamicMode && p.showTasbih
                  ? [
                      {
                        value: 'tasbih' as DesktopIslandCollapsedContent,
                        label: isAr ? 'عدّاد التسبيح' : 'Tasbih counter',
                        accent: 'gold' as const,
                        preview: (
                          <div className="flex h-10 w-full items-center gap-1.5 rounded-full border border-gold/40 bg-nz-surface-low px-2">
                            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 border-gold/70 bg-gold/10 text-gold">
                              <Icon name="tasbih" size={12} />
                            </span>
                            <span className="flex min-w-0 flex-1 flex-col leading-tight">
                              <span className="truncate text-[8.5px] text-nz-on-surface-variant">
                                {isAr ? 'سبحان الله' : 'SubhanAllah'}
                              </span>
                              <span className="font-mono text-[10.5px] font-bold text-nz-on-surface tabular-nums">
                                12/33
                              </span>
                            </span>
                            <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-gold/45 bg-gold/15 text-[9px] font-bold text-gold">
                              +1
                            </span>
                          </div>
                        ),
                      },
                    ]
                  : []),
              ];
              const resolvedCollapsed = normalizeDesktopIslandCollapsedContent(
                p.desktopIslandCollapsedContent,
                p.islamicMode,
                p.showTasbih
              );
              const containerClass =
                pillOptions.length === 9
                  ? 'grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3'
                  : pillOptions.length === 8
                    ? 'grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4'
                    : 'flex flex-wrap justify-center gap-2';
              return (
                <div
                  className={containerClass}
                  role="radiogroup"
                  aria-label={isAr ? 'المعروض عند التصغير' : 'Minimized pill content'}
                >
                  {pillOptions.map((option) => {
                    const selected = resolvedCollapsed === option.value;
                    return (
                      <button
                        key={option.value}
                        type="button"
                        role="radio"
                        aria-checked={selected}
                        onClick={() => updatePreferences({ desktopIslandCollapsedContent: option.value })}
                        className={`flex flex-col items-start gap-2 rounded-[var(--nz-radius-md)] border p-2.5 text-start transition-all duration-150 ${
                          pillOptions.length === 7 ? 'w-full sm:w-[calc(50%-0.25rem)] lg:w-[calc(25%-0.375rem)]' : ''
                        } ${
                          selected
                            ? option.accent === 'gold'
                              ? 'border-gold/60 bg-gold/10 ring-1 ring-gold/30'
                              : 'border-nz-primary/60 bg-nz-primary/10 ring-1 ring-nz-primary/30'
                            : 'border-nz-outline-variant/70 bg-nz-surface/60 hover:border-nz-outline hover:bg-nz-surface'
                        }`}
                      >
                        {option.preview}
                        <span className="flex w-full items-center justify-between gap-1 px-0.5">
                          <span className={`font-label text-[11.5px] font-semibold ${
                            selected
                              ? option.accent === 'gold'
                                ? 'text-gold'
                                : 'text-nz-primary'
                              : 'text-nz-on-surface'
                          }`}>
                            {option.label}
                          </span>
                          {selected && (
                            <Icon
                              name="check_circle"
                              size={14}
                              className={option.accent === 'gold' ? 'text-gold' : 'text-nz-primary'}
                            />
                          )}
                        </span>
                      </button>
                    );
                  })}
                </div>
              );
            })()}
          </div>
            </>
          )}
          {!p.desktopIslandEnabled && (() => {
            const previewMode = normalizeDesktopIslandCollapsedContent(
              p.desktopIslandCollapsedContent,
              p.islamicMode,
              p.showTasbih
            );
            const previewIcon =
              previewMode === 'next-prayer'
                ? 'dark_mode'
                : previewMode === 'up-next'
                  ? 'calendar_clock'
                  : previewMode === 'focus'
                    ? 'timer'
                    : previewMode === 'task'
                      ? 'list_checks'
                      : previewMode === 'habits'
                        ? 'habits'
                        : previewMode === 'focus-goal'
                          ? 'flame'
                          : previewMode === 'note'
                            ? 'sticky_note'
                            : previewMode === 'tasbih'
                              ? 'tasbih'
                              : 'schedule';
            const previewText =
              previewMode === 'next-prayer'
                ? isAr ? 'المغرب · ١س ٤د' : 'Maghrib · 1h 4m'
                : previewMode === 'up-next'
                  ? isAr ? 'خلال ١٨د · اجتماع' : 'in 18m · Design sync'
                  : previewMode === 'focus'
                    ? '25:00'
                    : previewMode === 'task'
                      ? isAr ? 'مراجعة الخطة' : 'Review plan'
                      : previewMode === 'habits'
                        ? isAr ? 'العادات · 3/5' : 'Habits · 3/5'
                        : previewMode === 'focus-goal'
                          ? isAr ? '45/60 د' : '45/60m goal'
                          : previewMode === 'note'
                            ? isAr ? 'ملاحظة سريعة' : 'Quick note'
                            : previewMode === 'tasbih'
                              ? isAr ? 'سبحان الله · 12/33' : 'SubhanAllah · 12/33'
                              : isAr ? 'الوقت المحلي' : 'Local time';
            return (
              <div className="mt-4 border-t border-nz-outline-variant/70 pt-3">
                <span className="font-label text-label-sm text-nz-on-surface-variant">
                  {isAr ? 'معاينة الشريط' : 'Island preview'}
                </span>
                <div className="relative mt-2 h-16 overflow-hidden rounded-[var(--nz-radius)] border border-nz-outline-variant/60 bg-gradient-to-b from-nz-primary/15 via-nz-surface/50 to-nz-surface-high/60">
                  <div className={`absolute left-1/2 flex h-9 w-[220px] max-w-[85%] -translate-x-1/2 items-center gap-2 border border-nz-outline-variant/70 bg-nz-surface-low px-3 shadow-md ${
                    p.desktopIslandDockTop ? 'top-0 rounded-b-[14px]' : 'top-3 rounded-full'
                  }`}>
                    <Icon
                      name={previewIcon}
                      size={15}
                      className={previewMode === 'next-prayer' || previewMode === 'tasbih' ? 'text-gold shrink-0' : 'text-nz-primary shrink-0'}
                    />
                    <span className="truncate font-label text-[11.5px] font-semibold text-nz-on-surface">
                      {previewText}
                    </span>
                  </div>
                </div>
                <p className="mt-2 font-body text-[11px] text-nz-on-surface-variant">
                  {isAr ? 'فعّل الشريط العائم لتخصيص موضعه ومحتواه.' : 'Enable the island to customize its position and content.'}
                </p>
              </div>
            );
          })()}
        </div>

        <div className="flex flex-col divide-y divide-nz-outline-variant border-y border-nz-outline-variant">
          <div className="nz-switch-row py-3 px-2 -mx-2 rounded-[var(--nz-radius)] flex items-center justify-between gap-gutter-md">
            <div className="flex flex-col gap-0.5">
              <span className="font-body text-body-md text-nz-on-surface">{t.launchStartup}</span>
              <span className="font-body text-body-md text-nz-on-surface-variant">{t.launchStartupSub}</span>
            </div>
            <ToggleSwitch
              checked={p.launchOnStartup}
              onChange={(v) => updatePreferences({ launchOnStartup: v })}
              label={t.launchStartup}
            />
          </div>
          <div className="nz-switch-row py-3 px-2 -mx-2 rounded-[var(--nz-radius)] flex items-center justify-between gap-gutter-md">
            <span className="font-body text-body-md text-nz-on-surface">{t.showTaskCount}</span>
            <ToggleSwitch
              checked={p.showTaskCountOnTaskbar}
              onChange={(v) => updatePreferences({ showTaskCountOnTaskbar: v })}
              label={t.showTaskCount}
            />
          </div>
        </div>

        {/* Preview all 7 Windows 390px Popup Variants + First-Run Setup */}
        <div className="pt-2 flex flex-col gap-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-label text-label-sm text-nz-on-surface-variant">
              {isAr ? 'معاينة الإشعارات' : 'Preview floating notification popups'}
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setShortcutsOpen(true)}
                className="nz-link-pill px-2 py-1 font-label text-[12px] font-medium text-nz-on-surface-variant hover:text-nz-primary"
              >
                {isAr ? 'اختصارات لوحة المفاتيح (?)' : 'Keyboard Shortcuts (?)'}
              </button>
              <button
                type="button"
                onClick={startGuide}
                className="nz-link-pill px-2 py-1 font-label text-[12px] font-medium text-nz-on-surface-variant hover:text-nz-primary"
              >
                {isAr ? 'جولة في التطبيق' : 'App Guide'}
              </button>
              <button
                type="button"
                onClick={() => setSetupModalOpen(true)}
                className="nz-link-pill px-2 py-1 font-label text-[12px] font-medium text-nz-primary"
              >
                {isAr ? 'فتح دليل الإعداد' : 'Open Setup Guide'}
              </button>
            </div>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                { id: 'prayer', label: isAr ? 'الصلاة' : 'Prayer' },
                { id: 'ayah', label: isAr ? 'آية' : 'Ayah' },
                { id: 'azkar', label: isAr ? 'أذكار' : 'Azkar' },
                { id: 'task-alarm', label: isAr ? 'تنبيه مهمة' : 'Task Alarm' },
                { id: 'missed-task', label: isAr ? 'مهمة فائتة' : 'Missed Task' },
                { id: 'habit-nudge', label: isAr ? 'متابعة عادة' : 'Habit Nudge' },
                { id: 'companion', label: isAr ? 'منظّم اليوم' : 'Day Companion' },
                { id: 'focus-complete', label: isAr ? 'انتهاء التركيز' : 'Focus Complete' },
                { id: 'break-over', label: isAr ? 'انتهاء الاستراحة' : 'Break Over' },
                { id: 'daily-review', label: isAr ? 'المراجعة اليومية' : 'Daily Review' },
              ] as Array<{ id: WindowsPopupKind; label: string }>
            ).map((v) => (
              <button
                key={v.id}
                type="button"
                onClick={() => setPopupPreviewKind(v.id)}
                className="nz-glow-chip px-2.5 py-1.5 rounded-[var(--nz-radius)] bg-nz-surface border border-nz-outline-variant font-label text-[12px] text-nz-on-surface hover:text-nz-primary"
              >
                {v.label}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* 6. Backup & Data */}
      <section id="pref-backup" className="flex flex-col gap-gutter-md scroll-mt-[72px]">
        <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
          <div className="flex flex-col gap-0.5">
            <h2 className="font-display text-title-lg text-nz-on-surface">{t.backupTitle}</h2>
            <p className="font-body text-body-md text-nz-on-surface-variant">{t.backupDesc}</p>
          </div>
          <span className="font-mono text-mono-sm text-nz-on-surface-variant tabular-nums">
            {t.lastBackup}: {p.lastBackupAt === 'Never' && isAr ? 'لم تُحفظ بعد' : p.lastBackupAt}
          </span>
        </div>

        <div className="nz-switch-row py-3 px-2 -mx-2 rounded-[var(--nz-radius)] border-y border-nz-outline-variant flex items-center justify-between gap-gutter-md">
          <span className="font-body text-body-md text-nz-on-surface">{t.autoWeekly}</span>
          <ToggleSwitch
            checked={p.autoWeeklyBackup}
            onChange={(v) => updatePreferences({ autoWeeklyBackup: v })}
            label={t.autoWeekly}
          />
        </div>

        <div className="flex flex-wrap items-center gap-gutter-sm">
          <button
            type="button"
            onClick={downloadBackupFile}
            className="nz-btn-glow px-gutter-md py-2 rounded-[var(--nz-radius)] bg-nz-primary text-nz-on-primary font-label text-label-sm font-semibold whitespace-nowrap"
          >
            {t.saveFile}
          </button>
          <button
            type="button"
            onClick={copyBackupToClipboard}
            className="nz-btn-secondary px-gutter-md py-2 rounded-[var(--nz-radius)] bg-nz-surface border border-nz-outline-variant text-nz-on-surface font-label text-label-sm whitespace-nowrap"
          >
            {t.copyBackup}
          </button>
          <input
            ref={restoreFileRef}
            type="file"
            accept="application/json,.json"
            onChange={handleRestoreFile}
            className="sr-only"
          />
          <button
            type="button"
            onClick={() => restoreFileRef.current?.click()}
            className="nz-btn-secondary px-gutter-md py-2 rounded-[var(--nz-radius)] bg-nz-surface border border-nz-outline-variant text-nz-on-surface font-label text-label-sm whitespace-nowrap"
          >
            {t.restoreFile}
          </button>
          <button
            type="button"
            onClick={() => {
              setPasteModalOpen(true);
              setPasteError('');
            }}
            className="nz-btn-secondary px-gutter-md py-2 rounded-[var(--nz-radius)] bg-nz-surface border border-nz-outline-variant text-nz-on-surface-variant font-label text-label-sm whitespace-nowrap"
          >
            {t.pasteJson}
          </button>
        </div>

        {/* Backup Restore Preview / Error inline state */}
        {pendingBackup && (
          <div className="p-4 rounded-[var(--nz-radius-md)] bg-nz-surface border border-nz-primary/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex flex-col gap-0.5">
              <span className="font-label text-[13px] font-semibold text-nz-primary">
                {isAr
                  ? `تم العثور على نسخة احتياطية: ${pendingBackup.tasksCount} مهام، ${pendingBackup.habitsCount} عادات`
                  : `Backup found: ${pendingBackup.tasksCount} tasks, ${pendingBackup.habitsCount} habits`}
              </span>
              <span className="font-body text-[12px] text-nz-on-surface-variant">
                {isAr
                  ? `${pendingBackup.sessionsCount} جلسات تركيز ستحل محل بياناتك المحلية الحالية.`
                  : `${pendingBackup.sessionsCount} focus sessions will replace your current local data.`}
              </span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setPendingBackup(null)}
                className="nz-btn-secondary px-3 py-1.5 rounded-[var(--nz-radius)] bg-nz-surface-low border border-nz-outline-variant font-label text-[12px] text-nz-on-surface-variant"
              >
                {isAr ? 'إلغاء' : 'Cancel'}
              </button>
              <button
                type="button"
                onClick={() => {
                  applyParsedBackup(pendingBackup.data);
                  setPendingBackup(null);
                }}
                className="nz-btn-glow px-3.5 py-1.5 rounded-[var(--nz-radius)] bg-nz-primary text-nz-on-primary font-label text-[12px] font-semibold"
              >
                {isAr ? 'استبدال البيانات' : 'Replace data'}
              </button>
            </div>
          </div>
        )}

        {pasteError && !pasteModalOpen && (
          <div className="p-3 rounded-[var(--nz-radius)] bg-nz-secondary-container/25 border border-nz-secondary/50 font-body text-[12.5px] text-nz-secondary">
            {pasteError}
          </div>
        )}
      </section>

      {/* Paste JSON Modal */}
      {pasteModalOpen &&
        createPortal(
          <div
            className="fixed inset-0 z-50 bg-black/72 flex items-center justify-center p-4"
            onClick={() => setPasteModalOpen(false)}
          >
            <div
              className="nz-dropdown-in w-full max-w-lg rounded-[var(--nz-radius-md)] bg-nz-surface-low border border-nz-outline-variant p-5 flex flex-col gap-3 shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between">
                <h3 className="font-display text-title-lg text-nz-on-surface">
                  {isAr ? 'استعادة نسخة احتياطية من JSON' : 'Restore Backup from JSON'}
                </h3>
                <button
                  type="button"
                  onClick={() => setPasteModalOpen(false)}
                  aria-label={isAr ? 'إغلاق' : 'Close'}
                  className="nz-icon-btn nz-icon-spin w-8 h-8 rounded-full border border-transparent text-nz-on-surface-variant flex items-center justify-center"
                >
                  <Icon name="close" size={18} />
                </button>
              </div>
              <textarea
                rows={8}
                value={pasteValue}
                onChange={(e) => setPasteValue(e.target.value)}
                placeholder={isAr ? 'الصق بيانات النسخة الاحتياطية JSON هنا...' : 'Paste exported Nazmli backup JSON here...'}
                className="nz-input-field w-full p-3 rounded-[var(--nz-radius)] bg-nz-surface border border-nz-outline-variant font-mono text-mono-sm text-nz-on-surface focus:outline-none"
              />
              {pasteError && (
                <p className="font-body text-[12px] text-nz-secondary">{pasteError}</p>
              )}
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setPasteModalOpen(false)}
                  className="nz-btn-secondary px-4 py-2 rounded-[var(--nz-radius)] bg-nz-surface border border-nz-outline-variant font-label text-label-sm text-nz-on-surface"
                >
                  {isAr ? 'إلغاء' : 'Cancel'}
                </button>
                <button
                  type="button"
                  onClick={handlePasteRestore}
                  className="nz-btn-glow px-4 py-2 rounded-[var(--nz-radius)] bg-nz-primary text-nz-on-primary font-label text-label-sm font-semibold"
                >
                  {isAr ? 'استعادة البيانات' : 'Restore Data'}
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
