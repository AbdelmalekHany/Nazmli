import { useEffect, useRef, useState } from 'react';
import {
  buildCelebrationParticles,
  getCelebrationPreset,
  prefersReducedMotion,
  recordCelebrationPointer,
  subscribeCelebrations,
  type CelebrationKind,
  type CelebrationOrigin,
  type CelebrationParticle,
} from '../utils/celebrations';

interface ActiveBurst {
  id: number;
  kind: CelebrationKind;
  label?: string;
  origin: CelebrationOrigin;
  particles: CelebrationParticle[];
  ringSize: number;
  ringTone: 'primary' | 'gold' | 'ink';
  durationMs: number;
}

function renderParticleGlyph(particle: CelebrationParticle) {
  switch (particle.shape) {
    case 'rosette':
      return (
        <svg viewBox="0 0 24 24" className="w-full h-full fill-current">
          <path d="M12 1.5L14.5 7.6L21 6.5L17.4 12L21 17.5L14.5 16.4L12 22.5L9.5 16.4L3 17.5L6.6 12L3 6.5L9.5 7.6Z" />
        </svg>
      );
    case 'star':
      return (
        <svg viewBox="0 0 24 24" className="w-full h-full fill-current">
          <path d="M12 2L14.6 9.4L22 12L14.6 14.6L12 22L9.4 14.6L2 12L9.4 9.4Z" />
        </svg>
      );
    case 'spark':
      return (
        <svg viewBox="0 0 16 16" className="w-full h-full fill-current">
          <rect x="6.5" y="1" width="3" height="14" rx="1.5" />
        </svg>
      );
    case 'dot':
    default:
      return <span className="block w-full h-full rounded-full bg-current" />;
  }
}

export function CelebrationLayer() {
  const nextIdRef = useRef(1);
  const [bursts, setBursts] = useState<ActiveBurst[]>([]);

  useEffect(() => {
    const handlePointer = (event: PointerEvent) => {
      recordCelebrationPointer(event.clientX, event.clientY);
    };
    window.addEventListener('pointerdown', handlePointer, { passive: true, capture: true });

    const timers = new Set<number>();
    const unsubscribe = subscribeCelebrations(({ kind, label, origin }) => {
      if (prefersReducedMotion()) return;
      const id = nextIdRef.current++;
      const preset = getCelebrationPreset(kind);
      const particles = buildCelebrationParticles(kind, id);
      const burst: ActiveBurst = {
        id,
        kind,
        label,
        origin,
        particles,
        ringSize: preset.ringSize,
        ringTone: preset.ringTone,
        durationMs: preset.durationMs,
      };
      setBursts((prev) => [...prev.slice(-4), burst]);

      const tid = window.setTimeout(() => {
        timers.delete(tid);
        setBursts((prev) => prev.filter((item) => item.id !== id));
      }, preset.durationMs + 280);
      timers.add(tid);
    });

    return () => {
      window.removeEventListener('pointerdown', handlePointer, { capture: true });
      unsubscribe();
      timers.forEach((tid) => window.clearTimeout(tid));
      timers.clear();
    };
  }, []);

  if (bursts.length === 0) return null;

  return (
    <div className="nz-celebration-layer" aria-hidden="true">
      {bursts.map((burst) => (
        <div
          key={burst.id}
          className="nz-celebration-burst"
          data-kind={burst.kind}
          style={{ left: burst.origin.x, top: burst.origin.y }}
        >
          <span
            className="nz-celebration-ring"
            data-tone={burst.ringTone}
            style={{
              width: burst.ringSize,
              height: burst.ringSize,
              animationDuration: `${Math.round(burst.durationMs * 0.72)}ms`,
            }}
          />
          {burst.particles.map((particle) => (
            <span
              key={particle.id}
              className="nz-celebration-particle"
              data-tone={particle.tone}
              style={{
                width: particle.size,
                height: particle.size,
                marginLeft: -particle.size / 2,
                marginTop: -particle.size / 2,
                ['--nz-dx' as string]: `${particle.dx}px`,
                ['--nz-dy' as string]: `${particle.dy}px`,
                ['--nz-rot' as string]: `${particle.rotateDeg}deg`,
                animationDuration: `${particle.durationMs}ms`,
                animationDelay: `${particle.delayMs}ms`,
              }}
            >
              {renderParticleGlyph(particle)}
            </span>
          ))}
          {burst.label && (
            <span
              className="nz-celebration-badge"
              data-tone={burst.ringTone}
            >
              {burst.label}
            </span>
          )}
        </div>
      ))}
    </div>
  );
}
