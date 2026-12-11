import React, { useId } from 'react';

/**
 * FocusFlow geometric brand mark combining flowing "F" streams and a luminous focus node.
 */
export default function FocusFlowLogo({
  size = 40,
  withWordmark = false,
  wordmarkSizeClass = 'text-sm',
  subtitle = '',
  className = '',
}) {
  const rawId = useId();
  const uid = rawId.replace(/[^a-zA-Z0-9_-]/g, '');
  const bgId = `ff-bg-${uid}`;
  const glowId = `ff-glow-${uid}`;
  const midId = `ff-mid-${uid}`;

  return (
    <div className={`inline-flex items-center gap-2.5 select-none ${className}`}>
      <svg
        width={size}
        height={size}
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-label="FocusFlow Logo"
        className="shrink-0"
      >
        <defs>
          <linearGradient id={bgId} x1="6" y1="4" x2="58" y2="60" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#0A84FF" />
            <stop offset="52%" stopColor="#4F46E5" />
            <stop offset="100%" stopColor="#7C3AED" />
          </linearGradient>
          <linearGradient id={glowId} x1="12" y1="6" x2="48" y2="34" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.34" />
            <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
          </linearGradient>
          <linearGradient id={midId} x1="18" y1="33" x2="40" y2="32" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.96" />
            <stop offset="100%" stopColor="#BAE6FD" stopOpacity="0.92" />
          </linearGradient>
        </defs>
        <rect x="2" y="2" width="60" height="60" rx="16" fill={`url(#${bgId})`} />
        <rect
          x="2.75"
          y="2.75"
          width="58.5"
          height="58.5"
          rx="15.25"
          stroke={`url(#${glowId})`}
          strokeWidth="1.5"
        />
        <path
          d="M20.5 47V26.5C20.5 20.2 24.5 17.5 31 17.5C36.8 17.5 40.5 19.6 45.5 17.2"
          stroke="#FFFFFF"
          strokeWidth="6.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M20.5 33.5C26 33.5 30.2 31.3 36.8 32.5"
          stroke={`url(#${midId})`}
          strokeWidth="5.8"
          strokeLinecap="round"
        />
        <circle cx="45.5" cy="32.5" r="7" fill="#5EEAD4" fillOpacity="0.25" />
        <circle cx="45.5" cy="32.5" r="4.1" fill="#5EEAD4" />
      </svg>

      {withWordmark && (
        <div className="min-w-0 leading-none text-left">
          <div className={`${wordmarkSizeClass} font-bold tracking-[-0.025em] truncate`}>
            <span className="text-slate-900 dark:text-white">Focus</span>
            <span className="text-[#0071E3] dark:text-sky-400 ff-accent-text">
              Flow
            </span>
          </div>
          {subtitle && (
            <div className="text-[10px] font-medium text-slate-500 dark:text-slate-400 mt-0.5 truncate">
              {subtitle}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
