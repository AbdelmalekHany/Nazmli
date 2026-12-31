import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SIDEBAR_COLLAPSED_WIDTH,
  SIDEBAR_MAX_WIDTH,
  SIDEBAR_MIN_WIDTH,
  clampSidebarWidth,
  computeSidebarDragResult,
  getDefaultSidebarWidth,
  getEffectiveMaxSidebarWidth,
  getSidebarHeightTier,
  getSidebarLayoutMode,
  resolveSidebarWidth,
} from './sidebarLayout';

test('getSidebarLayoutMode distinguishes mobile, tablet, compact laptop, and desktop viewports', () => {
  assert.deepEqual(getSidebarLayoutMode(390, 844), {
    hideSidebar: true,
    autoCollapsed: true,
    compactHeight: false,
  });
  assert.deepEqual(getSidebarLayoutMode(900, 480), {
    hideSidebar: true,
    autoCollapsed: true,
    compactHeight: true,
  });
  assert.deepEqual(getSidebarLayoutMode(768, 1024), {
    hideSidebar: false,
    autoCollapsed: true,
    compactHeight: false,
  });
  assert.deepEqual(getSidebarLayoutMode(1280, 720), {
    hideSidebar: false,
    autoCollapsed: false,
    compactHeight: true,
  });
  assert.deepEqual(getSidebarLayoutMode(1440, 900), {
    hideSidebar: false,
    autoCollapsed: false,
    compactHeight: false,
  });
});

test('getSidebarHeightTier adapts sidebar density across tall, compact, tight, and micro screens', () => {
  assert.equal(getSidebarHeightTier(960), 'spacious');
  assert.equal(getSidebarHeightTier(820), 'compact');
  assert.equal(getSidebarHeightTier(720), 'compact');
  assert.equal(getSidebarHeightTier(700), 'tight');
  assert.equal(getSidebarHeightTier(620), 'tight');
  assert.equal(getSidebarHeightTier(590), 'micro');
  assert.equal(getSidebarHeightTier(520), 'micro');
});

test('getDefaultSidebarWidth scales across laptop, desktop, and ultrawide breakpoints', () => {
  assert.equal(getDefaultSidebarWidth(1024), 216);
  assert.equal(getDefaultSidebarWidth(1280), 238);
  assert.equal(getDefaultSidebarWidth(1440), 238);
  assert.equal(getDefaultSidebarWidth(1600), 256);
});

test('clampSidebarWidth respects min, max, and narrow viewport workspace floor', () => {
  assert.equal(clampSidebarWidth(120, 1440), SIDEBAR_MIN_WIDTH);
  assert.equal(clampSidebarWidth(480, 1440), SIDEBAR_MAX_WIDTH);
  assert.equal(getEffectiveMaxSidebarWidth(620), 260);
  assert.equal(clampSidebarWidth(320, 620), 260);
  assert.equal(clampSidebarWidth(320, 500), SIDEBAR_MIN_WIDTH);
  assert.equal(resolveSidebarWidth(undefined, 1440), 238);
  assert.equal(resolveSidebarWidth(310, 1440), 310);
});

test('computeSidebarDragResult handles LTR, RTL, snap-to-collapse, and drag-to-expand', () => {
  assert.deepEqual(
    computeSidebarDragResult({
      startWidth: 238,
      deltaX: 62,
      isRtl: false,
      viewportWidth: 1440,
      wasCollapsed: false,
    }),
    { collapsed: false, width: 300 }
  );

  // In RTL, dragging left (negative deltaX) widens the sidebar
  assert.deepEqual(
    computeSidebarDragResult({
      startWidth: 238,
      deltaX: -62,
      isRtl: true,
      viewportWidth: 1440,
      wasCollapsed: false,
    }),
    { collapsed: false, width: 300 }
  );

  // Dragging below collapse threshold snaps collapsed while preserving prior expanded width
  assert.deepEqual(
    computeSidebarDragResult({
      startWidth: 260,
      deltaX: -140,
      isRtl: false,
      viewportWidth: 1440,
      wasCollapsed: false,
    }),
    { collapsed: true, width: 260 }
  );

  // Dragging out from collapsed past threshold expands smoothly
  assert.deepEqual(
    computeSidebarDragResult({
      startWidth: SIDEBAR_COLLAPSED_WIDTH,
      deltaX: 150,
      isRtl: false,
      viewportWidth: 1440,
      wasCollapsed: true,
    }),
    { collapsed: false, width: 218 }
  );
});
