import { ICON_BOARD_PATHS, type IconBoardName } from './iconBoardPaths';

interface IconBoardSvgProps {
  name: IconBoardName;
  size?: number;
  strokeWidth?: number;
  className?: string;
  active?: boolean;
  running?: boolean;
}

export function IconBoardSvg({
  name,
  size = 18,
  strokeWidth = 2.1,
  className = '',
  active = false,
  running = false,
}: IconBoardSvgProps) {
  const stateClasses = [active && 'is-active', running && 'is-running'].filter(Boolean).join(' ');

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`nz-board-icon ${stateClasses} ${className}`.trim()}
      aria-hidden="true"
      dangerouslySetInnerHTML={{ __html: ICON_BOARD_PATHS[name] }}
    />
  );
}
