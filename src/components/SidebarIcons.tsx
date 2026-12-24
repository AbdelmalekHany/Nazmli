import type { ViewId } from '../types/nazmli';

export type SidebarIconName =
  | ViewId
  | 'ask'
  | 'quick-access'
  | 'expand';

interface SidebarIconProps {
  name: SidebarIconName;
  active?: boolean;
  running?: boolean;
  size?: number;
  className?: string;
}

/**
 * Hand-crafted architectural SVG icons designed specifically for Nazmli Desktop.
 * Uses calm sanctuary geometry (pointed arches, interlocking 8-point star,
 * arched sun horizon, sculpted hourglass, botanical leaves, and rosette dial)
 * with subtle dual-tone fills when active.
 */
export function SidebarIcon({
  name,
  active = false,
  running = false,
  size = 18,
  className = '',
}: SidebarIconProps) {
  const sw = active ? 1.85 : 1.55;
  const fillOpacity = active ? 0.16 : 0;

  switch (name) {
    case 'home':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
          className={className}
        >
          {/* Pointed sanctuary arch frame */}
          <path
            d="M4.5 19.5V11.2C4.5 7.9 7.8 5.4 12 3.2C16.2 5.4 19.5 7.9 19.5 11.2V19.5H4.5Z"
            fill="currentColor"
            fillOpacity={fillOpacity}
            stroke="currentColor"
            strokeWidth={sw}
            strokeLinejoin="round"
          />
          {/* Inner sanctuary doorway arch */}
          <path
            d="M9.4 19.5V14.7C9.4 13.1 10.6 11.9 12 11.2C13.4 11.9 14.6 13.1 14.6 14.7V19.5"
            stroke="currentColor"
            strokeWidth={sw}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {/* Subtle keystone jewel */}
          <circle
            cx="12"
            cy="7.8"
            r={active ? 1.35 : 1.05}
            fill={active ? '#e5b85c' : 'currentColor'}
          />
        </svg>
      );

    case 'today':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
          className={className}
        >
          {/* Arched horizon dome */}
          <path
            d="M4.2 15.8A7.8 7.8 0 0 1 19.8 15.8"
            fill="currentColor"
            fillOpacity={fillOpacity}
            stroke="currentColor"
            strokeWidth={sw}
            strokeLinecap="round"
          />
          {/* Solar disc resting above horizon */}
          <circle
            cx="12"
            cy="12.2"
            r="2.6"
            fill={active ? '#e5b85c' : 'none'}
            fillOpacity={active ? 0.3 : 0}
            stroke={active ? '#e5b85c' : 'currentColor'}
            strokeWidth={sw}
          />
          {/* Crisp twin horizon lines representing today's schedule */}
          <path
            d="M3.2 15.8H20.8"
            stroke="currentColor"
            strokeWidth={sw}
            strokeLinecap="round"
          />
          <path
            d="M6.8 19.2H17.2"
            stroke="currentColor"
            strokeWidth={sw}
            strokeLinecap="round"
            opacity="0.7"
          />
          {/* Zenith ray */}
          <path
            d="M12 3.8V5.6M5.8 6.8L7 8M18.2 6.8L17 8"
            stroke={active ? '#e5b85c' : 'currentColor'}
            strokeWidth={sw}
            strokeLinecap="round"
          />
        </svg>
      );

    case 'planner':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
          className={className}
        >
          {/* Architectural beveled frame */}
          <rect
            x="3.6"
            y="5.2"
            width="16.8"
            height="15.2"
            rx="3.4"
            fill="currentColor"
            fillOpacity={fillOpacity}
            stroke="currentColor"
            strokeWidth={sw}
          />
          {/* Top binding notches */}
          <path
            d="M8.4 3.4V6.6M15.6 3.4V6.6"
            stroke="currentColor"
            strokeWidth={sw}
            strokeLinecap="round"
          />
          {/* Header divider */}
          <path d="M3.6 9.6H20.4" stroke="currentColor" strokeWidth={sw} />
          {/* Structured time-block bars */}
          <path
            d="M7.4 13.1H12.4"
            stroke={active ? '#e5b85c' : 'currentColor'}
            strokeWidth={sw + 0.3}
            strokeLinecap="round"
          />
          <path
            d="M14.8 13.1H16.6"
            stroke="currentColor"
            strokeWidth={sw}
            strokeLinecap="round"
            opacity="0.6"
          />
          <path
            d="M7.4 16.7H9.6"
            stroke="currentColor"
            strokeWidth={sw}
            strokeLinecap="round"
            opacity="0.6"
          />
          <path
            d="M11.8 16.7H16.6"
            stroke="currentColor"
            strokeWidth={sw + 0.2}
            strokeLinecap="round"
          />
        </svg>
      );

    case 'tasks':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
          className={className}
        >
          {/* Chamfered octagonal seal */}
          <path
            d="M8.2 3.8H15.8L20.2 8.2V15.8L15.8 20.2H8.2L3.8 15.8V8.2L8.2 3.8Z"
            fill="currentColor"
            fillOpacity={fillOpacity}
            stroke="currentColor"
            strokeWidth={sw}
            strokeLinejoin="round"
          />
          {/* Flowing calligraphic checkmark extending cleanly */}
          <path
            d="M8.3 12.2L10.9 14.9L16.3 9.1"
            stroke="currentColor"
            strokeWidth={sw + 0.35}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {/* Tiny corner star glint when active */}
          {active && <circle cx="17.8" cy="6.2" r="1.25" fill="#e5b85c" />}
        </svg>
      );

    case 'pomodoro':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
          className={className}
        >
          {/* Outer focus vessel ring */}
          <circle
            cx="12"
            cy="12"
            r="8.4"
            fill="currentColor"
            fillOpacity={fillOpacity}
            stroke="currentColor"
            strokeWidth={sw}
            strokeDasharray={running ? '4 2.5' : undefined}
          />
          {/* Sculpted hourglass silhouette inside */}
          <path
            d="M8.6 7.4H15.4M8.6 16.6H15.4M9.4 7.4C9.4 9.7 11.4 10.9 12 12C12.6 10.9 14.6 9.7 14.6 7.4M9.4 16.6C9.4 14.3 11.4 13.1 12 12C12.6 13.1 14.6 14.3 14.6 16.6"
            stroke="currentColor"
            strokeWidth={sw - 0.1}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {/* Live sand bead */}
          <circle
            cx="12"
            cy="14.5"
            r="1.15"
            fill={running || active ? '#e5b85c' : 'currentColor'}
          />
        </svg>
      );

    case 'habits':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
          className={className}
        >
          {/* Grounded crescent cradle */}
          <path
            d="M6.8 18.8C8.4 19.7 10.1 20.1 12 20.1C13.9 20.1 15.6 19.7 17.2 18.8"
            stroke={active ? '#e5b85c' : 'currentColor'}
            strokeWidth={sw}
            strokeLinecap="round"
          />
          {/* Central rising stem */}
          <path
            d="M12 19.6V8.6"
            stroke="currentColor"
            strokeWidth={sw}
            strokeLinecap="round"
          />
          {/* Left botanical leaf */}
          <path
            d="M12 14.6C8.4 14.6 5.4 12.1 5.2 8.2C8.8 8.3 11.4 10.6 12 14.6Z"
            fill="currentColor"
            fillOpacity={fillOpacity}
            stroke="currentColor"
            strokeWidth={sw}
            strokeLinejoin="round"
          />
          {/* Right botanical leaf */}
          <path
            d="M12 12.8C15.5 12.6 18.5 10.2 18.8 6.4C15.2 6.5 12.6 8.8 12 12.8Z"
            fill="currentColor"
            fillOpacity={fillOpacity}
            stroke="currentColor"
            strokeWidth={sw}
            strokeLinejoin="round"
          />
          {/* Crown bud */}
          <circle
            cx="12"
            cy="5.4"
            r="1.35"
            fill={active ? '#e5b85c' : 'currentColor'}
          />
        </svg>
      );

    case 'analytics':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
          className={className}
        >
          {/* Baseline rail */}
          <path
            d="M4 19.4H20"
            stroke="currentColor"
            strokeWidth={sw}
            strokeLinecap="round"
          />
          {/* Three sculpted pillars */}
          <rect
            x="5.4"
            y="13.2"
            width="3.2"
            height="6.2"
            rx="1"
            fill="currentColor"
            fillOpacity={fillOpacity}
            stroke="currentColor"
            strokeWidth={sw}
          />
          <rect
            x="10.4"
            y="10.2"
            width="3.2"
            height="9.2"
            rx="1"
            fill="currentColor"
            fillOpacity={fillOpacity}
            stroke="currentColor"
            strokeWidth={sw}
          />
          <rect
            x="15.4"
            y="6.8"
            width="3.2"
            height="12.6"
            rx="1"
            fill="currentColor"
            fillOpacity={active ? 0.24 : 0}
            stroke="currentColor"
            strokeWidth={sw}
          />
          {/* Flowing ascent arc */}
          <path
            d="M5.5 10.6C8.5 9.8 11.4 7.8 14.5 4.8"
            stroke={active ? '#e5b85c' : 'currentColor'}
            strokeWidth={sw}
            strokeLinecap="round"
            opacity={active ? 1 : 0.72}
          />
          {/* Peak diamond jewel */}
          <path
            d="M17 3.1L18.2 4.3L17 5.5L15.8 4.3L17 3.1Z"
            fill={active ? '#e5b85c' : 'currentColor'}
          />
        </svg>
      );

    case 'ask':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
          className={className}
        >
          {/* Classic interlocking 8-pointed Rub el Hizb star */}
          <rect
            x="6.4"
            y="6.4"
            width="11.2"
            height="11.2"
            rx="1.6"
            fill="currentColor"
            fillOpacity={0.14}
            stroke="currentColor"
            strokeWidth={sw}
          />
          <rect
            x="6.4"
            y="6.4"
            width="11.2"
            height="11.2"
            rx="1.6"
            transform="rotate(45 12 12)"
            fill="currentColor"
            fillOpacity={0.14}
            stroke="currentColor"
            strokeWidth={sw}
          />
          {/* Luminous center aperture */}
          <circle cx="12" cy="12" r="2.2" fill="#e5b85c" />
        </svg>
      );

    case 'preferences':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
          className={className}
        >
          {/* Mathematically symmetric 8-point architectural rosette */}
          <path
            d="M12 3L14.6 5.72L18.36 5.64L18.28 9.4L21 12L18.28 14.6L18.36 18.36L14.6 18.28L12 21L9.4 18.28L5.64 18.36L5.72 14.6L3 12L5.72 9.4L5.64 5.64L9.4 5.72L12 3Z"
            fill="currentColor"
            fillOpacity={fillOpacity}
            stroke="currentColor"
            strokeWidth={sw - 0.1}
            strokeLinejoin="round"
          />
          {/* Inner precision dial */}
          <circle
            cx="12"
            cy="12"
            r="3.2"
            stroke={active ? '#e5b85c' : 'currentColor'}
            strokeWidth={sw}
          />
          {active && <circle cx="12" cy="12" r="1.2" fill="#e5b85c" />}
        </svg>
      );

    case 'quick-access':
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
            strokeWidth={sw}
            strokeLinecap="round"
            opacity="0.55"
          />
          <path d="M9 5.2L11.2 7.5L9 9.8L6.8 7.5L9 5.2Z" fill="currentColor" />
          <path d="M15.2 9.7L17.4 12L15.2 14.3L13 12L15.2 9.7Z" fill="#e5b85c" />
          <path d="M10.4 14.2L12.6 16.5L10.4 18.8L8.2 16.5L10.4 14.2Z" fill="currentColor" />
        </svg>
      );

    case 'expand':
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
            strokeWidth={sw}
          />
          <path d="M9.2 4.6V19.4" stroke="currentColor" strokeWidth={sw} />
          <path
            d="M12.8 9.2L15.6 12L12.8 14.8"
            stroke="currentColor"
            strokeWidth={sw}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );

    default:
      return null;
  }
}
