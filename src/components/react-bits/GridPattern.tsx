import { useId } from 'react';

interface GridPatternProps {
  className?: string;
}

/**
 * Adapted React Bits subtle telemetry grid pattern aligned with design CSS variables.
 */
export function GridPattern({ className = '' }: GridPatternProps) {
  const patternId = useId();

  return (
    <svg
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 h-full w-full opacity-55 ${className}`}
    >
      <defs>
        <pattern id={patternId} width="24" height="24" patternUnits="userSpaceOnUse">
          <path
            d="M 24 0 L 0 0 0 24"
            fill="none"
            stroke="var(--border-subtle)"
            strokeWidth="1"
          />
          <circle cx="0" cy="0" r="1" fill="var(--accent)" fillOpacity="0.28" />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill={`url(#${patternId})`} />
    </svg>
  );
}
