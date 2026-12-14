import { useCallback, useLayoutEffect, useRef, useState } from 'react';

export interface IndicatorRect {
  x: number;
  width: number;
  ready: boolean;
}

export function useSlidingIndicator(activeKey: string | null, deps: readonly unknown[] = []) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const itemRefs = useRef(new Map<string, HTMLElement | null>());
  const [rect, setRect] = useState<IndicatorRect>({ x: 0, width: 0, ready: false });

  const setItemRef = useCallback(
    (key: string) => (el: HTMLElement | null) => {
      if (el) {
        itemRefs.current.set(key, el);
      } else {
        itemRefs.current.delete(key);
      }
    },
    [],
  );

  const measure = useCallback(() => {
    const container = containerRef.current;
    if (!container || !activeKey) {
      setRect((prev) => (prev.ready ? { x: 0, width: 0, ready: false } : prev));
      return;
    }

    const activeEl = itemRefs.current.get(activeKey);
    if (!activeEl) {
      setRect((prev) => (prev.ready ? { x: 0, width: 0, ready: false } : prev));
      return;
    }

    const containerBox = container.getBoundingClientRect();
    const itemBox = activeEl.getBoundingClientRect();

    if (containerBox.width <= 0 || itemBox.width <= 0) {
      return;
    }

    const nextX = itemBox.left - containerBox.left;
    const nextWidth = itemBox.width;
    setRect((prev) =>
      prev.ready && Math.abs(prev.x - nextX) < 0.5 && Math.abs(prev.width - nextWidth) < 0.5
        ? prev
        : { x: nextX, width: nextWidth, ready: true },
    );
  }, [activeKey]);

  useLayoutEffect(() => {
    measure();
    const container = containerRef.current;
    if (!container || typeof ResizeObserver === 'undefined') return;

    const observer = new ResizeObserver(() => measure());
    observer.observe(container);
    // Also follow the active item itself: when its label expands or collapses
    // the pill must grow with it, even if the container's total width does not change.
    const activeEl = activeKey ? itemRefs.current.get(activeKey) : null;
    if (activeEl) observer.observe(activeEl);
    return () => observer.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [measure, ...deps]);

  return { containerRef, setItemRef, rect };
}
