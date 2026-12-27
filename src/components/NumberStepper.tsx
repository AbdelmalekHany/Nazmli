import { useEffect, useState } from 'react';
import { Icon } from './Icon';

export interface NumberStepperProps {
  value: number;
  onChange: (next: number) => void;
  min?: number;
  max?: number;
  step?: number;
  allowDecimal?: boolean;
  allowNegative?: boolean;
  suffix?: string;
  ariaLabel?: string;
  className?: string;
  size?: 'sm' | 'md';
}

export function NumberStepper({
  value,
  onChange,
  min,
  max,
  step = 1,
  allowDecimal = false,
  allowNegative = false,
  suffix,
  ariaLabel,
  className = '',
  size = 'md',
}: NumberStepperProps) {
  const [focused, setFocused] = useState(false);
  const [draft, setDraft] = useState(String(value));

  useEffect(() => {
    if (!focused) {
      setDraft(String(value));
    }
  }, [value, focused]);

  const clamp = (n: number): number => {
    let out = n;
    if (min !== undefined) out = Math.max(min, out);
    if (max !== undefined) out = Math.min(max, out);
    return out;
  };

  const formatNum = (n: number): string => {
    const decimals = step < 1 ? (String(step).split('.')[1]?.length ?? 2) : 0;
    const rounded = decimals > 0 ? Number(n.toFixed(decimals)) : Math.round(n);
    return String(rounded);
  };

  const parseDraft = (raw: string): number | null => {
    const cleaned = raw.trim();
    if (!cleaned || cleaned === '-' || cleaned === '.' || cleaned === '-.') return null;
    const num = Number(cleaned);
    return Number.isFinite(num) ? num : null;
  };

  const sanitize = (raw: string): string => {
    let out = raw.replace(/[^0-9.\-]/g, '');
    if (!allowNegative) out = out.replace(/-/g, '');
    else {
      const neg = out.startsWith('-');
      out = out.replace(/-/g, '');
      if (neg) out = '-' + out;
    }
    if (!allowDecimal) {
      out = out.replace(/\./g, '');
    } else {
      const firstDot = out.indexOf('.');
      if (firstDot !== -1) {
        out = out.slice(0, firstDot + 1) + out.slice(firstDot + 1).replace(/\./g, '');
      }
    }
    return out;
  };

  const commit = (raw: string) => {
    const parsed = parseDraft(raw);
    if (parsed === null) {
      setDraft(String(value));
      return;
    }
    const clamped = clamp(parsed);
    const next = allowDecimal ? Number(clamped.toFixed(4)) : Math.round(clamped);
    setDraft(String(next));
    if (next !== value) onChange(next);
  };

  const nudge = (delta: number) => {
    const base = parseDraft(draft) ?? value;
    const decimals = step < 1 ? (String(step).split('.')[1]?.length ?? 2) : 0;
    const raw = base + delta;
    const rounded = decimals > 0 ? Number(raw.toFixed(decimals)) : Math.round(raw);
    const next = clamp(rounded);
    setDraft(formatNum(next));
    onChange(next);
  };

  const canDec = min === undefined || value > min;
  const canInc = max === undefined || value < max;
  const hCls = size === 'sm' ? 'h-[36px]' : 'h-[40px]';
  const btnCls = size === 'sm' ? 'w-7 h-7' : 'w-8 h-8';
  const numCls = size === 'sm' ? 'text-[13px]' : 'text-[14px]';

  return (
    <div
      className={`group/stepper inline-flex items-center gap-1 p-[3px] rounded-[var(--nz-radius)] border border-nz-outline-variant/85 bg-nz-surface-lowest hover:border-nz-outline focus-within:border-nz-primary focus-within:shadow-[0_0_0_3px_rgba(var(--nz-accent-rgb),0.14),0_0_16px_-6px_rgba(var(--nz-accent-rgb),0.28)] transition-[border-color,box-shadow,background-color] duration-150 ${hCls} ${className}`}
    >
      <button
        type="button"
        disabled={!canDec}
        aria-label={`Decrease ${ariaLabel ?? 'value'}`}
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => nudge(-step)}
        className={`${btnCls} shrink-0 flex items-center justify-center rounded-[calc(var(--nz-radius)-3px)] bg-nz-surface border border-nz-outline-variant/50 text-nz-on-surface-variant hover:bg-nz-primary/14 hover:border-nz-primary/40 hover:text-nz-primary active:scale-[0.91] disabled:opacity-30 disabled:bg-transparent disabled:border-transparent disabled:hover:text-nz-on-surface-variant transition-[transform,background-color,border-color,color] duration-150`}
      >
        <Icon name="remove" size={13} strokeWidth={2.3} />
      </button>

      <div className="flex-1 min-w-0 flex items-center justify-center gap-1 px-1">
        <input
          type="text"
          inputMode={allowDecimal ? 'decimal' : 'numeric'}
          aria-label={ariaLabel}
          value={draft}
          onFocus={(e) => {
            setFocused(true);
            e.currentTarget.select();
          }}
          onChange={(e) => {
            const next = sanitize(e.target.value);
            setDraft(next);
            const parsed = parseDraft(next);
            if (parsed === null) return;
            const inMin = min === undefined || parsed >= min;
            const inMax = max === undefined || parsed <= max;
            if (inMin && inMax) {
              onChange(allowDecimal ? parsed : Math.round(parsed));
            }
          }}
          onBlur={() => {
            setFocused(false);
            commit(draft);
          }}
          onKeyDown={(e) => {
            const mult = e.shiftKey ? 2 : 1;
            if (e.key === 'Enter') {
              commit(draft);
              e.currentTarget.blur();
            } else if (e.key === 'Escape') {
              setDraft(String(value));
              e.currentTarget.blur();
            } else if (e.key === 'ArrowUp') {
              e.preventDefault();
              nudge(step * mult);
            } else if (e.key === 'ArrowDown') {
              e.preventDefault();
              nudge(-step * mult);
            }
          }}
          className={`w-full min-w-[2ch] bg-transparent text-center font-mono ${numCls} font-semibold tabular-nums tracking-[0.01em] text-nz-on-surface selection:bg-nz-primary/25 focus:outline-none`}
        />
        {suffix && (
          <span className="font-label text-[10px] font-medium uppercase tracking-wider text-nz-on-surface-variant/80 select-none shrink-0 pe-0.5">
            {suffix}
          </span>
        )}
      </div>

      <button
        type="button"
        disabled={!canInc}
        aria-label={`Increase ${ariaLabel ?? 'value'}`}
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => nudge(step)}
        className={`${btnCls} shrink-0 flex items-center justify-center rounded-[calc(var(--nz-radius)-3px)] bg-nz-surface border border-nz-outline-variant/50 text-nz-on-surface-variant hover:bg-nz-primary/14 hover:border-nz-primary/40 hover:text-nz-primary active:scale-[0.91] disabled:opacity-30 disabled:bg-transparent disabled:border-transparent disabled:hover:text-nz-on-surface-variant transition-[transform,background-color,border-color,color] duration-150`}
      >
        <Icon name="add" size={13} strokeWidth={2.3} />
      </button>
    </div>
  );
}
