export const SIDEBAR_COLLAPSED_WIDTH = 68;
export const SIDEBAR_MIN_WIDTH = 200;
export const SIDEBAR_MAX_WIDTH = 360;
export const SIDEBAR_COLLAPSE_THRESHOLD = 136;
export const SIDEBAR_MIN_MAIN_WIDTH = 360;

export type SidebarHeightTier = 'spacious' | 'compact' | 'tight' | 'micro';

export interface SidebarLayoutMode {
  hideSidebar: boolean;
  autoCollapsed: boolean;
  compactHeight: boolean;
}

export function getSidebarHeightTier(viewportHeight: number): SidebarHeightTier {
  if (!Number.isFinite(viewportHeight) || viewportHeight <= 0) return 'spacious';
  if (viewportHeight <= 590) return 'micro';
  if (viewportHeight <= 700) return 'tight';
  if (viewportHeight <= 820) return 'compact';
  return 'spacious';
}

export function getSidebarLayoutMode(
  viewportWidth: number,
  viewportHeight: number
): SidebarLayoutMode {
  return {
    hideSidebar: viewportWidth <= 440 || viewportHeight <= 500,
    autoCollapsed: viewportWidth <= 960,
    compactHeight: viewportHeight <= 790,
  };
}

export function getDefaultSidebarWidth(viewportWidth: number): number {
  if (viewportWidth >= 1536) return 256;
  if (viewportWidth >= 1280) return 238;
  return 216;
}

export function getEffectiveMaxSidebarWidth(viewportWidth: number): number {
  if (!Number.isFinite(viewportWidth) || viewportWidth <= 0) {
    return SIDEBAR_MAX_WIDTH;
  }
  const availableForSidebar = Math.floor(viewportWidth - SIDEBAR_MIN_MAIN_WIDTH);
  return Math.max(
    SIDEBAR_MIN_WIDTH,
    Math.min(SIDEBAR_MAX_WIDTH, availableForSidebar)
  );
}

export function clampSidebarWidth(width: number, viewportWidth?: number): number {
  const safeMax =
    typeof viewportWidth === 'number'
      ? getEffectiveMaxSidebarWidth(viewportWidth)
      : SIDEBAR_MAX_WIDTH;
  if (!Number.isFinite(width)) {
    return SIDEBAR_MIN_WIDTH;
  }
  return Math.round(Math.max(SIDEBAR_MIN_WIDTH, Math.min(safeMax, width)));
}

export function resolveSidebarWidth(
  savedWidth: number | undefined,
  viewportWidth: number
): number {
  const base =
    typeof savedWidth === 'number' && Number.isFinite(savedWidth)
      ? savedWidth
      : getDefaultSidebarWidth(viewportWidth);
  return clampSidebarWidth(base, viewportWidth);
}

export function computeSidebarDragResult(params: {
  startWidth: number;
  deltaX: number;
  isRtl: boolean;
  viewportWidth: number;
  wasCollapsed: boolean;
}): { collapsed: boolean; width: number } {
  const { startWidth, deltaX, isRtl, viewportWidth, wasCollapsed } = params;
  const effectiveDelta = isRtl ? -deltaX : deltaX;
  const originWidth = wasCollapsed ? SIDEBAR_COLLAPSED_WIDTH : startWidth;
  const candidate = originWidth + effectiveDelta;

  if (candidate < SIDEBAR_COLLAPSE_THRESHOLD) {
    return {
      collapsed: true,
      width: clampSidebarWidth(
        wasCollapsed ? getDefaultSidebarWidth(viewportWidth) : startWidth,
        viewportWidth
      ),
    };
  }

  return {
    collapsed: false,
    width: clampSidebarWidth(candidate, viewportWidth),
  };
}
