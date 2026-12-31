export type CelebrationKind =
  | 'task'
  | 'habit'
  | 'prayer'
  | 'tasbih-hit'
  | 'tasbih-complete'
  | 'focus-complete'
  | 'level-up';

export type CelebrationParticleShape = 'spark' | 'rosette' | 'star' | 'dot';

export type CelebrationTone = 'primary' | 'gold' | 'ink';

export interface CelebrationParticle {
  id: number;
  shape: CelebrationParticleShape;
  tone: CelebrationTone;
  dx: number;
  dy: number;
  size: number;
  rotateDeg: number;
  delayMs: number;
  durationMs: number;
}

export interface CelebrationOrigin {
  x: number;
  y: number;
}

export interface CelebrationPayload {
  kind: CelebrationKind;
  label?: string;
  origin?: CelebrationOrigin;
}

export interface CelebrationPresetSpec {
  count: number;
  minRadius: number;
  maxRadius: number;
  durationMs: number;
  ringSize: number;
  ringTone: CelebrationTone;
  shapes: readonly CelebrationParticleShape[];
  tones: readonly CelebrationTone[];
}

export const CELEBRATION_EVENT_NAME = 'nz:celebrate';

const PRESETS: Record<CelebrationKind, CelebrationPresetSpec> = {
  task: {
    count: 11,
    minRadius: 24,
    maxRadius: 58,
    durationMs: 680,
    ringSize: 54,
    ringTone: 'primary',
    shapes: ['spark', 'star', 'dot', 'rosette'],
    tones: ['primary', 'primary', 'gold', 'ink'],
  },
  habit: {
    count: 10,
    minRadius: 22,
    maxRadius: 52,
    durationMs: 640,
    ringSize: 48,
    ringTone: 'primary',
    shapes: ['star', 'spark', 'dot'],
    tones: ['primary', 'gold', 'primary'],
  },
  prayer: {
    count: 12,
    minRadius: 26,
    maxRadius: 62,
    durationMs: 740,
    ringSize: 58,
    ringTone: 'gold',
    shapes: ['rosette', 'star', 'spark', 'dot'],
    tones: ['gold', 'gold', 'primary', 'ink'],
  },
  'tasbih-hit': {
    count: 6,
    minRadius: 16,
    maxRadius: 34,
    durationMs: 460,
    ringSize: 34,
    ringTone: 'primary',
    shapes: ['dot', 'spark'],
    tones: ['primary', 'gold'],
  },
  'tasbih-complete': {
    count: 16,
    minRadius: 30,
    maxRadius: 74,
    durationMs: 820,
    ringSize: 68,
    ringTone: 'gold',
    shapes: ['rosette', 'star', 'spark', 'dot'],
    tones: ['gold', 'primary', 'gold', 'ink'],
  },
  'focus-complete': {
    count: 18,
    minRadius: 36,
    maxRadius: 88,
    durationMs: 880,
    ringSize: 78,
    ringTone: 'primary',
    shapes: ['star', 'rosette', 'spark', 'dot'],
    tones: ['primary', 'gold', 'primary', 'ink'],
  },
  'level-up': {
    count: 22,
    minRadius: 42,
    maxRadius: 102,
    durationMs: 960,
    ringSize: 92,
    ringTone: 'gold',
    shapes: ['rosette', 'star', 'spark', 'dot'],
    tones: ['gold', 'primary', 'gold', 'ink'],
  },
};

export function getCelebrationPreset(kind: CelebrationKind): CelebrationPresetSpec {
  return PRESETS[kind];
}

/**
 * Deterministic PRNG for repeatable, clean radial distribution without Math.random() flicker.
 */
function seededUnit(seed: number, step: number): number {
  const x = Math.sin((seed + 1) * 12.9898 + (step + 1) * 78.233) * 43758.5453;
  return x - Math.floor(x);
}

/**
 * Generates radial celebratory particles for a given celebration preset.
 */
export function buildCelebrationParticles(
  kind: CelebrationKind,
  seed = 1
): CelebrationParticle[] {
  const preset = PRESETS[kind];
  const particles: CelebrationParticle[] = [];
  const stepAngle = (Math.PI * 2) / preset.count;

  for (let i = 0; i < preset.count; i++) {
    const angleJitter = (seededUnit(seed, i * 3) - 0.5) * stepAngle * 0.62;
    const angle = -Math.PI / 2 + i * stepAngle + angleJitter;
    const radiusMix = seededUnit(seed, i * 3 + 1);
    const radius = preset.minRadius + (preset.maxRadius - preset.minRadius) * radiusMix;
    const dx = Math.round(Math.cos(angle) * radius * 10) / 10;
    const dy = Math.round(Math.sin(angle) * radius * 10) / 10;
    const sizeUnit = seededUnit(seed, i * 3 + 2);
    const shape = preset.shapes[i % preset.shapes.length];
    const tone = preset.tones[(i + Math.abs(seed)) % preset.tones.length];
    const baseSize = shape === 'rosette' ? 12 : shape === 'star' ? 10 : shape === 'spark' ? 9 : 6;

    particles.push({
      id: i,
      shape,
      tone,
      dx,
      dy,
      size: Math.round((baseSize + sizeUnit * 4) * 10) / 10,
      rotateDeg: Math.round((seededUnit(seed, i + 40) - 0.5) * 210),
      delayMs: Math.round((i % 4) * 24),
      durationMs: Math.round(preset.durationMs * (0.86 + sizeUnit * 0.24)),
    });
  }

  return particles;
}

/**
 * Clamps burst origin inside safe viewport margins so floating XP labels and particles never clip.
 */
export function clampCelebrationOrigin(
  origin: CelebrationOrigin,
  viewportWidth: number,
  viewportHeight: number,
  margin = 44
): CelebrationOrigin {
  const safeW = Math.max(margin * 2 + 1, viewportWidth);
  const safeH = Math.max(margin * 2 + 1, viewportHeight);
  return {
    x: Math.max(margin, Math.min(safeW - margin, Math.round(origin.x))),
    y: Math.max(margin, Math.min(safeH - margin, Math.round(origin.y))),
  };
}

let lastPointerOrigin: { x: number; y: number; at: number } | null = null;

export function recordCelebrationPointer(x: number, y: number, nowMs = Date.now()): void {
  if (!Number.isFinite(x) || !Number.isFinite(y)) return;
  lastPointerOrigin = { x, y, at: nowMs };
}

export function resolveCelebrationOrigin(explicit?: CelebrationOrigin): CelebrationOrigin {
  if (typeof window === 'undefined') {
    return explicit ?? { x: 400, y: 240 };
  }
  const vw = window.innerWidth || 1280;
  const vh = window.innerHeight || 800;

  if (explicit && Number.isFinite(explicit.x) && Number.isFinite(explicit.y)) {
    return clampCelebrationOrigin(explicit, vw, vh);
  }

  const now = Date.now();
  if (lastPointerOrigin && now - lastPointerOrigin.at <= 1500) {
    return clampCelebrationOrigin({ x: lastPointerOrigin.x, y: lastPointerOrigin.y }, vw, vh);
  }

  const activeEl = document.activeElement;
  if (activeEl instanceof HTMLElement && activeEl !== document.body) {
    const rect = activeEl.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) {
      return clampCelebrationOrigin(
        { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 },
        vw,
        vh
      );
    }
  }

  return clampCelebrationOrigin({ x: vw * 0.52, y: vh * 0.34 }, vw, vh);
}

export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function emitCelebration(payload: CelebrationPayload): void {
  if (typeof window === 'undefined') return;
  if (prefersReducedMotion()) return;
  const origin = resolveCelebrationOrigin(payload.origin);
  window.dispatchEvent(
    new CustomEvent<CelebrationPayload>(CELEBRATION_EVENT_NAME, {
      detail: { ...payload, origin },
    })
  );
}

export function subscribeCelebrations(
  listener: (payload: Required<Pick<CelebrationPayload, 'kind' | 'origin'>> & { label?: string }) => void
): () => void {
  if (typeof window === 'undefined') return () => {};
  const handler = (event: Event) => {
    const custom = event as CustomEvent<CelebrationPayload>;
    const detail = custom.detail;
    if (!detail?.kind) return;
    listener({
      kind: detail.kind,
      label: detail.label,
      origin: resolveCelebrationOrigin(detail.origin),
    });
  };
  window.addEventListener(CELEBRATION_EVENT_NAME, handler);
  return () => window.removeEventListener(CELEBRATION_EVENT_NAME, handler);
}
