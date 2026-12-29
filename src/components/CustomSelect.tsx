import { type CSSProperties, useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Icon } from './Icon';

export interface CustomSelectOption<T extends string = string> {
  value: T;
  label: string;
  description?: string;
  icon?: string;
  dotColor?: string;
  badge?: string;
  disabled?: boolean;
}

export interface CustomSelectProps<T extends string = string> {
  value: T;
  onChange: (value: T) => void;
  options: CustomSelectOption<T>[];
  placeholder?: string;
  ariaLabel?: string;
  className?: string;
  menuClassName?: string;
  size?: 'sm' | 'md';
  accent?: 'primary' | 'gold';
  disabled?: boolean;
  mono?: boolean;
  align?: 'auto' | 'start' | 'end';
  searchable?: boolean;
  searchPlaceholder?: string;
  dir?: 'ltr' | 'rtl';
  menuStyle?: CSSProperties;
}

interface MenuCoords {
  top?: number;
  bottom?: number;
  left: number;
  minWidth: number;
  maxWidth: number;
  maxHeight: number;
  placement: 'bottom' | 'top';
}

export function CustomSelect<T extends string = string>({
  value,
  onChange,
  options,
  placeholder = 'Select…',
  ariaLabel,
  className = '',
  menuClassName = '',
  size = 'md',
  accent = 'primary',
  disabled = false,
  mono = false,
  align = 'auto',
  searchable,
  searchPlaceholder,
  dir,
  menuStyle,
}: CustomSelectProps<T>) {
  const listboxId = useId();
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const optionRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const typeBufferRef = useRef('');
  const typeTimeoutRef = useRef<number | null>(null);

  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [activeIndex, setActiveIndex] = useState(-1);
  const [coords, setCoords] = useState<MenuCoords | null>(null);

  const showSearch = searchable ?? options.length >= 10;

  const selectedOption = useMemo(
    () => options.find((opt) => opt.value === value) ?? null,
    [options, value]
  );

  const filteredOptions = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!showSearch || !q) return options;
    return options.filter(
      (opt) =>
        opt.label.toLowerCase().includes(q) ||
        (opt.description ?? '').toLowerCase().includes(q) ||
        (opt.badge ?? '').toLowerCase().includes(q)
    );
  }, [options, search, showSearch]);

  const computeCoords = useCallback((): MenuCoords | null => {
    const el = triggerRef.current;
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const margin = 8;
    const gap = 6;
    const isRtl = dir ? dir === 'rtl' : document.documentElement.dir === 'rtl';

    const spaceBelow = vh - rect.bottom - margin - gap;
    const spaceAbove = rect.top - margin - gap;
    const estimatedHeight = Math.min(288, Math.max(48, filteredOptions.length * 40 + (showSearch ? 46 : 12)));

    const openUp = spaceBelow < Math.min(estimatedHeight, 190) && spaceAbove > spaceBelow;
    const maxHeight = Math.max(120, Math.min(288, openUp ? spaceAbove : spaceBelow));

    const minWidth = Math.min(Math.max(rect.width, 148), vw - margin * 2);
    const maxWidth = Math.min(Math.max(rect.width + 96, 260), vw - margin * 2);

    const alignRight =
      align === 'end' ? !isRtl : align === 'start' ? isRtl : isRtl;

    let left = alignRight ? rect.right - minWidth : rect.left;
    if (left + minWidth > vw - margin) {
      left = Math.max(margin, vw - margin - minWidth);
    }
    if (left < margin) {
      left = margin;
    }

    if (openUp) {
      return {
        bottom: vh - rect.top + gap,
        left,
        minWidth,
        maxWidth,
        maxHeight,
        placement: 'top',
      };
    }

    return {
      top: rect.bottom + gap,
      left,
      minWidth,
      maxWidth,
      maxHeight,
      placement: 'bottom',
    };
  }, [align, dir, filteredOptions.length, showSearch]);

  const closeMenu = useCallback((returnFocus = false) => {
    setOpen(false);
    setSearch('');
    setActiveIndex(-1);
    if (returnFocus) {
      window.requestAnimationFrame(() => triggerRef.current?.focus());
    }
  }, []);

  const openMenu = useCallback(() => {
    if (disabled) return;
    const idx = options.findIndex((o) => o.value === value && !o.disabled);
    const firstEnabled = options.findIndex((o) => !o.disabled);
    setActiveIndex(idx >= 0 ? idx : firstEnabled);
    setSearch('');
    setOpen(true);
  }, [disabled, options, value]);

  // Measure position before paint and keep anchored on scroll/resize
  useLayoutEffect(() => {
    if (!open) {
      setCoords(null);
      return;
    }
    setCoords(computeCoords());

    const handleReposition = () => {
      const el = triggerRef.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      if (r.bottom < 0 || r.top > window.innerHeight) {
        closeMenu(false);
        return;
      }
      setCoords(computeCoords());
    };

    window.addEventListener('scroll', handleReposition, true);
    window.addEventListener('resize', handleReposition);
    return () => {
      window.removeEventListener('scroll', handleReposition, true);
      window.removeEventListener('resize', handleReposition);
    };
  }, [open, computeCoords, closeMenu]);

  // Focus search input when searchable menu opens
  useEffect(() => {
    if (open && showSearch) {
      window.requestAnimationFrame(() => searchInputRef.current?.focus());
    }
  }, [open, showSearch]);

  // Keep active option visible in scrollable listbox
  useEffect(() => {
    if (!open || activeIndex < 0) return;
    optionRefs.current[activeIndex]?.scrollIntoView({ block: 'nearest' });
  }, [open, activeIndex]);

  // Close only the open dropdown on Escape before global window listeners close parent modals
  useEffect(() => {
    if (!open) return;
    const handleGlobalEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();
        closeMenu(true);
      }
    };
    window.addEventListener('keydown', handleGlobalEscape, true);
    return () => window.removeEventListener('keydown', handleGlobalEscape, true);
  }, [open, closeMenu]);

  // Outside click / pointer down closes menu
  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (e: MouseEvent | TouchEvent) => {
      const target = e.target as Node | null;
      if (!target) return;
      if (triggerRef.current?.contains(target) || menuRef.current?.contains(target)) return;
      closeMenu(false);
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('touchstart', handlePointerDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('touchstart', handlePointerDown);
    };
  }, [open, closeMenu]);

  // Cleanup type-ahead timeout
  useEffect(() => {
    return () => {
      if (typeTimeoutRef.current) window.clearTimeout(typeTimeoutRef.current);
    };
  }, []);

  const moveActive = (delta: 1 | -1) => {
    if (filteredOptions.length === 0) return;
    let next = activeIndex;
    for (let i = 0; i < filteredOptions.length; i++) {
      next = (next + delta + filteredOptions.length) % filteredOptions.length;
      if (!filteredOptions[next]?.disabled) {
        setActiveIndex(next);
        return;
      }
    }
  };

  const jumpEdge = (toEnd: boolean) => {
    const indices = toEnd
      ? [...filteredOptions.keys()].reverse()
      : [...filteredOptions.keys()];
    const found = indices.find((idx) => !filteredOptions[idx]?.disabled);
    if (found !== undefined) setActiveIndex(found);
  };

  const commitOption = (opt: CustomSelectOption<T> | undefined) => {
    if (!opt || opt.disabled) return;
    onChange(opt.value);
    closeMenu(true);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (disabled) return;

    if (e.key === 'Escape') {
      if (open) {
        e.preventDefault();
        e.stopPropagation();
        closeMenu(true);
      }
      return;
    }

    if (e.key === 'Tab') {
      if (open) closeMenu(false);
      return;
    }

    if (!open) {
      if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        openMenu();
      }
      return;
    }

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      moveActive(1);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      moveActive(-1);
    } else if (e.key === 'Home') {
      e.preventDefault();
      jumpEdge(false);
    } else if (e.key === 'End') {
      e.preventDefault();
      jumpEdge(true);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      commitOption(filteredOptions[activeIndex]);
    } else if (e.key === ' ' && !showSearch) {
      e.preventDefault();
      commitOption(filteredOptions[activeIndex]);
    } else if (!showSearch && e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
      const nextBuf = (typeBufferRef.current + e.key).toLowerCase();
      typeBufferRef.current = nextBuf;
      if (typeTimeoutRef.current) window.clearTimeout(typeTimeoutRef.current);
      typeTimeoutRef.current = window.setTimeout(() => {
        typeBufferRef.current = '';
      }, 600);
      const match = filteredOptions.findIndex(
        (opt) => !opt.disabled && opt.label.toLowerCase().startsWith(nextBuf)
      );
      if (match >= 0) setActiveIndex(match);
    }
  };

  const accentBorder =
    accent === 'gold'
      ? 'border-gold ring-2 ring-gold/20'
      : 'border-nz-primary ring-2 ring-nz-primary/20';

  const accentHoverBorder =
    accent === 'gold' ? 'hover:border-gold/60' : 'hover:border-nz-primary/60';

  const sizeCls =
    size === 'sm'
      ? 'px-2.5 py-1.5 text-[12px] min-h-[30px] gap-1.5'
      : 'px-3 py-2 text-[13px] min-h-[38px] gap-2';

  const isArabicDoc =
    dir ? dir === 'rtl' : typeof document !== 'undefined' && document.documentElement.dir === 'rtl';

  const menuNode =
    open && coords
      ? createPortal(
          <div
            ref={menuRef}
            dir={dir}
            onKeyDown={handleKeyDown}
            style={{
              ...menuStyle,
              position: 'fixed',
              top: coords.top,
              bottom: coords.bottom,
              left: coords.left,
              minWidth: coords.minWidth,
              maxWidth: coords.maxWidth,
              zIndex: 120,
            }}
            className={`rounded-[var(--nz-radius-md)] border border-nz-outline-variant bg-nz-surface-low/96 backdrop-blur-xl shadow-[0_18px_46px_rgba(0,0,0,0.28)] dark:shadow-[0_20px_50px_rgba(0,0,0,0.58),0_0_0_1px_rgba(var(--nz-accent-rgb),0.10)] overflow-hidden ${
              coords.placement === 'top' ? 'nz-dropdown-in-up' : 'nz-dropdown-in'
            } ${menuClassName}`}
          >
            {/* Subtle signature hairline shimmer */}
            <div
              className={`h-[1.5px] w-full ${
                accent === 'gold'
                  ? 'bg-gradient-to-r from-transparent via-gold/65 to-transparent'
                  : 'bg-gradient-to-r from-transparent via-nz-primary/65 to-transparent'
              }`}
            />

            {showSearch && (
              <div className="p-2 border-b border-nz-outline-variant/60 bg-nz-surface/60">
                <div className="relative flex items-center">
                  <Icon
                    name="search"
                    size={13}
                    className="absolute start-2.5 text-nz-on-surface-variant pointer-events-none"
                  />
                  <input
                    ref={searchInputRef}
                    type="text"
                    value={search}
                    onChange={(e) => {
                      setSearch(e.target.value);
                      setActiveIndex(0);
                    }}
                    placeholder={searchPlaceholder ?? (isArabicDoc ? 'ابحث…' : 'Search…')}
                    className="nz-input-field w-full ps-7 pe-2.5 py-1.5 rounded-[var(--nz-radius-sm)] bg-nz-surface-lowest border border-nz-outline-variant/75 font-body text-[12px] text-nz-on-surface placeholder:text-nz-on-surface-variant"
                  />
                </div>
              </div>
            )}

            <div
              id={listboxId}
              role="listbox"
              aria-label={ariaLabel}
              style={{ maxHeight: coords.maxHeight }}
              className="overflow-y-auto py-1.5 px-1.5 flex flex-col gap-0.5"
            >
              {filteredOptions.length === 0 ? (
                <div className="px-3 py-4 text-center font-body text-[12px] text-nz-on-surface-variant">
                  {isArabicDoc ? 'لا توجد نتائج مطابقة' : 'No matching options'}
                </div>
              ) : (
                filteredOptions.map((opt, idx) => {
                  const isSelected = opt.value === value;
                  const isActive = idx === activeIndex;
                  const selectedCls =
                    accent === 'gold'
                      ? 'bg-gold/14 text-gold font-medium'
                      : 'bg-nz-primary/14 text-nz-primary font-medium';

                  return (
                    <button
                      key={opt.value}
                      ref={(el) => {
                        optionRefs.current[idx] = el;
                      }}
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      disabled={opt.disabled}
                      onMouseEnter={() => {
                        if (!opt.disabled) setActiveIndex(idx);
                      }}
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        commitOption(opt);
                      }}
                      className={`nz-option-row w-full px-2.5 py-2 rounded-[var(--nz-radius-sm)] flex items-center justify-between gap-2.5 text-start cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                        isSelected
                          ? isActive
                            ? accent === 'gold'
                              ? 'bg-gold/20 text-gold font-medium'
                              : 'bg-nz-primary/20 text-nz-primary font-medium'
                            : selectedCls
                          : isActive
                            ? 'bg-nz-surface-high text-nz-on-surface'
                            : 'text-nz-on-surface'
                      }`}
                    >
                      <span className="flex items-center gap-2 min-w-0 flex-1">
                        {opt.dotColor && (
                          <span
                            className="w-2 h-2 rounded-full shrink-0"
                            style={{ backgroundColor: opt.dotColor }}
                            aria-hidden="true"
                          />
                        )}
                        {opt.icon && (
                          <Icon
                            name={opt.icon}
                            size={14}
                            className={`shrink-0 ${
                              isSelected
                                ? accent === 'gold'
                                  ? 'text-gold'
                                  : 'text-nz-primary'
                                : 'text-nz-on-surface-variant'
                            }`}
                          />
                        )}
                        <span className="flex flex-col min-w-0">
                          <span
                            className={`truncate leading-snug ${
                              mono ? 'font-mono text-[12px] tabular-nums' : 'font-body text-[12.5px]'
                            }`}
                          >
                            {opt.label}
                          </span>
                          {opt.description && (
                            <span className="font-body text-[11px] text-nz-on-surface-variant leading-tight truncate mt-0.5">
                              {opt.description}
                            </span>
                          )}
                        </span>
                      </span>

                      <span className="flex items-center gap-1.5 shrink-0">
                        {opt.badge && (
                          <span className="font-mono text-[10.5px] px-1.5 py-0.5 rounded-[var(--nz-radius-sm)] bg-nz-surface-highest text-nz-on-surface-variant tabular-nums">
                            {opt.badge}
                          </span>
                        )}
                        {isSelected && (
                          <Icon
                            name="check"
                            size={14}
                            strokeWidth={2.5}
                            className={accent === 'gold' ? 'text-gold' : 'text-nz-primary'}
                          />
                        )}
                      </span>
                    </button>
                  );
                })
              )}
            </div>
          </div>,
          document.body
        )
      : null;

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listboxId : undefined}
        aria-label={ariaLabel}
        disabled={disabled}
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          if (open) closeMenu(false);
          else openMenu();
        }}
        onKeyDown={handleKeyDown}
        className={`group ${
          accent === 'gold' ? 'nz-trigger-field-gold' : 'nz-trigger-field'
        } inline-flex items-center justify-between rounded-[var(--nz-radius)] bg-nz-surface border text-nz-on-surface cursor-pointer select-none focus:outline-none disabled:opacity-50 disabled:cursor-not-allowed ${sizeCls} ${
          open
            ? accentBorder
            : `border-nz-outline-variant ${accentHoverBorder} focus-visible:border-nz-primary focus-visible:ring-2 focus-visible:ring-nz-primary/20`
        } ${className}`}
      >
        <span className="flex items-center gap-2 min-w-0 truncate">
          {selectedOption?.dotColor && (
            <span
              className="w-2 h-2 rounded-full shrink-0"
              style={{ backgroundColor: selectedOption.dotColor }}
              aria-hidden="true"
            />
          )}
          {selectedOption?.icon && (
            <Icon
              name={selectedOption.icon}
              size={size === 'sm' ? 13 : 14}
              className={`shrink-0 transition-colors ${
                open
                  ? accent === 'gold'
                    ? 'text-gold'
                    : 'text-nz-primary'
                  : accent === 'gold'
                    ? 'text-nz-on-surface-variant group-hover:text-gold'
                    : 'text-nz-on-surface-variant group-hover:text-nz-primary'
              }`}
            />
          )}
          <span
            className={`truncate ${
              mono ? 'font-mono tabular-nums' : 'font-body'
            } ${selectedOption ? 'text-nz-on-surface' : 'text-nz-on-surface-variant'}`}
          >
            {selectedOption ? selectedOption.label : placeholder}
          </span>
        </span>
        <Icon
          name="chevron_down"
          size={size === 'sm' ? 13 : 15}
          strokeWidth={2}
          className={`shrink-0 transition-transform duration-150 ${
            open
              ? `rotate-180 ${accent === 'gold' ? 'text-gold' : 'text-nz-primary'}`
              : 'text-nz-on-surface-variant group-hover:translate-y-[1px] group-hover:text-nz-on-surface'
          }`}
        />
      </button>
      {menuNode}
    </>
  );
}
