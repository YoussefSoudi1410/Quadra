interface QuadraLogoProps {
  size?: number;
  className?: string;
}

export function QuadraLogo({ size = 28, className = '' }: QuadraLogoProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 36 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <rect width="36" height="36" rx="8" className="fill-slate-900 dark:fill-blue-600" />
      {/* Subtle coordinate crosshair */}
      <line x1="7" y1="22" x2="29" y2="22" stroke="white" strokeOpacity="0.32" strokeWidth="1.25" strokeLinecap="round" />
      <line x1="18" y1="7" x2="18" y2="29" stroke="white" strokeOpacity="0.32" strokeWidth="1.25" strokeLinecap="round" />
      {/* Quadratic curve intercepting x-axis */}
      <path
        d="M8.5 9.5 Q18 31 27.5 9.5"
        stroke="white"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Exact root intercept dot */}
      <circle cx="12.7" cy="22" r="2.2" className="fill-blue-400 dark:fill-white" />
      <circle cx="23.3" cy="22" r="2.2" className="fill-blue-400 dark:fill-white" />
    </svg>
  );
}
