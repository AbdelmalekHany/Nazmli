import { useEffect, useRef, useState } from 'react';

interface ClickRipple {
  id: number;
  x: number;
  y: number;
}

export function ClickRippleEffect() {
  const nextId = useRef(0);
  const [ripples, setRipples] = useState<ClickRipple[]>([]);

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const handlePointerDown = (event: PointerEvent) => {
      const id = nextId.current++;
      setRipples((current) => [...current.slice(-3), { id, x: event.clientX, y: event.clientY }]);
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
          style={{ left: ripple.x, top: ripple.y }}
          onAnimationEnd={() => setRipples((current) => current.filter(({ id }) => id !== ripple.id))}
        />
      ))}
    </div>
  );
}
