import { useEffect, useRef, useState } from 'react';
import { useReducedMotion } from './motion';

interface AnimatedNumberProps {
  value: number;
  className?: string;
}

/**
 * Counts up from 0 the first time a value arrives (about 900ms, easeOutCubic),
 * then glides quickly between later values. Instant under reduced motion.
 */
export function AnimatedNumber({ value, className }: AnimatedNumberProps) {
  const reduced = useReducedMotion();
  const [shown, setShown] = useState(reduced ? value : 0);
  const shownRef = useRef(shown);

  useEffect(() => {
    if (reduced) {
      shownRef.current = value;
      setShown(value);
      return;
    }
    const from = shownRef.current;
    if (from === value) return;
    const duration = from === 0 ? 900 : 420;
    const start = performance.now();
    let frame = 0;
    const tick = (time: number) => {
      const k = Math.min(1, (time - start) / duration);
      const eased = 1 - Math.pow(1 - k, 3);
      const next = Math.round(from + (value - from) * eased);
      shownRef.current = next;
      setShown(next);
      if (k < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value, reduced]);

  return <span className={className}>{shown}</span>;
}
