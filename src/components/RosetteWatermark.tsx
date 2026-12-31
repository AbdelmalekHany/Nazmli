interface RosetteWatermarkProps {
  className?: string;
}

/**
 * Shared geometric rosette watermark used consistently across hero panels
 * and subtle focal anchors throughout Nazmli.
 */
export function RosetteWatermark({ className = '' }: RosetteWatermarkProps) {
  return (
    <svg
      viewBox="0 0 200 200"
      className={`pointer-events-none select-none ${className}`}
      fill="none"
      aria-hidden="true"
    >
      <g stroke="currentColor" strokeWidth="1" opacity="0.5">
        <rect x="45" y="45" width="110" height="110" />
        <rect x="45" y="45" width="110" height="110" transform="rotate(45 100 100)" />
        <rect x="65" y="65" width="70" height="70" />
        <rect x="65" y="65" width="70" height="70" transform="rotate(45 100 100)" />
        <circle cx="100" cy="100" r="68" strokeDasharray="3 4" />
        <circle cx="100" cy="100" r="24" />
      </g>
    </svg>
  );
}
