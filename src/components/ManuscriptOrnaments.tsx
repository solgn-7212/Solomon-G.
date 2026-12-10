import React from 'react';

/**
 * Centered traditional Ethiopian manuscript filigree scrollwork divider
 * echoing the golden scrollwork rule under manuscript headings.
 */
export function ManuscriptFiligreeDivider({
  className = '',
  compact = false,
}: {
  className?: string;
  compact?: boolean;
}) {
  return (
    <div
      aria-hidden="true"
      className={`flex items-center ${compact ? 'justify-start' : 'justify-center'} gap-2 select-none ${className}`}
    >
      <svg
        viewBox="0 0 280 22"
        className={`${compact ? 'w-44 sm:w-52 h-4' : 'w-56 sm:w-72 h-5'} text-[#8D6127]`}
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <path
          d="M6 11H104M176 11H274"
          stroke="currentColor"
          strokeWidth="1.25"
          strokeOpacity="0.65"
        />
        <path
          d="M104 11C112 4 122 4 126 11C122 18 112 18 104 11Z"
          stroke="currentColor"
          strokeWidth="1.35"
          fill="#C9973E"
          fillOpacity="0.22"
        />
        <path
          d="M176 11C168 4 158 4 154 11C158 18 168 18 176 11Z"
          stroke="currentColor"
          strokeWidth="1.35"
          fill="#C9973E"
          fillOpacity="0.22"
        />
        <path
          d="M140 2L143.5 7.5L149 11L143.5 14.5L140 20L136.5 14.5L131 11L136.5 7.5L140 2Z"
          fill="#8B1E1E"
          stroke="#C9973E"
          strokeWidth="1"
        />
        <circle cx="96" cy="11" r="2" fill="#8B1E1E" />
        <circle cx="184" cy="11" r="2" fill="#8B1E1E" />
        <path
          d="M36 11C42 6 48 6 52 11C48 16 42 16 36 11ZM244 11C238 6 232 6 228 11C232 16 238 16 244 11Z"
          stroke="currentColor"
          strokeWidth="1.1"
          strokeOpacity="0.7"
        />
      </svg>
    </div>
  );
}

/**
 * Woven Ethiopian Meskel Cross ornament matching manuscript rubric marks.
 */
export function EthiopianCrossMark({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
      fill="none"
      aria-hidden="true"
      xmlns="http://www.w3.org/2000/svg"
    >
      <path
        d="M12 2L14.5 6.5H17.5V9.5L22 12L17.5 14.5V17.5H14.5L12 22L9.5 17.5H6.5V14.5L2 12L6.5 9.5V6.5H9.5L12 2Z"
        stroke="#6B441B"
        strokeWidth="1.4"
        fill="#C9973E"
        fillOpacity="0.28"
      />
      <path
        d="M12 6V18M6 12H18"
        stroke="#8B1E1E"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      <circle cx="12" cy="12" r="1.8" fill="#183D6E" />
    </svg>
  );
}

interface HaregFrameProps {
  children: React.ReactNode;
  className?: string;
  innerClassName?: string;
}

/**
 * Illuminated Ethiopian hareg manuscript frame wrapping a parchment folio.
 */
export function HaregFrame({
  children,
  className = '',
  innerClassName = '',
}: HaregFrameProps) {
  return (
    <div
      className={`hareg-frame rounded-lg shadow-2xl border-2 border-[#7A5328] ${className}`}
    >
      <div
        className={`rounded-[4px] border-2 border-[#6B4620] brana-page overflow-hidden ${innerClassName}`}
      >
        {children}
      </div>
    </div>
  );
}

interface BranaBookFrameProps {
  children: React.ReactNode;
  className?: string;
  innerClassName?: string;
  spineClassName?: string;
  tickCount?: number;
}

/**
 * Unified Bound Brana Manuscript Book Frame (hareg outer border + stitched royal-blue spine)
 * shared across PublicSite, StudentAuthGate, AdminDashboard, and DepartmentPortal.
 */
export function BranaBookFrame({
  children,
  className = '',
  innerClassName = '',
  spineClassName = 'w-4 sm:w-6',
  tickCount = 4,
}: BranaBookFrameProps) {
  return (
    <div className={`hareg-frame brana-book-outer rounded-xl shadow-2xl border-2 border-[#7A5328] ${className}`}>
      <div
        className={`brana-book-inner flex items-stretch rounded-[4px] overflow-hidden border-2 border-[#6B4620] bg-[#F4E6C3] ${innerClassName}`}
      >
        <div
          aria-hidden="true"
          className={`brana-book-spine ${spineClassName} shrink-0 bg-[#0B53A6] border-r border-[#073B7A] flex flex-col justify-between py-8 items-center`}
        >
          {Array.from({ length: tickCount }).map((_, idx) => (
            <span key={idx} className="w-2.5 sm:w-3 h-0.5 bg-amber-300/75 rounded-full" />
          ))}
        </div>
        <div className="flex-1 min-w-0 flex flex-col">{children}</div>
      </div>
    </div>
  );
}
