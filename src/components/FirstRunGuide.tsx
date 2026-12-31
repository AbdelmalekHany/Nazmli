import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNazmli } from '../context/NazmliContext';
import { Icon } from './Icon';

type PreferredSide = 'top' | 'bottom' | 'start' | 'end';

interface GuideStepDef {
  id: string;
  selector: string;
  icon: string;
  preferredSide: PreferredSide;
  padding?: number;
  radius?: number;
  tone?: 'primary' | 'gold';
  shortcut?: string;
  islamicOnly?: boolean;
  tasbihOnly?: boolean;
  titleEn: string;
  titleAr: string;
  bodyEn: string;
  bodyAr: string;
  bodyEnNonIslamic?: string;
  bodyArNonIslamic?: string;
}

interface RectBox {
  top: number;
  left: number;
  width: number;
  height: number;
}

type ResolvedSide = 'top' | 'bottom' | 'left' | 'right';

const GUIDE_STEPS: GuideStepDef[] = [
  {
    id: 'sidebar-nav',
    selector: '[data-tour="sidebar-nav"]',
    icon: 'home',
    preferredSide: 'end',
    padding: 8,
    radius: 14,
    shortcut: '1–8',
    titleEn: 'Move between views',
    titleAr: 'التنقل بين الأقسام',
    bodyEn:
      'Switch between Home, Today, Planner, Tasks, Focus, Habits, and Analytics. Press keys 1–8 anytime to jump straight to a section.',
    bodyAr:
      'تنقّل بسهولة بين الرئيسية واليوم والمخطط والمهام والتركيز والعادات والتحليلات. اضغط الأرقام 1–8 في أي وقت للانتقال السريع.',
  },
  {
    id: 'compact-nav',
    selector: '[data-tour="compact-nav"]',
    icon: 'home',
    preferredSide: 'top',
    padding: 4,
    radius: 12,
    titleEn: 'Move between views',
    titleAr: 'التنقل بين الأقسام',
    bodyEn:
      'Tap any tab along the bottom bar to move between Home, Today, Planner, Tasks, Focus, Habits, Analytics, and Settings.',
    bodyAr:
      'اضغط على أي قسم في الشريط السفلي للتنقل بين الرئيسية واليوم والمخطط والمهام والتركيز والعادات والتحليلات والإعدادات.',
  },
  {
    id: 'sidebar-quick-access',
    selector: '[data-tour="sidebar-quick-access"]',
    icon: 'tune',
    preferredSide: 'end',
    padding: 8,
    radius: 14,
    titleEn: 'Mode, theme & alerts',
    titleAr: 'الوضع والمظهر والتنبيهات',
    bodyEn:
      'Turn Islamic features on or off, flip between dark and light themes, or pause desktop notifications right from the sidebar.',
    bodyAr:
      'فعّل أو أوقف الميزات الإسلامية، وبدّل بين المظهر الداكن والفاتح، أو أوقف التنبيهات مؤقتًا مباشرة من الشريط الجانبي.',
    bodyEnNonIslamic:
      'Switch between dark and light themes, pause notifications, or enable Islamic prayer and dhikr features anytime.',
    bodyArNonIslamic:
      'بدّل بين المظهر الداكن والفاتح، أو أوقف التنبيهات، أو فعّل ميزات الصلاة والأذكار في أي وقت.',
  },
  {
    id: 'sidebar-tasbih',
    selector: '[data-tour="sidebar-tasbih"]',
    icon: 'bolt',
    preferredSide: 'end',
    padding: 8,
    radius: 14,
    tone: 'gold',
    shortcut: 'T',
    islamicOnly: true,
    tasbihOnly: true,
    titleEn: 'Built-in Tasbih counter',
    titleAr: 'المسبحة اليومية',
    bodyEn:
      'Tap to count dhikr, cycle through phrases, or click the target number to switch between 33, 99, and 100. Press T from anywhere to count.',
    bodyAr:
      'اضغط للتسبيح، وتنقّل بين الأذكار، أو اضغط على رقم الهدف للتبديل بين 33 و99 و100. يمكنك أيضًا الضغط على T من أي صفحة.',
  },
  {
    id: 'sidebar-ask',
    selector: '[data-tour="sidebar-ask"]',
    icon: 'auto_awesome',
    preferredSide: 'end',
    padding: 6,
    radius: 12,
    titleEn: 'Ask Nazmli',
    titleAr: 'اسأل نظملي',
    bodyEn:
      'Open the Planner assistant to add, complete, or move tasks, structure your day, and check prayer times using plain language.',
    bodyAr:
      'افتح مساعد المخطط لإضافة المهام أو إكمالها أو نقلها وترتيب يومك ومعرفة مواقيت الصلاة بكتابة طبيعية.',
    bodyEnNonIslamic:
      'Open the Planner assistant to add, complete, or move tasks and organize your day using plain language.',
    bodyArNonIslamic:
      'افتح مساعد المخطط لإضافة المهام أو إكمالها أو نقلها وترتيب يومك تلقائيًا بكتابة طبيعية.',
  },
  {
    id: 'titlebar-search',
    selector: '[data-tour="titlebar-search"]',
    icon: 'search',
    preferredSide: 'bottom',
    padding: 6,
    radius: 12,
    shortcut: 'Ctrl+K',
    titleEn: 'Search & quick commands',
    titleAr: 'البحث والأوامر السريعة',
    bodyEn:
      'Search tasks, habits, and settings instantly, or press Ctrl+K for quick commands. No match? Hit Enter to add it as a task.',
    bodyAr:
      'ابحث في مهامك وعاداتك وإعداداتك فورًا، أو اضغط Ctrl+K للأوامر السريعة. إن لم توجد نتيجة فاضغط Enter لإضافتها كمهمة.',
  },
  {
    id: 'titlebar-search-mobile',
    selector: '[data-tour="titlebar-search-mobile"]',
    icon: 'search',
    preferredSide: 'bottom',
    padding: 6,
    radius: 12,
    titleEn: 'Search & quick commands',
    titleAr: 'البحث والأوامر السريعة',
    bodyEn:
      'Tap here to search across your tasks, habits, and settings or run quick commands from anywhere.',
    bodyAr:
      'اضغط هنا للبحث في مهامك وعاداتك وإعداداتك أو لتنفيذ الأوامر السريعة من أي مكان.',
  },
  {
    id: 'titlebar-actions',
    selector: '[data-tour="titlebar-actions"]',
    icon: 'notifications',
    preferredSide: 'bottom',
    padding: 6,
    radius: 12,
    titleEn: 'Quick notes & notifications',
    titleAr: 'الملاحظات السريعة والتنبيهات',
    bodyEn:
      'Jot fleeting ideas into your Quick Notes drawer anytime, or open the bell to review recent reminders and preview floating alerts.',
    bodyAr:
      'دوّن أفكارك السريعة في قائمة الملاحظات في أي وقت، أو افتح جرس الإشعارات لمراجعة تنبيهاتك ومعاينة الإشعارات.',
  },
  {
    id: 'home-prayers',
    selector: '[data-tour="home-prayers"]',
    icon: 'mosque',
    preferredSide: 'bottom',
    padding: 6,
    radius: 18,
    tone: 'gold',
    islamicOnly: true,
    titleEn: 'Your day around prayers',
    titleAr: 'يومك حول مواقيت الصلاة',
    bodyEn:
      'Follow the daylight arc for live prayer times, check off completed prayers directly on the card, or click to open your full Today schedule.',
    bodyAr:
      'تابع مواقيت الصلاة لحظة بلحظة، وسجّل صلواتك المكتملة مباشرة، أو اضغط لفتح خطة اليوم الكاملة.',
  },
  {
    id: 'home-plan',
    selector: '[data-tour="home-plan"]',
    icon: 'calendar_check',
    preferredSide: 'end',
    padding: 6,
    radius: 16,
    titleEn: "Today's plan & quick add",
    titleAr: 'خطة اليوم والإضافة السريعة',
    bodyEn:
      'Review tasks laid out around your next prayer, jump straight into Focus on your active item, or type at the bottom to add a task fast.',
    bodyAr:
      'راجع مهامك المرتبة حول الصلاة القادمة، وابدأ التركيز مباشرة من المهمة النشطة، أو اكتب بالأسفل لإضافة مهمة بسرعة.',
    bodyEnNonIslamic:
      'See today’s tasks in order, launch a focus session from your active item, or type at the bottom to add a new task fast.',
    bodyArNonIslamic:
      'راجع مهام اليوم بالترتيب، وابدأ جلسة تركيز من مهمتك النشطة، أو اكتب بالأسفل لإضافة مهمة جديدة بسرعة.',
  },
  {
    id: 'home-timer',
    selector: '[data-tour="home-timer"]',
    icon: 'timer',
    preferredSide: 'start',
    padding: 6,
    radius: 16,
    shortcut: 'Space',
    titleEn: 'Focus timer',
    titleAr: 'مؤقت التركيز',
    bodyEn:
      'Start a Pomodoro session linked to your active task, or switch between Focus and Break. Press Space anytime to start or pause.',
    bodyAr:
      'ابدأ جلسة تركيز مرتبطة بمهمتك النشطة، أو بدّل بين التركيز والاستراحة. اضغط Space في أي وقت للتشغيل أو الإيقاف.',
  },
  {
    id: 'home-summary',
    selector: '[data-tour="home-summary"]',
    icon: 'bar_chart',
    preferredSide: 'start',
    padding: 6,
    radius: 16,
    titleEn: 'Daily summary shortcuts',
    titleAr: 'ملخص اليوم والاختصارات',
    bodyEn:
      'Track completed tasks, remaining items, focus minutes, and due habits at a glance. Click any quadrant to open its full view.',
    bodyAr:
      'تابع المهام المكتملة والمتبقية ودقائق التركيز والعادات في لمحة واحدة. اضغط على أي جزء للانتقال إلى صفحته الكاملة.',
  },
  {
    id: 'home-island',
    selector: '[data-tour="home-island"]',
    icon: 'notifications_active',
    preferredSide: 'top',
    padding: 6,
    radius: 16,
    titleEn: 'Floating Desktop Island',
    titleAr: 'الشريط العائم',
    bodyEn:
      'Keep your focus timer, next prayer, open tasks, and notes floating above your work. Toggle it or startup behavior anytime here.',
    bodyAr:
      'أبقِ مؤقت التركيز والصلاة القادمة والمهام والملاحظات أمامك أثناء العمل. يمكنك إظهار الشريط أو إخفاؤه وتفعيل التشغيل التلقائي من هنا.',
    bodyEnNonIslamic:
      'Keep your focus timer, open tasks, and notes floating above your work. Toggle it or startup behavior anytime here.',
    bodyArNonIslamic:
      'أبقِ مؤقت التركيز والمهام والملاحظات أمامك أثناء العمل. يمكنك إظهار الشريط أو إخفاؤه وتفعيل التشغيل التلقائي من هنا.',
  },
  {
    id: 'quick-add-fab',
    selector: '[data-tour="quick-add-fab"]',
    icon: 'add',
    preferredSide: 'top',
    padding: 8,
    radius: 999,
    shortcut: 'N',
    titleEn: 'Quick Add from anywhere',
    titleAr: 'الإضافة السريعة من أي مكان',
    bodyEn:
      'Add a task, habit, or quick note, start focus, log a prayer, or tap Tasbih from any screen with one click.',
    bodyAr:
      'أضف مهمة أو عادة أو ملاحظة سريعة، أو ابدأ التركيز، أو سجّل صلاة أو تسبيح من أي صفحة بنقرة واحدة.',
    bodyEnNonIslamic:
      'Add a task, habit, or quick note, start focus, or open your daily review from any screen with one click.',
    bodyArNonIslamic:
      'أضف مهمة أو عادة أو ملاحظة سريعة، أو ابدأ التركيز، أو افتح مراجعتك اليومية من أي صفحة بنقرة واحدة.',
  },
  {
    id: 'sidebar-prefs',
    selector: '[data-tour="sidebar-prefs"]',
    icon: 'settings',
    preferredSide: 'end',
    padding: 8,
    radius: 12,
    shortcut: '?',
    titleEn: 'Make Nazmli yours',
    titleAr: 'اجعل نظملي على طريقتك',
    bodyEn:
      'Fine-tune colors, prayer calculation methods, sounds, and backups here. You can replay this guide or press ? for shortcuts anytime.',
    bodyAr:
      'خصّص الألوان وطرق حساب الصلاة والأصوات والنسخ الاحتياطي من هنا. يمكنك إعادة هذا الدليل أو الضغط على ? للاختصارات في أي وقت.',
    bodyEnNonIslamic:
      'Fine-tune colors, notifications, sounds, and backups here. You can replay this guide or press ? for shortcuts anytime.',
    bodyArNonIslamic:
      'خصّص الألوان والإشعارات والأصوات والنسخ الاحتياطي من هنا. يمكنك إعادة هذا الدليل أو الضغط على ? للاختصارات في أي وقت.',
  },
];

function isElementVisible(selector: string): boolean {
  if (typeof document === 'undefined') return false;
  const el = document.querySelector<HTMLElement>(selector);
  if (!el) return false;
  const rect = el.getBoundingClientRect();
  if (rect.width < 8 || rect.height < 8) return false;
  const style = window.getComputedStyle(el);
  return style.display !== 'none' && style.visibility !== 'hidden' && Number(style.opacity) > 0;
}

function getTargetRect(selector: string, padding: number): RectBox | null {
  const el = document.querySelector<HTMLElement>(selector);
  if (!el) return null;
  const rect = el.getBoundingClientRect();
  if (rect.width < 8 || rect.height < 8) return null;
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const left = Math.max(4, rect.left - padding);
  const top = Math.max(4, rect.top - padding);
  const right = Math.min(vw - 4, rect.right + padding);
  const bottom = Math.min(vh - 4, rect.bottom + padding);
  return {
    top,
    left,
    width: Math.max(0, right - left),
    height: Math.max(0, bottom - top),
  };
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function computeCardPlacement(
  target: RectBox,
  cardWidth: number,
  cardHeight: number,
  preferred: PreferredSide,
  isAr: boolean,
): { top: number; left: number; side: ResolvedSide; arrowOffset: number } {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const margin = 16;
  const gap = 16;

  const preferredPhysical: ResolvedSide =
    preferred === 'start'
      ? isAr
        ? 'right'
        : 'left'
      : preferred === 'end'
        ? isAr
          ? 'left'
          : 'right'
        : preferred;

  const space = {
    right: vw - (target.left + target.width) - margin,
    left: target.left - margin,
    bottom: vh - (target.top + target.height) - margin,
    top: target.top - margin,
  };

  const canFit = (side: ResolvedSide) => {
    if (side === 'right' || side === 'left') return space[side] >= cardWidth + gap;
    return space[side] >= cardHeight + gap;
  };

  const order: ResolvedSide[] = [
    preferredPhysical,
    preferredPhysical === 'right'
      ? 'left'
      : preferredPhysical === 'left'
        ? 'right'
        : preferredPhysical === 'bottom'
          ? 'top'
          : 'bottom',
    'bottom',
    'top',
    isAr ? 'left' : 'right',
    isAr ? 'right' : 'left',
  ];

  let side: ResolvedSide = order.find(canFit) ?? preferredPhysical;

  if (!canFit(side)) {
    // Fallback to the side with the largest available room.
    const ranked = (['bottom', 'top', 'right', 'left'] as ResolvedSide[]).sort(
      (a, b) => space[b] - space[a],
    );
    side = ranked[0];
  }

  let top = 0;
  let left = 0;
  const targetCx = target.left + target.width / 2;
  const targetCy = target.top + target.height / 2;

  if (side === 'right') {
    left = target.left + target.width + gap;
    top = targetCy - cardHeight / 2;
  } else if (side === 'left') {
    left = target.left - gap - cardWidth;
    top = targetCy - cardHeight / 2;
  } else if (side === 'bottom') {
    top = target.top + target.height + gap;
    left = targetCx - cardWidth / 2;
  } else {
    top = target.top - gap - cardHeight;
    left = targetCx - cardWidth / 2;
  }

  left = clamp(left, margin, Math.max(margin, vw - margin - cardWidth));
  top = clamp(top, margin, Math.max(margin, vh - margin - cardHeight));

  const arrowOffset =
    side === 'left' || side === 'right'
      ? clamp(targetCy - top, 24, Math.max(24, cardHeight - 24))
      : clamp(targetCx - left, 24, Math.max(24, cardWidth - 24));

  return { top, left, side, arrowOffset };
}

export function FirstRunGuide() {
  const {
    data,
    guideOpen,
    setupModalOpen,
    activeView,
    setActiveView,
    completeGuide,
    updatePreferences,
  } = useNazmli();

  const isAr = data.preferences.language === 'ar';
  const islamic = data.preferences.islamicMode;
  const showTasbih = islamic && data.preferences.showTasbih;
  const isDark = data.preferences.theme !== 'light';

  const [activeStepId, setActiveStepId] = useState<string>(GUIDE_STEPS[0].id);
  const [targetRect, setTargetRect] = useState<RectBox | null>(null);
  const [viewport, setViewport] = useState(() => ({
    w: typeof window === 'undefined' ? 1440 : window.innerWidth,
    h: typeof window === 'undefined' ? 900 : window.innerHeight,
  }));
  const [cardSize, setCardSize] = useState({ w: 344, h: 210 });
  const cardRef = useRef<HTMLDivElement>(null);
  const primaryBtnRef = useRef<HTMLButtonElement>(null);
  const scrollTimerRef = useRef<number | null>(null);
  const [layoutTick, setLayoutTick] = useState(0);

  // Filter steps dynamically by mode, Tasbih visibility, and mounted visible target elements.
  const steps = useMemo(() => {
    if (!guideOpen) return [];
    // layoutTick ensures re-evaluation when viewport resizes or Home mounts.
    void layoutTick;
    return GUIDE_STEPS.filter((step) => {
      if (step.islamicOnly && !islamic) return false;
      if (step.tasbihOnly && !showTasbih) return false;
      return isElementVisible(step.selector);
    });
  }, [guideOpen, islamic, showTasbih, layoutTick]);

  const currentIdx = useMemo(() => {
    if (steps.length === 0) return 0;
    const found = steps.findIndex((s) => s.id === activeStepId);
    return found >= 0 ? found : 0;
  }, [steps, activeStepId]);

  const currentStep = steps[currentIdx] ?? null;

  // Reset to first step whenever the guide opens and make sure Home is visible.
  useEffect(() => {
    if (!guideOpen) return;
    if (activeView !== 'home') {
      setActiveView('home');
    }
    setActiveStepId(GUIDE_STEPS[0].id);
    const raf = window.requestAnimationFrame(() => {
      setLayoutTick((t) => t + 1);
    });
    const timer = window.setTimeout(() => {
      setLayoutTick((t) => t + 1);
    }, 120);
    return () => {
      window.cancelAnimationFrame(raf);
      window.clearTimeout(timer);
    };
  }, [guideOpen]);

  // Re-evaluate steps cleanly when mode, language, or view changes while open.
  useEffect(() => {
    if (!guideOpen) return;
    setLayoutTick((t) => t + 1);
    const raf = window.requestAnimationFrame(() => {
      setLayoutTick((t) => t + 1);
    });
    const timer = window.setTimeout(() => {
      setLayoutTick((t) => t + 1);
    }, 100);
    return () => {
      window.cancelAnimationFrame(raf);
      window.clearTimeout(timer);
    };
  }, [guideOpen, islamic, showTasbih, data.preferences.language, activeView]);

  const measureCurrentTarget = useCallback(() => {
    if (!currentStep) {
      setTargetRect(null);
      return;
    }
    const next = getTargetRect(currentStep.selector, currentStep.padding ?? 8);
    setTargetRect((prev) => {
      if (!next) return null;
      if (
        prev &&
        Math.abs(prev.top - next.top) < 0.5 &&
        Math.abs(prev.left - next.left) < 0.5 &&
        Math.abs(prev.width - next.width) < 0.5 &&
        Math.abs(prev.height - next.height) < 0.5
      ) {
        return prev;
      }
      return next;
    });
  }, [currentStep]);

  // Re-measure whenever layoutTick, language, or mode updates (even if currentStep identity is unchanged).
  useEffect(() => {
    if (!guideOpen || !currentStep) return;
    measureCurrentTarget();
    const raf1 = window.requestAnimationFrame(() => {
      measureCurrentTarget();
    });
    const raf2 = window.requestAnimationFrame(() => {
      measureCurrentTarget();
    });
    return () => {
      window.cancelAnimationFrame(raf1);
      window.cancelAnimationFrame(raf2);
    };
  }, [guideOpen, currentStep, layoutTick, isAr, islamic, showTasbih, measureCurrentTarget]);

  // Scroll the target cleanly into view when changing steps, then measure.
  useEffect(() => {
    if (!guideOpen || !currentStep) return;
    if (scrollTimerRef.current !== null) {
      window.clearTimeout(scrollTimerRef.current);
      scrollTimerRef.current = null;
    }
    const el = document.querySelector<HTMLElement>(currentStep.selector);
    if (!el) {
      setTargetRect(null);
      return;
    }

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const scrollContainer = document.getElementById('nz-main-scroll');
    const inMainScroll = scrollContainer?.contains(el) ?? false;

    if (inMainScroll && scrollContainer) {
      const containerRect = scrollContainer.getBoundingClientRect();
      const elRect = el.getBoundingClientRect();
      const margin = 24;
      const needsScroll =
        elRect.top < containerRect.top + margin ||
        elRect.bottom > containerRect.bottom - margin;

      if (needsScroll) {
        const deltaTop =
          elRect.top -
          containerRect.top -
          Math.max(margin, (containerRect.height - elRect.height) / 2);
        scrollContainer.scrollTo({
          top: Math.max(0, scrollContainer.scrollTop + deltaTop),
          behavior: prefersReduced ? 'auto' : 'smooth',
        });
        measureCurrentTarget();
        scrollTimerRef.current = window.setTimeout(() => {
          scrollTimerRef.current = null;
          measureCurrentTarget();
        }, prefersReduced ? 20 : 280);
      } else {
        measureCurrentTarget();
      }
    } else {
      measureCurrentTarget();
    }

    const focusRaf = window.requestAnimationFrame(() => {
      primaryBtnRef.current?.focus({ preventScroll: true });
    });

    return () => {
      window.cancelAnimationFrame(focusRaf);
      if (scrollTimerRef.current !== null) {
        window.clearTimeout(scrollTimerRef.current);
        scrollTimerRef.current = null;
      }
    };
  }, [guideOpen, currentStep, measureCurrentTarget]);

  // Keep spotlight synced during resize, scroll, or DOM layout shifts.
  useEffect(() => {
    if (!guideOpen) return;
    const mainScroll = document.getElementById('nz-main-scroll');
    let rafId = 0;
    const scheduleMeasure = () => {
      if (rafId) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = 0;
        setViewport({ w: window.innerWidth, h: window.innerHeight });
        measureCurrentTarget();
      });
    };
    const handleResize = () => {
      scheduleMeasure();
      setLayoutTick((t) => t + 1);
    };

    window.addEventListener('resize', handleResize);
    window.addEventListener('scroll', scheduleMeasure, true);
    mainScroll?.addEventListener('scroll', scheduleMeasure, { passive: true });
    const ro =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(scheduleMeasure)
        : null;
    if (ro) {
      ro.observe(document.body);
      const targetEl = currentStep ? document.querySelector(currentStep.selector) : null;
      if (targetEl) ro.observe(targetEl);
    }

    const mo =
      typeof MutationObserver !== 'undefined'
        ? new MutationObserver(() => {
            scheduleMeasure();
            setLayoutTick((t) => t + 1);
          })
        : null;
    if (mo) {
      mo.observe(document.documentElement, {
        attributes: true,
        attributeFilter: ['dir', 'lang', 'class'],
      });
    }

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('scroll', scheduleMeasure, true);
      mainScroll?.removeEventListener('scroll', scheduleMeasure);
      ro?.disconnect();
      mo?.disconnect();
    };
  }, [guideOpen, currentStep, measureCurrentTarget]);

  // Measure the coachmark card so edge clamping is always exact.
  useLayoutEffect(() => {
    if (!guideOpen || !cardRef.current) return;
    const rect = cardRef.current.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) {
      setCardSize((prev) =>
        Math.abs(prev.w - rect.width) > 1 || Math.abs(prev.h - rect.height) > 1
          ? { w: rect.width, h: rect.height }
          : prev,
      );
    }
  }, [guideOpen, currentStep, isAr, islamic, currentIdx]);

  const goNext = useCallback(() => {
    if (currentIdx >= steps.length - 1) {
      completeGuide();
      return;
    }
    const next = steps[currentIdx + 1];
    if (next) setActiveStepId(next.id);
  }, [currentIdx, steps, completeGuide]);

  const goPrev = useCallback(() => {
    if (currentIdx <= 0) return;
    const prev = steps[currentIdx - 1];
    if (prev) setActiveStepId(prev.id);
  }, [currentIdx, steps]);

  // Keyboard navigation (RTL-aware ArrowLeft / ArrowRight, Enter, Esc).
  useEffect(() => {
    if (!guideOpen || setupModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        completeGuide();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        if (isAr) goPrev();
        else goNext();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        if (isAr) goNext();
        else goPrev();
      } else if (e.key === 'Enter' && !(e.target instanceof HTMLButtonElement)) {
        e.preventDefault();
        goNext();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [guideOpen, setupModalOpen, isAr, goNext, goPrev, completeGuide]);

  if (!guideOpen || setupModalOpen || !currentStep || !targetRect) return null;

  const isFirst = currentIdx === 0;
  const isLast = currentIdx === steps.length - 1;
  const isGold = currentStep.tone === 'gold';
  const progressPct = steps.length > 0 ? (currentIdx + 1) / steps.length : 1;
  const cutoutRadius = Math.min(
    currentStep.radius ?? 14,
    targetRect.width / 2,
    targetRect.height / 2,
  );

  const title = isAr ? currentStep.titleAr : currentStep.titleEn;
  const body = isAr
    ? !islamic && currentStep.bodyArNonIslamic
      ? currentStep.bodyArNonIslamic
      : currentStep.bodyAr
    : !islamic && currentStep.bodyEnNonIslamic
      ? currentStep.bodyEnNonIslamic
      : currentStep.bodyEn;

  const placement = computeCardPlacement(
    targetRect,
    cardSize.w,
    cardSize.h,
    currentStep.preferredSide,
    isAr,
  );

  const scrimColor = isDark ? 'rgba(4, 11, 9, 0.64)' : 'rgba(12, 24, 20, 0.44)';
  const accentColor = isGold ? 'var(--nz-gold)' : 'var(--nz-primary)';

  const pointerStyle: React.CSSProperties =
    placement.side === 'right'
      ? { left: -6, top: placement.arrowOffset - 6, borderRight: 'none', borderTop: 'none' }
      : placement.side === 'left'
        ? { right: -6, top: placement.arrowOffset - 6, borderLeft: 'none', borderBottom: 'none' }
        : placement.side === 'bottom'
          ? { top: -6, left: placement.arrowOffset - 6, borderBottom: 'none', borderRight: 'none' }
          : { bottom: -6, left: placement.arrowOffset - 6, borderTop: 'none', borderLeft: 'none' };

  const overlay = (
    <div
      className="fixed inset-0 z-[110]"
      dir={isAr ? 'rtl' : 'ltr'}
      aria-live="polite"
    >
      {/* Dimming scrim with crisp rounded-rect cutout over the active screen element */}
      <svg
        width={viewport.w}
        height={viewport.h}
        viewBox={`0 0 ${viewport.w} ${viewport.h}`}
        className="fixed inset-0 pointer-events-auto"
        onClick={completeGuide}
        aria-hidden="true"
      >
        <defs>
          <mask id="nz-guide-spotlight-mask">
            <rect x="0" y="0" width={viewport.w} height={viewport.h} fill="white" />
            <rect
              x={targetRect.left}
              y={targetRect.top}
              width={targetRect.width}
              height={targetRect.height}
              rx={cutoutRadius}
              ry={cutoutRadius}
              fill="black"
            />
          </mask>
        </defs>
        <rect
          x="0"
          y="0"
          width={viewport.w}
          height={viewport.h}
          fill={scrimColor}
          mask="url(#nz-guide-spotlight-mask)"
        />
      </svg>

      {/* Crisp spotlight frame ring around the active element */}
      <div
        aria-hidden="true"
        className="fixed pointer-events-none transition-[transform,opacity] duration-200 ease-[cubic-bezier(0.16,1,0.3,1)]"
        style={{
          top: 0,
          left: 0,
          width: targetRect.width,
          height: targetRect.height,
          borderRadius: cutoutRadius,
          transform: `translate3d(${targetRect.left}px, ${targetRect.top}px, 0)`,
          border: `1.5px solid ${accentColor}`,
          boxShadow: isGold
            ? '0 0 0 4px color-mix(in srgb, var(--nz-gold) 18%, transparent)'
            : '0 0 0 4px color-mix(in srgb, var(--nz-primary) 18%, transparent)',
        }}
      />

      {/* Coachmark card anchored cleanly to the highlighted element */}
      <div
        ref={cardRef}
        onClick={(e) => e.stopPropagation()}
        style={{
          top: 0,
          left: 0,
          transform: `translate3d(${placement.left}px, ${placement.top}px, 0)`,
        }}
        className="fixed w-[336px] max-w-[calc(100vw-2rem)] transition-transform duration-200 ease-[cubic-bezier(0.16,1,0.3,1)]"
      >
        <div
          key={currentStep.id}
          role="dialog"
          aria-modal="true"
          aria-label={title}
          className="nz-dropdown-in relative rounded-[var(--nz-radius-md)] border border-nz-outline-variant bg-nz-surface-low text-nz-on-surface shadow-[0_24px_64px_-16px_rgba(0,0,0,0.55)]"
        >
          {/* Subtle directional caret pointing to the spotlight */}
          <span
            aria-hidden="true"
            style={pointerStyle}
            className="absolute z-0 w-3 h-3 rotate-45 bg-nz-surface-low border border-nz-outline-variant pointer-events-none"
          />

          {/* Hairline accent highlight along top edge */}
          <span
            aria-hidden="true"
            className={`pointer-events-none absolute inset-x-4 top-0 h-[1.5px] rounded-full z-10 ${
              isGold
                ? 'bg-gradient-to-r from-transparent via-gold/75 to-transparent'
                : 'bg-gradient-to-r from-transparent via-nz-primary/75 to-transparent'
            }`}
          />

          <div className="relative z-10 p-4 flex flex-col gap-3">
          {/* Header: quiet unboxed progress index + Skip/Close */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span
                className={`w-7 h-7 rounded-[var(--nz-radius-sm)] flex items-center justify-center shrink-0 ${
                  isGold
                    ? 'bg-gold/14 text-gold'
                    : 'bg-nz-primary/14 text-nz-primary'
                }`}
              >
                <Icon name={currentStep.icon} size={15} />
              </span>
              <span className="font-mono text-[11.5px] text-nz-on-surface-variant tabular-nums whitespace-nowrap">
                {currentIdx + 1} / {steps.length}
                {currentStep.shortcut ? (
                  <>
                    <span className="mx-1.5 opacity-55" aria-hidden="true">·</span>
                    <kbd className="font-mono text-[11px] text-nz-on-surface">{currentStep.shortcut}</kbd>
                  </>
                ) : null}
              </span>
            </div>

            <button
              type="button"
              onClick={completeGuide}
              aria-label={isAr ? 'تخطي الدليل' : 'Skip guide'}
              className="nz-btn-ghost px-2 py-1 rounded-[var(--nz-radius-sm)] font-label text-[11.5px] text-nz-on-surface-variant hover:text-nz-on-surface whitespace-nowrap shrink-0"
            >
              {isAr ? 'تخطي' : 'Skip'}
            </button>
          </div>

          {/* Copy */}
          <div className="flex flex-col gap-1.5">
            <h2
              className={`${
                isAr ? 'font-arabic text-[19px] leading-snug font-bold' : 'font-display text-[17px] leading-snug font-bold'
              } text-nz-on-surface`}
              style={{ textWrap: 'balance' }}
            >
              {title}
            </h2>
            <p className="font-body text-[13px] leading-relaxed text-nz-on-surface-variant">
              {body}
            </p>
          </div>

          {/* First-step quick versatility controls: switch language & Islamic mode live */}
          {isFirst && (
            <div className="pt-3 border-t border-nz-outline-variant/60 flex items-center justify-between gap-3">
              <div
                className="nz-seg-group grid-cols-2 bg-nz-surface min-w-[104px]"
                role="group"
                aria-label={isAr ? 'اللغة' : 'Language'}
              >
                <span
                  aria-hidden="true"
                  className={`nz-seg-thumb w-[calc(50%-2px)] ${
                    isAr ? 'translate-x-full rtl:-translate-x-full' : 'translate-x-0'
                  }`}
                />
                <button
                  type="button"
                  aria-pressed={!isAr}
                  onClick={() => updatePreferences({ language: 'en' })}
                  className={`nz-seg-btn px-2 py-1 rounded-[var(--nz-radius-sm)] font-label text-[11px] font-semibold whitespace-nowrap ${
                    !isAr ? 'text-nz-primary' : 'text-nz-on-surface-variant hover:text-nz-on-surface'
                  }`}
                >
                  EN
                </button>
                <button
                  type="button"
                  aria-pressed={isAr}
                  onClick={() => updatePreferences({ language: 'ar' })}
                  className={`nz-seg-btn px-2 py-1 rounded-[var(--nz-radius-sm)] font-arabic text-[12.5px] leading-none whitespace-nowrap ${
                    isAr ? 'text-nz-primary' : 'text-nz-on-surface-variant hover:text-nz-on-surface'
                  }`}
                >
                  عربي
                </button>
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={islamic}
                onClick={() => updatePreferences({ islamicMode: !islamic })}
                className="nz-switch-row flex items-center gap-2 px-1.5 py-1 rounded-[var(--nz-radius-sm)] whitespace-nowrap shrink-0"
              >
                <span className="font-label text-[12px] text-nz-on-surface-variant">
                  {isAr ? 'إسلامي' : 'Islamic'}
                </span>
                <span
                  data-checked={islamic}
                  className="nz-switch-track nz-switch-track-sm w-8 h-4"
                >
                  <span className="nz-switch-knob w-3 h-3" />
                </span>
              </button>
            </div>
          )}

          {/* Hairline progress rail */}
          <div className="w-full h-[2px] rounded-full bg-nz-outline-variant/40 overflow-hidden">
            <div
              className={`h-full w-full rounded-full origin-left rtl:origin-right transition-transform duration-200 ease-out ${
                isGold ? 'bg-gold' : 'bg-nz-primary'
              }`}
              style={{ transform: `scaleX(${progressPct})` }}
            />
          </div>

          {/* Navigation actions */}
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              disabled={isFirst}
              onClick={goPrev}
              className="nz-btn-ghost inline-flex items-center gap-1 px-2.5 py-1.5 rounded-[var(--nz-radius)] font-label text-[12.5px] text-nz-on-surface-variant hover:text-nz-on-surface disabled:opacity-35 disabled:pointer-events-none whitespace-nowrap"
            >
              <Icon name="chevron_left" size={14} className="rtl:rotate-180" />
              <span>{isAr ? 'السابق' : 'Back'}</span>
            </button>

            <button
              ref={primaryBtnRef}
              type="button"
              onClick={goNext}
              className={`inline-flex items-center gap-1.5 px-4 py-1.5 rounded-[var(--nz-radius)] font-label text-[12.5px] font-semibold whitespace-nowrap transition-transform active:scale-[0.98] ${
                isGold
                  ? 'bg-gold text-nz-on-gold'
                  : 'nz-btn-glow bg-nz-primary text-nz-on-primary'
              }`}
            >
              <span>
                {isLast
                  ? isAr
                    ? 'إنهاء الجولة'
                    : 'Done'
                  : isAr
                    ? 'التالي'
                    : 'Next'}
              </span>
              {!isLast && (
                <Icon name="arrow_forward" size={13} strokeWidth={2.3} className="rtl:rotate-180" />
              )}
            </button>
          </div>
          </div>
        </div>
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(overlay, document.body) : overlay;
}
