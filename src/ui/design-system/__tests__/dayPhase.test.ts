import { describe, expect, it } from 'vitest';
import { getCelestial, getDayElapsed, getDayPhase } from '../dayPhase';

const at = (h: number, m = 0) => new Date(2026, 0, 1, h, m);

describe('dayPhase', () => {
  it('maps local time to sky phases', () => {
    expect(getDayPhase(at(3))).toBe('night');
    expect(getDayPhase(at(5))).toBe('dawn');
    expect(getDayPhase(at(12))).toBe('day');
    expect(getDayPhase(at(17))).toBe('dusk');
    expect(getDayPhase(at(22))).toBe('night');
  });

  it('moves the sun 06:00-18:00 and the moon 18:00-06:00', () => {
    expect(getCelestial(at(6))).toEqual({ body: 'sun', progress: 0 });
    expect(getCelestial(at(12)).progress).toBeCloseTo(0.5);
    expect(getCelestial(at(18))).toEqual({ body: 'moon', progress: 0 });
    expect(getCelestial(at(0)).body).toBe('moon');
    expect(getCelestial(at(0)).progress).toBeCloseTo(0.5);
  });

  it('reports the elapsed fraction of the day', () => {
    expect(getDayElapsed(at(12))).toBeCloseTo(0.5);
  });
});
