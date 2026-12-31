import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCelebrationParticles,
  clampCelebrationOrigin,
  getCelebrationPreset,
  type CelebrationKind,
} from './celebrations.ts';

const KINDS: CelebrationKind[] = [
  'task',
  'habit',
  'prayer',
  'tasbih-hit',
  'tasbih-complete',
  'focus-complete',
  'level-up',
];

test('buildCelebrationParticles creates deterministic bounded particles for every celebration kind', () => {
  for (const kind of KINDS) {
    const preset = getCelebrationPreset(kind);
    const a = buildCelebrationParticles(kind, 7);
    const b = buildCelebrationParticles(kind, 7);

    assert.equal(a.length, preset.count);
    assert.deepEqual(a, b, `Particles for ${kind} should be deterministic for identical seed`);

    for (const p of a) {
      const dist = Math.hypot(p.dx, p.dy);
      assert.ok(
        dist >= preset.minRadius - 1 && dist <= preset.maxRadius + 1,
        `${kind} particle radius ${dist} out of expected bounds [${preset.minRadius}, ${preset.maxRadius}]`
      );
      assert.ok(p.size >= 6 && p.size <= 16.5, `${kind} particle size ${p.size} out of bounds`);
      assert.ok(p.durationMs > 0);
      assert.ok(p.delayMs >= 0);
    }
  }
});

test('level-up and tasbih-complete include celebratory rosette shapes and higher energy than micro hits', () => {
  const hit = buildCelebrationParticles('tasbih-hit', 3);
  const complete = buildCelebrationParticles('tasbih-complete', 3);
  const levelUp = buildCelebrationParticles('level-up', 3);

  assert.ok(complete.length > hit.length);
  assert.ok(levelUp.length >= complete.length);
  assert.ok(complete.some((p) => p.shape === 'rosette'));
  assert.ok(levelUp.some((p) => p.shape === 'rosette'));
});

test('clampCelebrationOrigin keeps burst safely inside viewport margins', () => {
  const topEdge = clampCelebrationOrigin({ x: 4, y: 8 }, 1280, 800, 44);
  assert.deepEqual(topEdge, { x: 44, y: 44 });

  const bottomCorner = clampCelebrationOrigin({ x: 1300, y: 900 }, 1280, 800, 44);
  assert.deepEqual(bottomCorner, { x: 1236, y: 756 });

  const center = clampCelebrationOrigin({ x: 640.4, y: 399.6 }, 1280, 800, 44);
  assert.deepEqual(center, { x: 640, y: 400 });
});
