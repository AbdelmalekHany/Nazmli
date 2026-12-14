import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type RefObject,
} from 'react';

/**
 * Shared motion hooks. Every JS-driven effect honors BOTH the OS preference
 * and the in-app "Reduced motion" setting (data-reduced-motion on <html>).
 */

function readReducedMotion(): boolean {
  if (typeof document === 'undefined') return false;
  if (document.documentElement.getAttribute('data-reduced-motion') === 'true') {
    return true;
  }
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

export function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(readReducedMotion);

  useEffect(() => {
    const sync = () => setReduced(readReducedMotion());
    const observer = new MutationObserver(sync);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-reduced-motion'],
    });
    const query =
      typeof window.matchMedia === 'function'
        ? window.matchMedia('(prefers-reduced-motion: reduce)')
        : null;
    query?.addEventListener?.('change', sync);
    sync();
    return () => {
      observer.disconnect();
      query?.removeEventListener?.('change', sync);
    };
  }, []);

  return reduced;
}

/** Re-renders once per minute (checked every second so the tick is accurate). */
export function useMinuteNow(): Date {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const id = window.setInterval(() => {
      setNow((prev) => {
        const next = new Date();
        return next.getMinutes() === prev.getMinutes() &&
          next.getHours() === prev.getHours() &&
          next.getDate() === prev.getDate()
          ? prev
          : next;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  return now;
}

/**
 * Cursor spotlight. Attach the returned ref to any container; every
 * descendant carrying [data-glow] gets --mx / --my set while hovered.
 * One listener, rAF-throttled, mouse only.
 */
export function usePointerGlow<T extends HTMLElement>(): RefObject<T | null> {
  const ref = useRef<T | null>(null);
  const reduced = useReducedMotion();

  useEffect(() => {
    const root = ref.current;
    if (!root || reduced) return;

    let frame = 0;
    let pending: { el: HTMLElement; x: number; y: number } | null = null;

    const flush = () => {
      frame = 0;
      if (!pending) return;
      const { el, x, y } = pending;
      pending = null;
      el.style.setProperty('--mx', `${x}px`);
      el.style.setProperty('--my', `${y}px`);
    };

    const onMove = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse') return;
      const el = (event.target as HTMLElement | null)?.closest<HTMLElement>(
        '[data-glow]',
      );
      if (!el || !root.contains(el)) return;
      const rect = el.getBoundingClientRect();
      pending = { el, x: event.clientX - rect.left, y: event.clientY - rect.top };
      if (!frame) frame = requestAnimationFrame(flush);
    };

    root.addEventListener('pointermove', onMove, { passive: true });
    return () => {
      root.removeEventListener('pointermove', onMove);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [reduced]);

  return ref;
}

/** Writes --px / --py (-1..1) on the element while the mouse moves over it. */
export function usePointerParallax<T extends HTMLElement>(
  ref: RefObject<T | null>,
) {
  const reduced = useReducedMotion();

  useEffect(() => {
    const el = ref.current;
    if (!el || reduced) return;

    let frame = 0;
    let target = { x: 0, y: 0 };

    const flush = () => {
      frame = 0;
      el.style.setProperty('--px', target.x.toFixed(3));
      el.style.setProperty('--py', target.y.toFixed(3));
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(flush);
    };
    const onMove = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse') return;
      const rect = el.getBoundingClientRect();
      target = {
        x: ((event.clientX - rect.left) / rect.width) * 2 - 1,
        y: ((event.clientY - rect.top) / rect.height) * 2 - 1,
      };
      schedule();
    };
    const onLeave = () => {
      target = { x: 0, y: 0 };
      schedule();
    };

    el.addEventListener('pointermove', onMove, { passive: true });
    el.addEventListener('pointerleave', onLeave);
    return () => {
      el.removeEventListener('pointermove', onMove);
      el.removeEventListener('pointerleave', onLeave);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [ref, reduced]);
}

/** Eases toward `target`. Starts at 0 so the first render animates in. */
export function useTween(target: number, duration = 1200): number {
  const reduced = useReducedMotion();
  const [value, setValue] = useState(reduced ? target : 0);
  const valueRef = useRef(value);

  useEffect(() => {
    if (reduced) {
      valueRef.current = target;
      setValue(target);
      return;
    }
    const from = valueRef.current;
    if (from === target) return;
    const start = performance.now();
    let frame = 0;
    const tick = (time: number) => {
      const k = Math.min(1, (time - start) / duration);
      const eased = 1 - Math.pow(1 - k, 3);
      const next = from + (target - from) * eased;
      valueRef.current = next;
      setValue(next);
      if (k < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [target, duration, reduced]);

  return value;
}

export function useElementSize<T extends HTMLElement>(
  ref: RefObject<T | null>,
) {
  const [size, setSize] = useState({ w: 0, h: 0 });

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const update = () =>
      setSize((prev) =>
        prev.w === el.clientWidth && prev.h === el.clientHeight
          ? prev
          : { w: el.clientWidth, h: el.clientHeight },
      );
    update();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, [ref]);

  return size;
}

export function useScrolled(threshold = 8): boolean {
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > threshold);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [threshold]);

  return scrolled;
}

/**
 * Dock magnetism: items lift toward the cursor. Sets --prox (0..1) on every
 * [data-dock-item] inside the container. Mouse only.
 */
export function useDockProximity<T extends HTMLElement>(
  ref: RefObject<T | null>,
) {
  const reduced = useReducedMotion();

  useEffect(() => {
    const root = ref.current;
    if (!root || reduced) return;

    let frame = 0;
    let pointerX: number | null = null;

    const apply = () => {
      frame = 0;
      root.querySelectorAll<HTMLElement>('[data-dock-item]').forEach((el) => {
        if (pointerX === null) {
          el.style.setProperty('--prox', '0');
          return;
        }
        const rect = el.getBoundingClientRect();
        const distance = Math.abs(pointerX - (rect.left + rect.width / 2));
        const prox = Math.max(0, 1 - distance / 84);
        el.style.setProperty('--prox', (prox * prox).toFixed(3));
      });
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(apply);
    };
    const onMove = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse') return;
      pointerX = event.clientX;
      schedule();
    };
    const onLeave = () => {
      pointerX = null;
      schedule();
    };

    root.addEventListener('pointermove', onMove, { passive: true });
    root.addEventListener('pointerleave', onLeave);
    return () => {
      root.removeEventListener('pointermove', onMove);
      root.removeEventListener('pointerleave', onLeave);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [ref, reduced]);
}
