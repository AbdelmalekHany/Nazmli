import { useEffect, useState, type CSSProperties } from 'react';
import { getDayElapsed } from '@/ui/design-system/dayPhase';
import { useMinuteNow } from '@/ui/design-system/motion';

/**
 * A hairline along the bottom of the navbar that fills as the local day
 * passes, with a small sun riding its tip. Decorative; reads real time only.
 */
export function DayHorizon() {
  const elapsed = getDayElapsed(useMinuteNow());
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    // Start at 0 so the line draws in on first paint.
    const frame = requestAnimationFrame(() => setProgress(elapsed));
    return () => cancelAnimationFrame(frame);
  }, [elapsed]);

  return (
    <div
      aria-hidden="true"
      className="nz-horizon"
      style={{ '--p': progress } as CSSProperties}
    >
      <div className="nz-horizon__fill" />
      <span className="nz-horizon__sun" />
    </div>
  );
}
