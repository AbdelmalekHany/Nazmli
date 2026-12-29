import { useEffect, useRef, useState } from 'react';

type RippleTone = 'accent' | 'gold' | 'danger' | 'on-solid';

interface ClickRipple {
  id: number;
  x: number;
  y: number;
  tone: RippleTone;
}

function detectRippleTone(target: EventTarget | null): RippleTone {
  if (!(target instanceof Element)) return 'accent';
  if (
    target.closest(
      '.nz-btn-danger-solid, .nz-btn-glow-gold, .nz-btn-glow, button.bg-nz-primary, a.bg-nz-primary, button.bg-nz-primary-container'
    )
  ) {
    return 'on-solid';
  }
  if (target.closest('.nz-btn-danger, .nz-icon-btn-danger, [data-tone="danger"], .is-danger')) {
    return 'danger';
  }
  if (target.closest('[data-tone="gold"], .nz-tasbih-btn[data-complete="true"]')) {
    return 'gold';
  }
  return 'accent';
}

export function ClickRippleEffect() {
  const nextId = useRef(0);
  const [ripples, setRipples] = useState<ClickRipple[]>([]);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (mq.matches) return;

    const handlePointerDown = (event: PointerEvent) => {
      if (mq.matches) return;
      if (event.pointerType === 'mouse' && event.button !== 0) return;

      const id = nextId.current++;
      const tone = detectRippleTone(event.target);
      setRipples((current) => [
        ...current.slice(-4),
        { id, x: event.clientX, y: event.clientY, tone },
      ]);
    };

    window.addEventListener('pointerdown', handlePointerDown, { passive: true });
    return () => window.removeEventListener('pointerdown', handlePointerDown);
  }, []);

  return (
    <div className="nz-click-ripple-layer" aria-hidden="true">
      {ripples.map((ripple) => (
        <span
          key={ripple.id}
          className="nz-click-ripple"
          data-tone={ripple.tone}
          style={{ left: ripple.x, top: ripple.y }}
        >
          <span
            className="nz-click-ripple-ring is-outer"
            onAnimationEnd={() =>
              setRipples((current) => current.filter(({ id }) => id !== ripple.id))
            }
          />
          <span className="nz-click-ripple-ring is-mid" />
          <span className="nz-click-ripple-ring is-inner" />
        </span>
      ))}
    </div>
  );
}
