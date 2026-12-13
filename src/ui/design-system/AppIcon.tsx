import type { LucideIcon, LucideProps } from 'lucide-react';

export interface AppIconProps extends LucideProps {
  icon: LucideIcon;
  /**
   * Set true only for directional navigation icons (arrows, chevrons, back/forward)
   * that should mirror horizontally in RTL layouts.
   */
  flipInRtl?: boolean;
}

export function AppIcon({
  icon: IconComponent,
  flipInRtl = false,
  className = '',
  strokeWidth = 1.85,
  ...rest
}: AppIconProps) {
  const rtlClass = flipInRtl ? 'rtl:-scale-x-100' : '';
  const combinedClassName = [rtlClass, className].filter(Boolean).join(' ');

  return (
    <IconComponent
      aria-hidden="true"
      strokeWidth={strokeWidth}
      className={combinedClassName}
      {...rest}
    />
  );
}
