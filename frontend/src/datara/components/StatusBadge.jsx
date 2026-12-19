import React from 'react';

const STATUS_STYLES = {
  Upcoming: 'bg-[#FFE02E] text-[#170C2B] border-[#170C2B]',
  Live: 'bg-[#A4E22B] text-[#170C2B] border-[#170C2B]',
  Completed: 'bg-[#F3E8CF] text-[#5A4D6B] border-[#170C2B]',
  TBD: 'bg-[#F26D1F] text-[#170C2B] border-[#170C2B]',
  'To Be Announced': 'bg-[#F26D1F] text-[#170C2B] border-[#170C2B]',
  Pinned: 'bg-[#E6177C] text-white border-[#E6177C]',
  'Main Day': 'bg-[#E6177C] text-white border-[#170C2B]',
  Flagship: 'bg-[#170C2B] text-[#FFE02E] border-[#170C2B]',
};

/**
 * Pill status tag in the Expedition palette.
 */
export default function StatusBadge({ status = 'Upcoming', className = '' }) {
  const style = STATUS_STYLES[status] || STATUS_STYLES.Upcoming;
  return (
    <span
      className={`datara-mono-label inline-flex items-center gap-1.5 rounded-full border-[1.5px] px-2.5 py-0.5 text-[11px] uppercase tracking-[0.12em] ${style} ${className}`}
    >
      {status === 'Live' && (
        <span className="h-2 w-2 animate-pulse rounded-full bg-[#170C2B]" aria-hidden="true" />
      )}
      {status}
    </span>
  );
}
