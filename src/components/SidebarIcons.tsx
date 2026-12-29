import type { ViewId } from '../types/nazmli';
import { IconBoardSvg } from './IconBoardSvg';
import type { IconBoardName } from './iconBoardPaths';

export type SidebarIconName =
  | ViewId
  | 'ask'
  | 'quick-access'
  | 'expand'
  | 'tasbih';

type BoardSidebarIconName = Exclude<SidebarIconName, 'quick-access' | 'expand' | 'tasbih'>;

interface SidebarIconProps {
  name: SidebarIconName;
  active?: boolean;
  running?: boolean;
  size?: number;
  className?: string;
}

const BOARD_ICON_BY_NAME: Record<BoardSidebarIconName, IconBoardName> = {
  home: 'home',
  today: 'today',
  planner: 'planner',
  tasks: 'tasks',
  pomodoro: 'timer',
  habits: 'habits',
  analytics: 'analytics',
  preferences: 'settings',
  ask: 'ai-assistant',
};

export function SidebarIcon({
  name,
  active = false,
  running = false,
  size = 18,
  className = '',
}: SidebarIconProps) {
  if (name === 'quick-access') {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden="true"
        className={className}
      >
        <path
          d="M4.5 7.5H19.5M4.5 12H19.5M4.5 16.5H19.5"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          opacity="0.75"
        />
        <path d="M9 5.2L11.2 7.5L9 9.8L6.8 7.5L9 5.2Z" fill="currentColor" />
        <path d="M15.2 9.7L17.4 12L15.2 14.3L13 12L15.2 9.7Z" fill="var(--nz-gold)" />
        <path d="M10.4 14.2L12.6 16.5L10.4 18.8L8.2 16.5L10.4 14.2Z" fill="currentColor" />
      </svg>
    );
  }

  if (name === 'expand') {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden="true"
        className={className}
      >
        <rect
          x="3.6"
          y="4.6"
          width="16.8"
          height="14.8"
          rx="3.2"
          stroke="currentColor"
          strokeWidth="2"
        />
        <path d="M9.2 4.6V19.4" stroke="currentColor" strokeWidth="2" />
        <path
          d="M12.8 9.2L15.6 12L12.8 14.8"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }

  if (name === 'tasbih') {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden="true"
        className={className}
      >
        <circle
          cx="12"
          cy="10"
          r="5.6"
          stroke="currentColor"
          strokeWidth="1.25"
          opacity="0.4"
        />
        <circle cx="12" cy="4.4" r="2" className="nz-tasbih-imam" />
        <circle cx="16.4" cy="6.55" r="1.55" fill="currentColor" opacity="0.88" />
        <circle cx="17.43" cy="11.35" r="1.55" fill="currentColor" opacity="0.82" />
        <circle cx="14.63" cy="14.94" r="1.55" fill="currentColor" opacity="0.76" />
        <circle cx="9.37" cy="14.94" r="1.55" fill="currentColor" opacity="0.76" />
        <circle cx="6.57" cy="11.35" r="1.55" fill="currentColor" opacity="0.82" />
        <circle cx="7.6" cy="6.55" r="1.55" fill="currentColor" opacity="0.88" />
        <path
          d="M12 15.6L10.3 20M12 15.6L13.7 20"
          stroke="currentColor"
          strokeWidth="1.65"
          strokeLinecap="round"
        />
      </svg>
    );
  }

  return (
    <IconBoardSvg
      name={BOARD_ICON_BY_NAME[name]}
      active={active}
      running={running}
      size={size}
      className={className}
    />
  );
}
