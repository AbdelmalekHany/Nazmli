import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getCompactTasbihFontClass,
  getNextTasbihTarget,
  getTasbihPercent,
  getTasbihProgress,
  getTasbihRingMetrics,
  isTasbihComplete,
} from './tasbih';

test('getNextTasbihTarget cycles 33 -> 99 -> 100 -> 33', () => {
  assert.equal(getNextTasbihTarget(33), 99);
  assert.equal(getNextTasbihTarget(99), 100);
  assert.equal(getNextTasbihTarget(100), 33);
  assert.equal(getNextTasbihTarget(12), 33);
});

test('getTasbihProgress clamps between 0 and 1 and handles zero target', () => {
  assert.equal(getTasbihProgress(0, 33), 0);
  assert.equal(getTasbihProgress(-4, 33), 0);
  assert.equal(getTasbihProgress(5, 0), 0);
  assert.equal(getTasbihProgress(33, 33), 1);
  assert.equal(getTasbihProgress(45, 33), 1);
  assert.equal(getTasbihPercent(11, 33), 33);
});

test('isTasbihComplete detects cycle completion accurately', () => {
  assert.equal(isTasbihComplete(0, 33), false);
  assert.equal(isTasbihComplete(32, 33), false);
  assert.equal(isTasbihComplete(33, 33), true);
  assert.equal(isTasbihComplete(100, 100), true);
});

test('getTasbihRingMetrics computes circumference and offset cleanly', () => {
  const start = getTasbihRingMetrics(0, 33, 16);
  assert.equal(start.circumference, 100.53);
  assert.equal(start.dashOffset, 100.53);
  assert.equal(start.complete, false);

  const full = getTasbihRingMetrics(33, 33, 16);
  assert.equal(full.dashOffset, 0);
  assert.equal(full.complete, true);
});

test('getCompactTasbihFontClass scales digits cleanly inside 40px dial', () => {
  assert.equal(getCompactTasbihFontClass(0), 'text-[15px]');
  assert.equal(getCompactTasbihFontClass(9), 'text-[15px]');
  assert.equal(getCompactTasbihFontClass(10), 'text-[14px]');
  assert.equal(getCompactTasbihFontClass(99), 'text-[14px]');
  assert.equal(getCompactTasbihFontClass(100), 'text-[12px]');
});
