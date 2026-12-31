import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Icon } from './Icon';
import { getContrastRatio, hexToRgb, pickReadableInkOnColor, rgbToHex } from '../utils/theme';

export interface ColorTemplateOption {
  name: string;
  nameAr: string;
  hex: string;
  mode?: 'dark' | 'light';
}

export interface CustomColorPickerProps {
  value: string;
  onChange: (hex: string, meta?: { templateName?: string; mode?: 'dark' | 'light' }) => void;
  onPreviewChange?: (hex: string, meta?: { mode?: 'dark' | 'light' }) => void;
  label: string;
  triggerLabel: string;
  templates: ColorTemplateOption[];
  variant?: 'background' | 'accent' | 'secondary';
  isAr?: boolean;
  isCustomActive?: boolean;
  compact?: boolean;
  contrastAgainst?: string;
}

const RECENT_STORAGE_KEY = 'nazmli-recent-colors-v1';
const MAX_RECENT_COLORS = 6;

const EXTRA_BG_TEMPLATES: ColorTemplateOption[] = [
  { name: 'Pure Night', nameAr: 'ليل صافي', hex: '#09090B', mode: 'dark' },
  { name: 'Midnight Teal', nameAr: 'تركواز ليلي', hex: '#07171B', mode: 'dark' },
  { name: 'Nordic Pine', nameAr: 'صنوبر شمالي', hex: '#0F1B16', mode: 'dark' },
  { name: 'Storm Blue', nameAr: 'أزرق عاصف', hex: '#101826', mode: 'dark' },
  { name: 'Aubergine', nameAr: 'باذنجاني داكن', hex: '#19111E', mode: 'dark' },
  { name: 'Sepia Night', nameAr: 'سيبيا ليلية', hex: '#1A1611', mode: 'dark' },
  { name: 'Sage Linen', nameAr: 'كتان مريمية', hex: '#EEF5F0', mode: 'light' },
  { name: 'Paper Sand', nameAr: 'رمل ورقي', hex: '#F3EEE4', mode: 'light' },
  { name: 'Sky Wash', nameAr: 'غسق سماوي', hex: '#EFF6FB', mode: 'light' },
  { name: 'Lavender Veil', nameAr: 'حجاب لافندر', hex: '#F4F1FA', mode: 'light' },
];

const EXTRA_ACCENT_TEMPLATES: ColorTemplateOption[] = [
  { name: 'Forest Mint', nameAr: 'نعناع غابة', hex: '#1FA97A' },
  { name: 'Aqua Surge', nameAr: 'موجة فيروزية', hex: '#26C6DA' },
  { name: 'Periwinkle', nameAr: 'أزرق بنفسجي', hex: '#8894F8' },
  { name: 'Orchid Pink', nameAr: 'أوركيد وردي', hex: '#D582F2' },
  { name: 'Soft Peach', nameAr: 'خوخي ناعم', hex: '#F5A582' },
  { name: 'Sand Gold', nameAr: 'ذهبي رملي', hex: '#DFC088' },
  { name: 'Lime Leaf', nameAr: 'ورق ليمون', hex: '#9CD36E' },
  { name: 'Steel Sky', nameAr: 'سماء معدنية', hex: '#6BA7CC' },
];

function normalizeHex(input: string): string | null {
  const cleaned = input.trim().replace(/^#/, '');
  if (/^[0-9a-fA-F]{3}$/.test(cleaned)) {
    const r = cleaned[0] + cleaned[0];
    const g = cleaned[1] + cleaned[1];
    const b = cleaned[2] + cleaned[2];
    return `#${r}${g}${b}`.toUpperCase();
  }
  if (/^[0-9a-fA-F]{6}$/.test(cleaned)) {
    return `#${cleaned}`.toUpperCase();
  }
  return null;
}

function rgbToHsv(r: number, g: number, b: number): [number, number, number] {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const d = max - min;
  let h = 0;
  if (d !== 0) {
    if (max === rn) h = ((gn - bn) / d + (gn < bn ? 6 : 0)) * 60;
    else if (max === gn) h = ((bn - rn) / d + 2) * 60;
    else h = ((rn - gn) / d + 4) * 60;
  }
  const s = max === 0 ? 0 : d / max;
  const v = max;
  return [h, s, v];
}

function hsvToHex(h: number, s: number, v: number): string {
  const hue = ((h % 360) + 360) % 360;
  const sat = Math.max(0, Math.min(1, s));
  const val = Math.max(0, Math.min(1, v));
  const c = val * sat;
  const x = c * (1 - Math.abs(((hue / 60) % 2) - 1));
  const m = val - c;
  let r = 0;
  let g = 0;
  let b = 0;
  if (hue < 60) {
    r = c;
    g = x;
  } else if (hue < 120) {
    r = x;
    g = c;
  } else if (hue < 180) {
    g = c;
    b = x;
  } else if (hue < 240) {
    g = x;
    b = c;
  } else if (hue < 300) {
    r = x;
    b = c;
  } else {
    r = c;
    b = x;
  }
  return rgbToHex((r + m) * 255, (g + m) * 255, (b + m) * 255).toUpperCase();
}

function inferThemeMode(hex: string): 'dark' | 'light' {
  const [r, g, b] = hexToRgb(hex);
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return lum > 0.55 ? 'light' : 'dark';
}

function readRecentColors(): string[] {
  try {
    const raw = window.localStorage.getItem(RECENT_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map((item) => (typeof item === 'string' ? normalizeHex(item) : null))
      .filter((item): item is string => Boolean(item))
      .slice(0, MAX_RECENT_COLORS);
  } catch {
    return [];
  }
}

function pushRecentColor(hex: string): string[] {
  const normalized = normalizeHex(hex);
  if (!normalized) return readRecentColors();
  const next = [normalized, ...readRecentColors().filter((c) => c !== normalized)].slice(
    0,
    MAX_RECENT_COLORS
  );
  try {
    window.localStorage.setItem(RECENT_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore storage quota errors
  }
  return next;
}

export function CustomColorPicker({
  value,
  onChange,
  onPreviewChange,
  label,
  triggerLabel,
  templates,
  variant = 'accent',
  isAr = false,
  isCustomActive = false,
  compact = false,
  contrastAgainst,
}: CustomColorPickerProps) {
  const safeHex = normalizeHex(value) ?? '#36CE8F';
  const [open, setOpen] = useState(false);
  const [hexDraft, setHexDraft] = useState(safeHex);
  const [copied, setCopied] = useState(false);
  const [recentColors, setRecentColors] = useState<string[]>(() =>
    typeof window !== 'undefined' ? readRecentColors() : []
  );
  const [hsv, setHsv] = useState<[number, number, number]>(() => {
    const [r, g, b] = hexToRgb(safeHex);
    return rgbToHsv(r, g, b);
  });
  const hsvRef = useRef<[number, number, number]>(hsv);
  hsvRef.current = hsv;
  const [coords, setCoords] = useState<{ top: number; left: number; width: number }>({
    top: 0,
    left: 0,
    width: 300,
  });

  const triggerRef = useRef<HTMLButtonElement>(null);
  const triggerSwatchRef = useRef<HTMLSpanElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const svPadRef = useRef<HTMLDivElement>(null);
  const svKnobRef = useRef<HTMLSpanElement>(null);
  const hueRef = useRef<HTMLDivElement>(null);
  const hueThumbRef = useRef<HTMLSpanElement>(null);
  const previewSwatchRef = useRef<HTMLSpanElement>(null);
  const hexInputRef = useRef<HTMLInputElement>(null);
  const contrastLabelRef = useRef<HTMLSpanElement>(null);
  const internalUpdateRef = useRef(false);
  const isDraggingRef = useRef<'sv' | 'hue' | null>(null);
  const activeRectRef = useRef<DOMRect | null>(null);
  const previewRafRef = useRef<number | null>(null);
  const pendingPreviewHexRef = useRef<string | null>(null);
  const lastDragHexRef = useRef<string>(safeHex);

  // Keep HSV and hex draft synchronized when external preset selection changes `value`.
  useEffect(() => {
    if (internalUpdateRef.current) {
      internalUpdateRef.current = false;
      return;
    }
    const [r, g, b] = hexToRgb(safeHex);
    const nextHsv = rgbToHsv(r, g, b);
    const resolvedHue = nextHsv[1] === 0 ? hsvRef.current[0] : nextHsv[0];
    const updated: [number, number, number] = [resolvedHue, nextHsv[1], nextHsv[2]];
    hsvRef.current = updated;
    setHsv(updated);
    setHexDraft(safeHex);
  }, [safeHex]);

  const allTemplates = useMemo(() => {
    const seen = new Set<string>();
    const extras = variant === 'background' ? EXTRA_BG_TEMPLATES : EXTRA_ACCENT_TEMPLATES;
    const merged: ColorTemplateOption[] = [];
    for (const item of [...templates, ...extras]) {
      const key = item.hex.toUpperCase();
      if (seen.has(key)) continue;
      seen.add(key);
      merged.push({ ...item, hex: key });
    }
    return merged;
  }, [templates, variant]);

  const darkBgTemplates = useMemo(
    () =>
      variant === 'background'
        ? allTemplates.filter((t) => (t.mode ?? inferThemeMode(t.hex)) === 'dark')
        : [],
    [allTemplates, variant]
  );

  const lightBgTemplates = useMemo(
    () =>
      variant === 'background'
        ? allTemplates.filter((t) => (t.mode ?? inferThemeMode(t.hex)) === 'light')
        : [],
    [allTemplates, variant]
  );

  const updatePosition = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger) return;
    const rect = trigger.getBoundingClientRect();
    const panelWidth = Math.min(308, window.innerWidth - 24);
    const estimatedHeight = panelRef.current?.offsetHeight || 420;
    const spaceBelow = window.innerHeight - rect.bottom - 12;
    const spaceAbove = rect.top - 12;
    const openUp = spaceBelow < estimatedHeight && spaceAbove > spaceBelow;
    const rawTop = openUp
      ? Math.max(12, rect.top - estimatedHeight - 8)
      : Math.min(window.innerHeight - estimatedHeight - 12, rect.bottom + 8);
    const preferredLeft = isAr ? rect.right - panelWidth : rect.left;
    const clampedLeft = Math.max(12, Math.min(window.innerWidth - panelWidth - 12, preferredLeft));
    setCoords({ top: Math.max(12, rawTop), left: clampedLeft, width: panelWidth });
  }, [isAr]);

  useEffect(() => {
    if (!open) return;
    setRecentColors(readRecentColors());
    updatePosition();
    const raf = requestAnimationFrame(updatePosition);
    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target as Node;
      if (triggerRef.current?.contains(target) || panelRef.current?.contains(target)) return;
      setOpen(false);
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    window.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, true);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
    };
  }, [open, updatePosition]);

  const emitColor = useCallback(
    (nextHex: string, meta?: { templateName?: string; mode?: 'dark' | 'light' }) => {
      internalUpdateRef.current = true;
      setHexDraft(nextHex);
      const nextMode = variant === 'background' ? meta?.mode ?? inferThemeMode(nextHex) : meta?.mode;
      onChange(nextHex, { templateName: meta?.templateName, mode: nextMode });
    },
    [onChange, variant]
  );

  const commitRecent = useCallback((hex: string) => {
    setRecentColors(pushRecentColor(hex));
  }, []);

  const formatContrastText = useCallback(
    (hex: string) => {
      const target = contrastAgainst
        ? normalizeHex(contrastAgainst) ?? '#FFFFFF'
        : inferThemeMode(hex) === 'dark'
          ? '#E6F2EE'
          : '#0F261F';
      const ratio = getContrastRatio(hex, target).toFixed(1);
      return isAr ? `التباين · ${ratio}:1` : `Contrast · ${ratio}:1`;
    },
    [contrastAgainst, isAr]
  );

  const schedulePreview = useCallback(
    (nextHex: string) => {
      if (!onPreviewChange) return;
      pendingPreviewHexRef.current = nextHex;
      if (previewRafRef.current !== null) return;
      previewRafRef.current = window.requestAnimationFrame(() => {
        previewRafRef.current = null;
        const hex = pendingPreviewHexRef.current;
        if (!hex) return;
        const nextMode = variant === 'background' ? inferThemeMode(hex) : undefined;
        onPreviewChange(hex, { mode: nextMode });
      });
    },
    [onPreviewChange, variant]
  );

  const paintDragVisuals = useCallback(
    (nextHsv: [number, number, number], nextHex: string) => {
      const nextHueHex = hsvToHex(nextHsv[0], 1, 1);
      if (svPadRef.current) {
        svPadRef.current.style.backgroundColor = nextHueHex;
      }
      if (svKnobRef.current) {
        svKnobRef.current.style.left = `${(nextHsv[1] * 100).toFixed(2)}%`;
        svKnobRef.current.style.top = `${((1 - nextHsv[2]) * 100).toFixed(2)}%`;
        svKnobRef.current.style.backgroundColor = nextHex;
      }
      if (hueThumbRef.current) {
        hueThumbRef.current.style.left = `${((nextHsv[0] / 360) * 100).toFixed(2)}%`;
        hueThumbRef.current.style.backgroundColor = nextHueHex;
      }
      if (previewSwatchRef.current) {
        previewSwatchRef.current.style.backgroundColor = nextHex;
      }
      if (triggerSwatchRef.current) {
        triggerSwatchRef.current.style.backgroundColor = nextHex;
      }
      if (hexInputRef.current && document.activeElement !== hexInputRef.current) {
        hexInputRef.current.value = nextHex;
      }
      if (contrastLabelRef.current) {
        contrastLabelRef.current.textContent = formatContrastText(nextHex);
      }
      if (hueRef.current) {
        hueRef.current.setAttribute('aria-valuenow', String(Math.round(nextHsv[0])));
      }
    },
    [formatContrastText]
  );

  const startDrag = useCallback((kind: 'sv' | 'hue', el: HTMLDivElement, pointerId: number) => {
    isDraggingRef.current = kind;
    activeRectRef.current = el.getBoundingClientRect();
    const root = document.documentElement;
    root.dataset.nzColorDragging = 'true';
    root.classList.remove('nz-theme-transitioning');
    try {
      el.setPointerCapture(pointerId);
    } catch {
      // ignore synthetic events
    }
  }, []);

  const updateDragFromPointer = useCallback(
    (clientX: number, clientY: number) => {
      const kind = isDraggingRef.current;
      const rect = activeRectRef.current;
      if (!kind || !rect || rect.width <= 0) return;

      let next: [number, number, number];
      if (kind === 'sv') {
        const s = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
        const v = Math.max(0, Math.min(1, 1 - (clientY - rect.top) / Math.max(1, rect.height)));
        next = [hsvRef.current[0], s, v];
      } else {
        const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
        next = [ratio * 360, hsvRef.current[1], hsvRef.current[2]];
      }

      hsvRef.current = next;
      const nextHex = hsvToHex(next[0], next[1], next[2]);
      lastDragHexRef.current = nextHex;
      paintDragVisuals(next, nextHex);
      schedulePreview(nextHex);
    },
    [paintDragVisuals, schedulePreview]
  );

  const finishDrag = useCallback(() => {
    if (!isDraggingRef.current) return;
    isDraggingRef.current = null;
    activeRectRef.current = null;
    if (previewRafRef.current !== null) {
      window.cancelAnimationFrame(previewRafRef.current);
      previewRafRef.current = null;
    }
    const root = document.documentElement;
    delete root.dataset.nzColorDragging;
    root.dataset.nzSkipThemeTransition = 'true';

    const finalHsv = hsvRef.current;
    const finalHex = hsvToHex(finalHsv[0], finalHsv[1], finalHsv[2]);
    lastDragHexRef.current = finalHex;
    pendingPreviewHexRef.current = null;
    setHsv(finalHsv);
    emitColor(finalHex);
    commitRecent(finalHex);
  }, [commitRecent, emitColor]);

  useEffect(
    () => () => {
      if (previewRafRef.current !== null) {
        window.cancelAnimationFrame(previewRafRef.current);
      }
      delete document.documentElement.dataset.nzColorDragging;
    },
    []
  );

  const handleCopyHex = useCallback(() => {
    navigator.clipboard?.writeText(safeHex).catch(() => {});
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1400);
  }, [safeHex]);

  const handleHexInputChange = (raw: string) => {
    const cleaned = raw.startsWith('#') ? raw : `#${raw}`;
    setHexDraft(cleaned.slice(0, 7));
    const parsed = normalizeHex(cleaned);
    if (parsed) {
      const [r, g, b] = hexToRgb(parsed);
      const nextHsv = rgbToHsv(r, g, b);
      const resolvedHue = nextHsv[1] === 0 ? hsvRef.current[0] : nextHsv[0];
      const next: [number, number, number] = [resolvedHue, nextHsv[1], nextHsv[2]];
      hsvRef.current = next;
      setHsv(next);
      emitColor(parsed);
    }
  };

  const handleSelectTemplate = (template: ColorTemplateOption) => {
    const [r, g, b] = hexToRgb(template.hex);
    const nextHsv = rgbToHsv(r, g, b);
    const resolvedHue = nextHsv[1] === 0 ? hsvRef.current[0] : nextHsv[0];
    const next: [number, number, number] = [resolvedHue, nextHsv[1], nextHsv[2]];
    hsvRef.current = next;
    setHsv(next);
    emitColor(template.hex, { templateName: template.name, mode: template.mode });
    commitRecent(template.hex);
  };

  const contrastValue = useMemo(() => {
    const target = contrastAgainst
      ? normalizeHex(contrastAgainst) ?? '#FFFFFF'
      : inferThemeMode(safeHex) === 'dark'
        ? '#E6F2EE'
        : '#0F261F';
    return getContrastRatio(safeHex, target);
  }, [contrastAgainst, safeHex]);

  const hueHex = hsvToHex(hsv[0], 1, 1);
  const knobLeftPct = `${(hsv[1] * 100).toFixed(2)}%`;
  const knobTopPct = `${((1 - hsv[2]) * 100).toFixed(2)}%`;
  const hueThumbPct = `${((hsv[0] / 360) * 100).toFixed(2)}%`;

  const renderTemplateSwatches = (list: ColorTemplateOption[]) => (
    <div className="grid grid-cols-6 gap-1.5">
      {list.map((tpl) => {
        const selected = tpl.hex.toUpperCase() === safeHex;
        return (
          <button
            key={tpl.hex}
            type="button"
            title={isAr ? `${tpl.nameAr} (${tpl.hex})` : `${tpl.name} (${tpl.hex})`}
            aria-label={isAr ? tpl.nameAr : tpl.name}
            aria-pressed={selected}
            onClick={() => handleSelectTemplate(tpl)}
            className={`nz-swatch-btn h-7 w-full rounded-[var(--nz-radius-sm)] flex items-center justify-center transition-transform ${
              selected
                ? 'ring-2 ring-nz-primary ring-offset-1 ring-offset-nz-surface-low'
                : 'border border-nz-outline-variant/80 hover:scale-105'
            }`}
            style={{ backgroundColor: tpl.hex, color: pickReadableInkOnColor(tpl.hex) }}
          >
            {selected && <Icon name="check" size={12} strokeWidth={2.8} />}
          </button>
        );
      })}
    </div>
  );

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={label}
        onClick={() => setOpen((prev) => !prev)}
        className={`nz-btn-secondary inline-flex items-center gap-1.5 rounded-[var(--nz-radius)] bg-nz-surface border font-mono text-nz-on-surface-variant transition-colors ${
          compact ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-1 text-mono-sm'
        } ${
          open || isCustomActive
            ? 'border-nz-primary text-nz-on-surface'
            : 'border-nz-outline-variant hover:border-nz-outline'
        }`}
      >
        <span
          ref={triggerSwatchRef}
          aria-hidden="true"
          className={`${compact ? 'w-2.5 h-2.5' : 'w-3 h-3'} rounded-full border border-nz-outline-variant shrink-0`}
          style={{ backgroundColor: safeHex }}
        />
        <span>{triggerLabel}</span>
      </button>

      {open &&
        createPortal(
          <div
            ref={panelRef}
            role="dialog"
            aria-label={label}
            dir={isAr ? 'rtl' : 'ltr'}
            style={{ top: coords.top, left: coords.left, width: coords.width }}
            className="fixed z-[120] flex flex-col gap-3 rounded-[var(--nz-radius-md)] border border-nz-outline-variant bg-nz-surface-low p-3.5 text-nz-on-surface shadow-[0_18px_42px_-12px_rgba(0,0,0,0.48)]"
          >
            {/* Header */}
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span className="font-label text-[12px] font-semibold text-nz-on-surface truncate">
                  {label}
                </span>
              </div>
              <button
                type="button"
                aria-label={isAr ? 'إغلاق منتقي الألوان' : 'Close color picker'}
                onClick={() => {
                  commitRecent(safeHex);
                  setOpen(false);
                }}
                className="nz-icon-btn inline-flex h-6 w-6 items-center justify-center rounded-[var(--nz-radius-sm)] text-nz-on-surface-variant"
              >
                <Icon name="close" size={13} />
              </button>
            </div>

            {/* 2D Saturation / Value pad */}
            <div
              ref={svPadRef}
              role="application"
              aria-label={isAr ? 'درجة التشبع والإضاءة' : 'Saturation and brightness'}
              dir="ltr"
              onPointerDown={(e) => {
                startDrag('sv', e.currentTarget, e.pointerId);
                updateDragFromPointer(e.clientX, e.clientY);
              }}
              onPointerMove={(e) => {
                if (isDraggingRef.current !== 'sv') return;
                updateDragFromPointer(e.clientX, e.clientY);
              }}
              onPointerUp={finishDrag}
              onPointerCancel={finishDrag}
              className="relative h-[138px] w-full cursor-crosshair overflow-hidden rounded-[var(--nz-radius)] border border-nz-outline-variant/80 select-none touch-none"
              style={{
                backgroundColor: hueHex,
                backgroundImage:
                  'linear-gradient(to top, #000000, transparent), linear-gradient(to right, #FFFFFF, transparent)',
              }}
            >
              <span
                ref={svKnobRef}
                aria-hidden="true"
                className="pointer-events-none absolute h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow-[0_1px_4px_rgba(0,0,0,0.6)]"
                style={{ left: knobLeftPct, top: knobTopPct, backgroundColor: safeHex }}
              />
            </div>

            {/* Hue Slider */}
            <div
              ref={hueRef}
              role="slider"
              aria-label={isAr ? 'تدرج اللون' : 'Hue'}
              aria-valuemin={0}
              aria-valuemax={360}
              aria-valuenow={Math.round(hsv[0])}
              tabIndex={0}
              dir="ltr"
              onKeyDown={(e) => {
                if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
                e.preventDefault();
                const delta = e.key === 'ArrowRight' ? 6 : -6;
                const prev = hsvRef.current;
                const nextHue = (prev[0] + delta + 360) % 360;
                const next: [number, number, number] = [nextHue, prev[1], prev[2]];
                hsvRef.current = next;
                setHsv(next);
                emitColor(hsvToHex(nextHue, prev[1], prev[2]));
              }}
              onPointerDown={(e) => {
                startDrag('hue', e.currentTarget, e.pointerId);
                updateDragFromPointer(e.clientX, e.clientY);
              }}
              onPointerMove={(e) => {
                if (isDraggingRef.current !== 'hue') return;
                updateDragFromPointer(e.clientX, e.clientY);
              }}
              onPointerUp={finishDrag}
              onPointerCancel={finishDrag}
              className="relative h-3.5 w-full cursor-pointer rounded-full border border-nz-outline-variant/70 select-none touch-none"
              style={{
                background:
                  'linear-gradient(to right, #FF0000, #FFFF00, #00FF00, #00FFFF, #0000FF, #FF00FF, #FF0000)',
              }}
            >
              <span
                ref={hueThumbRef}
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow-[0_1px_4px_rgba(0,0,0,0.55)]"
                style={{ left: hueThumbPct, backgroundColor: hueHex }}
              />
            </div>

            {/* Preview Swatch + Hex Input + Copy */}
            <div className="flex items-center gap-2">
              <span
                ref={previewSwatchRef}
                aria-hidden="true"
                className="h-8 w-8 shrink-0 rounded-[var(--nz-radius-sm)] border border-nz-outline-variant"
                style={{ backgroundColor: safeHex }}
              />
              <input
                ref={hexInputRef}
                type="text"
                value={hexDraft}
                maxLength={7}
                spellCheck={false}
                dir="ltr"
                aria-label={isAr ? 'رمز اللون الست عشري' : 'Hex color code'}
                onChange={(e) => handleHexInputChange(e.target.value)}
                onBlur={() => {
                  const normalized = normalizeHex(hexDraft);
                  if (normalized) {
                    setHexDraft(normalized);
                    commitRecent(normalized);
                  } else {
                    setHexDraft(safeHex);
                  }
                }}
                className="h-8 flex-1 min-w-0 rounded-[var(--nz-radius-sm)] border border-nz-outline-variant bg-nz-surface px-2.5 font-mono text-[12px] uppercase text-nz-on-surface focus:outline-none focus-visible:ring-2 focus-visible:ring-nz-primary"
              />
              <button
                type="button"
                onClick={handleCopyHex}
                title={isAr ? 'نسخ الرمز' : 'Copy hex'}
                aria-label={isAr ? 'نسخ رمز اللون' : 'Copy hex color'}
                className="nz-btn-secondary inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[var(--nz-radius-sm)] border border-nz-outline-variant bg-nz-surface text-nz-on-surface-variant hover:text-nz-on-surface"
              >
                <Icon name={copied ? 'check' : 'content_copy'} size={13} />
              </button>
            </div>

            {/* Templates */}
            <div className="flex flex-col gap-2 border-t border-nz-outline-variant/60 pt-2.5">
              {variant === 'background' ? (
                <>
                  <div className="flex flex-col gap-1.5">
                    <span className="font-label text-[11px] text-nz-on-surface-variant">
                      {isAr ? 'قوالب داكنة' : 'Dark templates'}
                    </span>
                    {renderTemplateSwatches(darkBgTemplates)}
                  </div>
                  <div className="flex flex-col gap-1.5 pt-1">
                    <span className="font-label text-[11px] text-nz-on-surface-variant">
                      {isAr ? 'قوالب فاتحة' : 'Light templates'}
                    </span>
                    {renderTemplateSwatches(lightBgTemplates)}
                  </div>
                </>
              ) : (
                <div className="flex flex-col gap-1.5">
                  <span className="font-label text-[11px] text-nz-on-surface-variant">
                    {isAr ? 'قوالب ألوان مقترحة' : 'Color templates'}
                  </span>
                  {renderTemplateSwatches(allTemplates)}
                </div>
              )}

              {recentColors.length > 0 && (
                <div className="flex items-center justify-between gap-2 pt-1">
                  <span className="font-label text-[11px] text-nz-on-surface-variant shrink-0">
                    {isAr ? 'الأخيرة' : 'Recent'}
                  </span>
                  <div className="flex items-center gap-1.5">
                    {recentColors.map((hex) => (
                      <button
                        key={hex}
                        type="button"
                        title={hex}
                        aria-label={hex}
                        onClick={() => handleSelectTemplate({ name: hex, nameAr: hex, hex })}
                        className="h-5 w-5 rounded-full border border-nz-outline-variant transition-transform hover:scale-110"
                        style={{ backgroundColor: hex }}
                      />
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Footer: subtle contrast readout + Done */}
            <div className="flex items-center justify-between gap-2 border-t border-nz-outline-variant/60 pt-2">
              <span
                ref={contrastLabelRef}
                className="font-mono text-[11px] text-nz-on-surface-variant tabular-nums"
              >
                {isAr
                  ? `التباين · ${contrastValue.toFixed(1)}:1`
                  : `Contrast · ${contrastValue.toFixed(1)}:1`}
              </span>
              <button
                type="button"
                onClick={() => {
                  commitRecent(safeHex);
                  setOpen(false);
                }}
                className="nz-btn-glow rounded-[var(--nz-radius-sm)] bg-nz-primary px-3 py-1 font-label text-[11.5px] font-semibold text-nz-on-primary"
              >
                {isAr ? 'تم' : 'Done'}
              </button>
            </div>
          </div>,
          document.body
        )}
    </>
  );
}
