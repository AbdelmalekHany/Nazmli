export type TasbihTarget = 33 | 99 | 100;

export function getNextTasbihTarget(current: number): TasbihTarget {
  if (current === 33) return 99;
  if (current === 99) return 100;
  return 33;
}

export function getTasbihProgress(count: number, target: number): number {
  if (target <= 0 || count <= 0) return 0;
  return Math.min(1, Math.max(0, count / target));
}

export function getTasbihPercent(count: number, target: number): number {
  return Math.round(getTasbihProgress(count, target) * 100);
}

export function isTasbihComplete(count: number, target: number): boolean {
  return target > 0 && count >= target;
}

export function getTasbihRingMetrics(
  count: number,
  target: number,
  radius = 16
): {
  circumference: number;
  dashOffset: number;
  progress: number;
  complete: boolean;
} {
  const circumference = Number((2 * Math.PI * radius).toFixed(2));
  const progress = getTasbihProgress(count, target);
  const dashOffset = Number((circumference * (1 - progress)).toFixed(2));
  return {
    circumference,
    dashOffset,
    progress,
    complete: isTasbihComplete(count, target),
  };
}

export function getCompactTasbihFontClass(count: number): string {
  if (count >= 100) return 'text-[12px]';
  if (count >= 10) return 'text-[14px]';
  return 'text-[15px]';
}
