import type { ReactNode } from 'react';
import { IconBoardSvg } from './IconBoardSvg';
import type { IconBoardName } from './iconBoardPaths';

const BOARD_ICON_ALIASES: Record<string, IconBoardName> = {
  home: 'home',
  today: 'today',
  calendar_month: 'calendar',
  calendar_check: 'calendar',
  calendar: 'calendar',
  tasks: 'tasks',
  list_checks: 'tasks',
  add_task: 'add',
  planner: 'planner',
  habits: 'habits',
  spa: 'habits',
  analytics: 'analytics',
  bar_chart: 'analytics',
  settings: 'settings',
  preferences: 'settings',
  focus: 'focus',
  pomodoro: 'timer',
  timer: 'timer',
  clock: 'timer',
  play: 'play',
  play_arrow: 'play',
  pause: 'pause',
  completion: 'completion',
  check_circle: 'completion',
  task_alt: 'completion',
  repeat: 'repetition',
  repetition: 'repetition',
  restart_alt: 'repetition',
  progress: 'progress',
  achievement: 'achievement',
  trophy: 'achievement',
  award: 'achievement',
  mosque: 'mosque',
  quran: 'quran',
  menu_book: 'quran',
  'prayer-times': 'prayer-times',
  fajr: 'fajr',
  dhuhr: 'dhuhr',
  asr: 'asr',
  maghrib: 'maghrib',
  isha: 'isha',
  sunrise: 'sunrise',
  light_mode: 'sunrise',
  sun: 'sunrise',
  sunset: 'sunset',
  dark_mode: 'isha',
  'ai-assistant': 'ai-assistant',
  smart_toy: 'ai-assistant',
  suggestions: 'suggestions',
  bolt: 'suggestions',
  auto_awesome: 'suggestions',
  notifications: 'notifications',
  notifications_active: 'notifications',
  notifications_off: 'notifications',
  send: 'send',
  add: 'add',
  edit: 'edit',
  delete: 'delete',
  search: 'search',
  filter: 'filter',
  tune: 'filter',
  undo: 'undo',
  expand: 'expand',
  collapse: 'collapse',
};

export interface IconProps {
  name: string;
  className?: string;
  size?: number;
  strokeWidth?: number;
}

function IconShape({ name }: { name: string }): ReactNode {
  switch (name) {
    case 'home':
      return (
        <>
          <path d="M5.5 10.2L12 5L18.5 10.2V19.5H5.5V10.2Z" fill="currentColor" fillOpacity=".11" />
          <path d="M3.5 11L12 4L20.5 11" />
          <path d="M5.5 9.5V19.5H18.5V9.5" />
          <path d="M10 19.5V14.5C10 13.4 10.9 12.5 12 12.5C13.1 12.5 14 13.4 14 14.5V19.5" opacity=".7" />
        </>
      );
    case 'today':
      return (
        <>
          <rect x="4.5" y="4.5" width="15" height="15" rx="3" fill="currentColor" fillOpacity=".11" />
          <rect x="4.5" y="4.5" width="15" height="15" rx="3" />
          <path d="M4.5 9H19.5" opacity=".7" />
          <path d="M12 12L12.9 13.9L15 14.2L13.5 15.6L13.8 17.7L12 16.7L10.2 17.7L10.5 15.6L9 14.2L11.1 13.9L12 12Z" />
        </>
      );
    case 'calendar_month':
      return (
        <>
          <rect x="4" y="6" width="16" height="14" rx="2.5" fill="currentColor" fillOpacity=".11" />
          <path d="M8 3.5V6.5M16 3.5V6.5" />
          <rect x="4" y="6" width="16" height="14" rx="2.5" />
          <path d="M4 10.5H20M8.5 14H8.6M12 14H12.1M15.5 14H15.6M8.5 17H8.6M12 17H12.1" />
        </>
      );
    case 'calendar':
      return (
        <>
          <rect x="4" y="6" width="16" height="14" rx="2.5" fill="currentColor" fillOpacity=".11" />
          <path d="M8 3.5V6.5M16 3.5V6.5" />
          <rect x="4" y="6" width="16" height="14" rx="2.5" />
          <path d="M4 10.5H20" opacity=".7" />
          <circle cx="8.5" cy="14" r="1.1" />
          <circle cx="12" cy="14" r="1.1" />
          <circle cx="15.5" cy="14" r="1.1" />
          <circle cx="8.5" cy="17" r="1.1" />
          <circle cx="12" cy="17" r="1.1" />
        </>
      );
    case 'calendar_check':
      return (
        <>
          <rect x="4" y="6" width="16" height="14" rx="2.5" fill="currentColor" fillOpacity=".11" />
          <path d="M8 3.5V6.5M16 3.5V6.5" />
          <rect x="4" y="6" width="16" height="14" rx="2.5" />
          <path d="M4 10.5H20" opacity=".7" />
          <path d="M8.5 15L10.5 17L15.5 12.5" />
        </>
      );
    case 'calendar_clock':
      return (
        <>
          <path d="M4 10.5H19M8 3.5V6.5M15 3.5V6.5" />
          <path d="M11 20H6.5C5.1 20 4 18.9 4 17.5V8.5C4 7.1 5.1 6 6.5 6H16.5C17.9 6 19 7.1 19 8.5V10.5" />
          <circle cx="16.5" cy="16.5" r="4.5" fill="currentColor" fillOpacity=".14" />
          <circle cx="16.5" cy="16.5" r="4.5" />
          <path d="M16.5 14.3V16.6L18 17.5" />
        </>
      );
    case 'sticky_note':
      return (
        <>
          <path d="M5.5 4.5H18.5V14.5L14 19H5.5V4.5Z" fill="currentColor" fillOpacity=".11" />
          <path d="M5.5 4.5H18.5V14.5L14 19H5.5V4.5Z" />
          <path d="M14 19V14.5H18.5" />
          <path d="M9 9.5H15M9 13H12.5" opacity=".75" />
        </>
      );
    case 'tasbih':
      return (
        <>
          <circle cx="12" cy="5" r="1.7" fill="currentColor" fillOpacity=".2" />
          <circle cx="12" cy="5" r="1.7" />
          <circle cx="17.2" cy="8.2" r="1.7" fill="currentColor" fillOpacity=".2" />
          <circle cx="17.2" cy="8.2" r="1.7" />
          <circle cx="17.2" cy="14.2" r="1.7" fill="currentColor" fillOpacity=".2" />
          <circle cx="17.2" cy="14.2" r="1.7" />
          <circle cx="6.8" cy="8.2" r="1.7" fill="currentColor" fillOpacity=".2" />
          <circle cx="6.8" cy="8.2" r="1.7" />
          <circle cx="6.8" cy="14.2" r="1.7" fill="currentColor" fillOpacity=".2" />
          <circle cx="6.8" cy="14.2" r="1.7" />
          <circle cx="12" cy="17.5" r="2" fill="currentColor" fillOpacity=".25" />
          <circle cx="12" cy="17.5" r="2" />
          <path d="M12 19.5V22" />
        </>
      );
    case 'tasks':
      return (
        <>
          <path d="M4.5 7.5L6.5 9.5L10 5.5" />
          <path d="M12.5 7.5H19.5" />
          <circle cx="7" cy="16" r="2.2" fill="currentColor" fillOpacity=".11" />
          <path d="M12.5 16H19.5" />
        </>
      );
    case 'list_checks':
      return (
        <>
          <path d="M4.5 6.5L6.5 8.5L10 4.5M4.5 14.5L6.5 16.5L10 12.5" />
          <path d="M13 6.5H19.5M13 14.5H19.5M4.5 20H19.5" />
        </>
      );
    case 'add_task':
      return (
        <>
          <path d="M4.5 7.5L6.5 9.5L10 5.5M12.5 7.5H19.5M5 16H9" />
          <path d="M16 13V19M13 16H19" />
        </>
      );
    case 'planner':
      return (
        <>
          <rect x="5" y="4" width="14" height="16" rx="2" fill="currentColor" fillOpacity=".11" />
          <rect x="5" y="4" width="14" height="16" rx="2" />
          <path d="M9 4V20" opacity=".7" />
          <path d="M12 8.5H16M12 12.5H16M12 16.5H15" />
        </>
      );
    case 'habits':
      return (
        <>
          <path d="M12 19.5V8.5M12 14.5C8.4 14.5 5.4 12.1 5.2 8.2C8.8 8.3 11.4 10.6 12 14.5ZM12 12.8C15.5 12.6 18.5 10.2 18.8 6.4C15.2 6.5 12.6 8.8 12 12.8ZM6.8 19C8.4 19.8 10.1 20.2 12 20.2C13.9 20.2 15.6 19.8 17.2 19" />
        </>
      );
    case 'spa':
    case 'leaf':
      return (
        <>
          <path d="M12 20V11M12 15C8.2 15 5.2 12.1 5 8C8.8 8 11.2 10.4 12 15ZM12 12C15.8 12 18.8 9.1 19 5C15.2 5 12.8 7.4 12 12Z" fill="currentColor" fillOpacity=".11" />
          <path d="M12 20V11M12 15C8.2 15 5.2 12.1 5 8C8.8 8 11.2 10.4 12 15ZM12 12C15.8 12 18.8 9.1 19 5C15.2 5 12.8 7.4 12 12Z" />
        </>
      );
    case 'analytics':
      return (
        <>
          <path d="M3.5 19.5H20.5" opacity=".7" />
          <rect x="5.5" y="13" width="3" height="6.5" rx="1" />
          <rect x="10.5" y="9" width="3" height="10.5" rx="1" fill="currentColor" fillOpacity=".11" />
          <rect x="10.5" y="9" width="3" height="10.5" rx="1" />
          <rect x="15.5" y="5" width="3" height="14.5" rx="1" />
        </>
      );
    case 'settings':
      return (
        <>
          <circle cx="12" cy="12" r="5" fill="currentColor" fillOpacity=".11" />
          <circle cx="12" cy="12" r="3" />
          <path d="M12 3.5V5.5M12 18.5V20.5M3.5 12H5.5M18.5 12H20.5M6 6L7.4 7.4M16.6 16.6L18 18M18 6L16.6 7.4M7.4 16.6L6 18" />
          <circle cx="12" cy="12" r="6.5" opacity=".7" />
        </>
      );
    case 'preferences':
      return (
        <>
          <path d="M12 3L14.6 5.72L18.36 5.64L18.28 9.4L21 12L18.28 14.6L18.36 18.36L14.6 18.28L12 21L9.4 18.28L5.64 18.36L5.72 14.6L3 12L5.72 9.4L5.64 5.64L9.4 5.72L12 3Z" fill="currentColor" fillOpacity=".11" />
          <path d="M12 3L14.6 5.72L18.36 5.64L18.28 9.4L21 12L18.28 14.6L18.36 18.36L14.6 18.28L12 21L9.4 18.28L5.64 18.36L5.72 14.6L3 12L5.72 9.4L5.64 5.64L9.4 5.72L12 3Z" />
          <circle cx="12" cy="12" r="3.2" />
        </>
      );
    case 'bar_chart':
      return (
        <>
          <path d="M4 19.5H20" />
          <rect x="5.5" y="12" width="3.5" height="7.5" rx="1" fill="currentColor" fillOpacity=".11" />
          <rect x="10.25" y="8.5" width="3.5" height="11" rx="1" fill="currentColor" fillOpacity=".11" />
          <rect x="15" y="4.5" width="3.5" height="15" rx="1" fill="currentColor" fillOpacity=".11" />
          <path d="M5.5 12V19.5M10.25 8.5V19.5M15 4.5V19.5" />
        </>
      );
    case 'trending_up':
      return <path d="M3.5 17L9 11.5L12.5 15L20.5 6.5M14.5 6.5H20.5V12.5" />;
    case 'activity':
      return <path d="M3 12H7L10 5L14 19L17 12H21" />;
    case 'pomodoro':
    case 'focus':
      return (
        <>
          <circle cx="12" cy="12" r="8.5" fill="currentColor" fillOpacity=".11" />
          <path d="M9.5 3H14.5M12 3V5.5" />
          <circle cx="12" cy="12" r="8.5" />
          <path d="M12 12V7.5M12 12L15 14" />
        </>
      );
    case 'timer':
      return (
        <>
          <circle cx="12" cy="12" r="8.2" fill="currentColor" fillOpacity=".11" />
          <path d="M9.5 3H14.5M12 3V4M12 12L15.5 9.5" />
          <circle cx="12" cy="12" r="8.2" />
          <circle cx="12" cy="12" r="1" />
        </>
      );
    case 'schedule':
    case 'clock':
      return (
        <>
          <circle cx="12" cy="12" r="8.5" fill="currentColor" fillOpacity=".11" />
          <circle cx="12" cy="12" r="8.5" />
          <path d="M12 7V12L15.5 14" />
        </>
      );
    case 'play':
    case 'play_arrow':
      return <path d="M7.5 5.8L18.5 12L7.5 18.2V5.8Z" fill="currentColor" fillOpacity=".11" />;
    case 'pause':
      return (
        <>
          <rect x="6.5" y="5.5" width="3.8" height="13" rx="1.2" fill="currentColor" fillOpacity=".11" />
          <rect x="13.7" y="5.5" width="3.8" height="13" rx="1.2" fill="currentColor" fillOpacity=".11" />
          <rect x="6.5" y="5.5" width="3.8" height="13" rx="1.2" />
          <rect x="13.7" y="5.5" width="3.8" height="13" rx="1.2" />
        </>
      );
    case 'completion':
    case 'check_circle':
    case 'task_alt':
      return (
        <>
          <circle cx="12" cy="12" r="8.5" fill="currentColor" fillOpacity=".11" />
          <circle cx="12" cy="12" r="8.5" />
          <path d="M8.2 12.4L10.8 15L16.2 9.4" />
        </>
      );
    case 'check':
      return <path d="M5.5 12.5L10 17L18.8 7.8" />;
    case 'repetition':
    case 'repeat':
    case 'restart_alt':
      return (
        <>
          <path d="M17.5 8.5C16.2 6.4 14.2 5 12 5C8.5 5 5.6 7.5 5.1 10.8M15 8.5H18V5.5" />
          <path d="M6.5 15.5C7.8 17.6 9.8 19 12 19C15.5 19 18.4 16.5 18.9 13.2M9 15.5H6V18.5" />
        </>
      );
    case 'progress':
      return (
        <>
          <circle cx="12" cy="12" r="8" fill="currentColor" fillOpacity=".11" />
          <path d="M12 4A8 8 0 1 1 5.2 16.2" />
          <circle cx="5.2" cy="16.2" r="1.5" />
          <path d="M9.5 13L12 10.5L14.5 13" />
        </>
      );
    case 'achievement':
    case 'trophy':
    case 'award':
      return (
        <>
          <path d="M7.5 4.5H16.5V9.5C16.5 12 14.5 14 12 14C9.5 14 7.5 12 7.5 9.5V4.5Z" fill="currentColor" fillOpacity=".11" />
          <path d="M7.5 4.5H16.5V9.5C16.5 12 14.5 14 12 14C9.5 14 7.5 12 7.5 9.5V4.5Z" />
          <path d="M7.5 6.5H5C5 9 6 10.5 7.5 10.5M16.5 6.5H19C19 9 18 10.5 16.5 10.5M12 14V18.5M8.5 19.5H15.5" opacity=".7" />
        </>
      );
    case 'mosque':
      return (
        <>
          <path d="M6 19.5V13C6 9.8 9 7 12 5.5C15 7 18 9.8 18 13V19.5H6Z" fill="currentColor" fillOpacity=".11" />
          <path d="M6 19.5V13C6 9.8 9 7 12 5.5C15 7 18 9.8 18 13V19.5" />
          <path d="M3.5 19.5H20.5M10.2 19.5V15.5C10.2 14.5 11 13.8 12 13.8C13 13.8 13.8 14.5 13.8 15.5V19.5" opacity=".7" />
          <path d="M12 5.5V3.2M19.5 19.5V10L20.2 8.5" />
        </>
      );
    case 'quran':
    case 'menu_book':
      return (
        <>
          <path d="M3.5 6C6.5 5 9.5 5.5 12 7.5C14.5 5.5 17.5 5 20.5 6V14.5C17.5 13.5 14.5 14 12 15.8C9.5 14 6.5 13.5 3.5 14.5V6Z" fill="currentColor" fillOpacity=".11" />
          <path d="M3.5 6C6.5 5 9.5 5.5 12 7.5C14.5 5.5 17.5 5 20.5 6V14.5C17.5 13.5 14.5 14 12 15.8C9.5 14 6.5 13.5 3.5 14.5V6Z" />
          <path d="M12 7.5V15.8M7.5 19.5L12 16L16.5 19.5" opacity=".7" />
        </>
      );
    case 'prayer-times':
    case 'sunrise':
      return (
        <>
          <path d="M3.5 17.5H20.5M7 17.5C7 14.7 9.2 12.5 12 12.5C14.8 12.5 17 14.7 17 17.5H7Z" />
          <path d="M7 17.5C7 14.7 9.2 12.5 12 12.5C14.8 12.5 17 14.7 17 17.5" fill="currentColor" fillOpacity=".11" />
          <path d="M12 5V8.5M6.5 8.8L8.4 10.7M17.5 8.8L15.6 10.7" opacity=".7" />
        </>
      );
    case 'sunset':
      return (
        <>
          <path d="M3.5 16H20.5M6.5 19.5H17.5" />
          <path d="M7.5 16C7.5 13.5 9.5 11.5 12 11.5C14.5 11.5 16.5 13.5 16.5 16" />
          <path d="M12 5V9M9.8 7.2L12 9.4L14.2 7.2" opacity=".7" />
        </>
      );
    case 'isha':
    case 'dark_mode':
      return (
        <>
          <path d="M14.8 6.5C11.6 6.8 9.2 9.4 9.2 12.6C9.2 15.8 11.8 18.2 15 18.2C11.8 19.2 8.2 17.6 6.8 14.6C5.4 11.6 6.6 7.8 9.6 6.2C11.4 5.3 13.3 5.5 14.8 6.5Z" fill="currentColor" fillOpacity=".11" />
          <path d="M14.8 6.5C11.6 6.8 9.2 9.4 9.2 12.6C9.2 15.8 11.8 18.2 15 18.2C11.8 19.2 8.2 17.6 6.8 14.6C5.4 11.6 6.6 7.8 9.6 6.2C11.4 5.3 13.3 5.5 14.8 6.5Z" />
          <path d="M17 8.5L17.6 10L19 10.5L17.6 11L17 12.5L16.4 11L15 10.5L16.4 10L17 8.5Z" />
        </>
      );
    case 'ai-assistant':
    case 'smart_toy':
      return (
        <>
          <path d="M10.8 5.4L12.6 11.4L18.6 13.2L12.6 15L10.8 21L9 15L3 13.2L9 11.4Z" fill="currentColor" fillOpacity=".11" />
          <path d="M10.8 5.4L12.6 11.4L18.6 13.2L12.6 15L10.8 21L9 15L3 13.2L9 11.4Z" />
          <circle cx="10.8" cy="13.2" r="1.15" fill="currentColor" stroke="none" />
          <path d="M18.2 3.4V8.2M15.8 5.8H20.6" opacity=".75" />
        </>
      );
    case 'suggestions':
    case 'bolt':
    case 'auto_awesome':
      return (
        <>
          <path d="M8.5 14.5C7 13.2 6.2 11.2 6.8 9C7.4 6.5 9.5 4.8 12 4.5C14.5 4.8 16.6 6.5 17.2 9C17.8 11.2 17 13.2 15.5 14.5V16.5H8.5V14.5Z" fill="currentColor" fillOpacity=".11" />
          <path d="M8.5 14.5C7 13.2 6.2 11.2 6.8 9C7.4 6.5 9.5 4.8 12 4.5C14.5 4.8 16.6 6.5 17.2 9C17.8 11.2 17 13.2 15.5 14.5V16.5H8.5V14.5ZM9.5 19.5H14.5M12 2V2.8" />
        </>
      );
    case 'notifications':
    case 'notifications_active':
      return (
        <>
          <path d="M6.5 16V10.5C6.5 7.5 9 5 12 5C15 5 17.5 7.5 17.5 10.5V16L19 17.5H5L6.5 16Z" fill="currentColor" fillOpacity=".11" />
          <path d="M6.5 16V10.5C6.5 7.5 9 5 12 5C15 5 17.5 7.5 17.5 10.5V16L19 17.5H5L6.5 16ZM10.2 19.8C10.7 20.5 11.3 20.8 12 20.8C12.7 20.8 13.3 20.5 13.8 19.8" />
          <circle cx="17.5" cy="5.5" r="1.6" />
        </>
      );
    case 'notifications_off':
      return (
        <>
          <path d="M6.5 16V10.5C6.5 7.5 9 5 12 5C15 5 17.5 7.5 17.5 10.5V16L19 17.5H5L6.5 16Z" fill="currentColor" fillOpacity=".11" />
          <path d="M6.5 16V10.5C6.5 7.5 9 5 12 5M4 4L20 20" />
        </>
      );
    case 'send':
      return (
        <>
          <path d="M4 11.5L20 4L14.5 20L11 13L4 11.5Z" fill="currentColor" fillOpacity=".11" />
          <path d="M4 11.5L20 4L14.5 20L11 13L4 11.5ZM11 13L15.5 8.5" />
        </>
      );
    case 'add':
    case 'remove':
      return (
        <>
          <circle cx="12" cy="12" r="8.5" fill="currentColor" fillOpacity=".11" />
          <circle cx="12" cy="12" r="8.5" />
          {name === 'add' ? <path d="M12 8V16M8 12H16" /> : <path d="M8 12H16" />}
        </>
      );
    case 'edit':
      return (
        <>
          <path d="M15 5L19 9L9 19H5V15L15 5Z" fill="currentColor" fillOpacity=".11" />
          <path d="M15 5L19 9L9 19H5V15L15 5ZM12.5 7.5L16.5 11.5M12 19.5H19.5" />
        </>
      );
    case 'delete':
      return (
        <>
          <path d="M4.5 7H19.5M9.5 7V4.5H14.5V7" />
          <path d="M6.5 7L7.5 19.5H16.5L17.5 7H6.5Z" fill="currentColor" fillOpacity=".11" />
          <path d="M6.5 7L7.5 19.5H16.5L17.5 7M10.5 11V16M13.5 11V16" />
        </>
      );
    case 'search':
      return (
        <>
          <circle cx="10.8" cy="10.8" r="6.3" fill="currentColor" fillOpacity=".11" />
          <circle cx="10.8" cy="10.8" r="6.3" />
          <path d="M8.5 8.5C9.2 7.8 10.2 7.5 11.2 7.5M15.8 15.8L19.8 19.8" />
        </>
      );
    case 'filter':
      return (
        <>
          <path d="M4 5.5H20L14 12.5V18L10 19.5V12.5L4 5.5Z" fill="currentColor" fillOpacity=".11" />
          <path d="M4 5.5H20L14 12.5V18L10 19.5V12.5L4 5.5Z" />
        </>
      );
    case 'undo':
      return (
        <>
          <path d="M4.5 10H13.5C17.1 10 19.5 12.4 19.5 15.8C19.5 17 19.2 18 18.5 18.8M8.8 5.8L4.5 10L8.8 14.2" />
          <path d="M5 18.5H12.5" opacity=".7" />
        </>
      );
    case 'expand':
      return <path d="M9.5 4.5H4.5V9.5M4.5 4.5L9.5 9.5M14.5 19.5H19.5V14.5M19.5 19.5L14.5 14.5" />;
    case 'collapse':
      return <path d="M4.5 9.5H9.5V4.5M4.5 4.5L9.5 9.5M19.5 14.5H14.5V19.5M19.5 19.5L14.5 14.5" />;
    case 'close':
      return <path d="M6 6L18 18M18 6L6 18" />;
    case 'x_circle':
      return (
        <>
          <circle cx="12" cy="12" r="8.5" fill="currentColor" fillOpacity=".11" />
          <circle cx="12" cy="12" r="8.5" />
          <path d="M9 9L15 15M15 9L9 15" />
        </>
      );
    case 'chevron_left':
    case 'chevron_right':
    case 'chevron_down':
    case 'chevron_up':
      return name === 'chevron_left'
        ? <path d="M14.5 6L8.5 12L14.5 18" />
        : name === 'chevron_right'
          ? <path d="M9.5 6L15.5 12L9.5 18" />
          : name === 'chevron_up'
            ? <path d="M6 14.5L12 8.5L18 14.5" />
            : <path d="M6 9.5L12 15.5L18 9.5" />;
    case 'arrow_forward':
      return <path d="M4.5 12H19M13.5 6.5L19 12L13.5 17.5" />;
    case 'light_mode':
    case 'sun':
      return (
        <>
          <circle cx="12" cy="12" r="4" fill="currentColor" fillOpacity=".11" />
          <circle cx="12" cy="12" r="4" />
          <path d="M12 2V4.5M12 19.5V22M2 12H4.5M19.5 12H22M4.9 4.9L6.7 6.7M17.3 17.3L19.1 19.1M19.1 4.9L17.3 6.7M6.7 17.3L4.9 19.1" />
        </>
      );
    case 'location':
      return (
        <>
          <path d="M12 21C12 21 5.5 14.8 5.5 9.5C5.5 5.9 8.4 3.5 12 3.5C15.6 3.5 18.5 5.9 18.5 9.5C18.5 14.8 12 21 12 21Z" fill="currentColor" fillOpacity=".11" />
          <path d="M12 21C12 21 5.5 14.8 5.5 9.5C5.5 5.9 8.4 3.5 12 3.5C15.6 3.5 18.5 5.9 18.5 9.5C18.5 14.8 12 21 12 21Z" />
          <circle cx="12" cy="9.5" r="2.2" />
        </>
      );
    case 'star':
      return (
        <>
          <path d="M12 3L14.3 8.7L20.5 9.2L15.8 13.2L17.3 19.2L12 16L6.7 19.2L8.2 13.2L3.5 9.2L9.7 8.7L12 3Z" fill="currentColor" fillOpacity=".11" />
          <path d="M12 3L14.3 8.7L20.5 9.2L15.8 13.2L17.3 19.2L12 16L6.7 19.2L8.2 13.2L3.5 9.2L9.7 8.7L12 3Z" />
        </>
      );
    case 'flame':
      return (
        <>
          <path d="M12.5 3C13 7 17 8.5 17 13C17 16.3 14.8 19.5 12 19.5C9.2 19.5 7 16.3 7 13C7 10.5 8.7 8.1 10.5 6.5C10 9.5 11 11 12.5 12.5C13.5 10.5 13.5 6.5 12.5 3Z" fill="currentColor" fillOpacity=".11" />
          <path d="M12.5 3C13 7 17 8.5 17 13C17 16.3 14.8 19.5 12 19.5C9.2 19.5 7 16.3 7 13C7 10.5 8.7 8.1 10.5 6.5C10 9.5 11 11 12.5 12.5C13.5 10.5 13.5 6.5 12.5 3Z" />
        </>
      );
    case 'warning':
      return (
        <>
          <path d="M12 3L21 20H3L12 3Z" fill="currentColor" fillOpacity=".11" />
          <path d="M12 3L21 20H3L12 3ZM12 9V14M12 17V17.2" />
        </>
      );
    case 'menu':
      return <path d="M5 7H19M5 12H19M5 17H19" />;
    case 'grip_vertical':
      return (
        <>
          <circle cx="9" cy="5" r="1" fill="currentColor" />
          <circle cx="15" cy="5" r="1" fill="currentColor" />
          <circle cx="9" cy="12" r="1" fill="currentColor" />
          <circle cx="15" cy="12" r="1" fill="currentColor" />
          <circle cx="9" cy="19" r="1" fill="currentColor" />
          <circle cx="15" cy="19" r="1" fill="currentColor" />
        </>
      );
    case 'copy':
      return (
        <>
          <rect x="8" y="8" width="11" height="11" rx="2" fill="currentColor" fillOpacity=".11" />
          <rect x="8" y="8" width="11" height="11" rx="2" />
          <path d="M16 8V6C16 4.9 15.1 4 14 4H6C4.9 4 4 4.9 4 6V14C4 15.1 4.9 16 6 16H8" />
        </>
      );
    case 'volume':
    case 'volume_up':
      return (
        <>
          <path d="M4 9V15H8L13 19V5L8 9H4Z" fill="currentColor" fillOpacity=".11" />
          <path d="M4 9V15H8L13 19V5L8 9H4ZM16 9C17.2 10.2 17.2 13.8 16 15M18.5 6.5C21 9 21 15 18.5 17.5" />
        </>
      );
    case 'refresh':
      return <path d="M20 11A8 8 0 1 0 18.2 17M20 11V5M20 11H14" />;
    case 'radio_button_unchecked':
    case 'circle':
      return <circle cx="12" cy="12" r="8.5" />;
    case 'info':
      return (
        <>
          <circle cx="12" cy="12" r="8.5" fill="currentColor" fillOpacity=".11" />
          <circle cx="12" cy="12" r="8.5" />
          <path d="M12 10.5V16M12 7.5V7.7" />
        </>
      );
    case 'alert_circle':
      return (
        <>
          <circle cx="12" cy="12" r="8.5" fill="currentColor" fillOpacity=".11" />
          <circle cx="12" cy="12" r="8.5" />
          <path d="M12 8V13M12 16V16.2" />
        </>
      );
    case 'coffee':
      return (
        <>
          <path d="M5 8H17V14C17 16.2 15.2 18 13 18H9C6.8 18 5 16.2 5 14V8Z" fill="currentColor" fillOpacity=".11" />
          <path d="M5 8H17V14C17 16.2 15.2 18 13 18H9C6.8 18 5 16.2 5 14V8ZM17 10H18.5C20.4 10 20.4 14 17 14M8 4V6M12 4V6M16 4V6M4 21H18" />
        </>
      );
    case 'download':
      return <path d="M12 3.5V15M7.5 10.5L12 15L16.5 10.5M5 20H19" />;
    case 'upload':
      return <path d="M12 15.5V4M7.5 8.5L12 4L16.5 8.5M5 20H19" />;
    case 'keyboard':
      return (
        <>
          <rect x="3.5" y="5.5" width="17" height="13" rx="2" fill="currentColor" fillOpacity=".11" />
          <rect x="3.5" y="5.5" width="17" height="13" rx="2" />
          <path d="M7 9H7.1M10 9H10.1M13 9H13.1M16 9H16.1M7 12H7.1M10 12H10.1M13 12H13.1M16 12H16.1M8 15H16" />
        </>
      );
    case 'layers':
      return (
        <>
          <path d="M12 3.5L20.5 8L12 12.5L3.5 8L12 3.5Z" fill="currentColor" fillOpacity=".11" />
          <path d="M12 3.5L20.5 8L12 12.5L3.5 8L12 3.5ZM4 12L12 16.5L20 12M4 16L12 20.5L20 16" />
        </>
      );
    case 'tune':
      return (
        <>
          <path d="M4 5.5H20L14 12.5V18L10 19.5V12.5L4 5.5Z" fill="currentColor" fillOpacity=".11" />
          <path d="M4 5.5H20L14 12.5V18L10 19.5V12.5L4 5.5Z" />
        </>
      );
    case 'left_panel_close':
    case 'right_panel_close':
      return (
        <>
          <rect x="3.5" y="4.5" width="17" height="15" rx="2.5" />
          <path d={name === 'left_panel_close' ? 'M9 4.5V19.5M13 9L16 12L13 15' : 'M15 4.5V19.5M11 9L8 12L11 15'} />
        </>
      );
    case 'minimize':
      return <path d="M5 12H19" />;
    case 'crop_square':
      return <rect x="5" y="5" width="14" height="14" rx="1" fill="currentColor" fillOpacity=".11" />;
    case 'fullscreen':
    case 'fullscreen_exit':
      return name === 'fullscreen'
        ? <path d="M9 4H4V9M15 4H20V9M20 15V20H15M9 20H4V15" />
        : <path d="M4 9H9V4M20 9H15V4M15 20V15H20M9 20V15H4" />;
    default:
      return (
        <>
          <circle cx="12" cy="12" r="8.5" fill="currentColor" fillOpacity=".11" />
          <circle cx="12" cy="12" r="8.5" />
          <path d="M12 10V16M12 7.5V7.7" />
        </>
      );
  }
}

export function Icon({ name, className = '', size = 18, strokeWidth = 2.1 }: IconProps) {
  const iconSize = Math.max(size, name === 'check' ? 13 : 16);
  const boardIcon = BOARD_ICON_ALIASES[name];
  if (boardIcon) {
    return <IconBoardSvg name={boardIcon} className={className} size={iconSize} strokeWidth={strokeWidth} />;
  }

  return (
    <svg
      width={iconSize}
      height={iconSize}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`nz-ui-icon ${className}`.trim()}
      aria-hidden="true"
    >
      <IconShape name={name} />
    </svg>
  );
}
