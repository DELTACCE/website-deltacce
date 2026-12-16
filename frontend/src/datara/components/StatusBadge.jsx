import React from 'react';

const STATUS_STYLES = {
  Upcoming: 'bg-[#F5E11B] text-[#14091E] border-[#14091E]',
  Live: 'bg-[#9AC21E] text-[#14091E] border-[#14091E]',
  Completed: 'bg-white/80 text-[#574864] border-[#14091E]',
  TBD: 'bg-[#F26D1F] text-white border-[#14091E]',
  'To Be Announced': 'bg-[#F26D1F] text-white border-[#14091E]',
  Pinned: 'bg-[#E61C7A] text-white border-[#14091E]',
  'Main Day': 'bg-[#E61C7A] text-white border-[#14091E]',
  Flagship: 'bg-[#5B1E84] text-[#F5E11B] border-[#14091E]',
};

/**
 * Brochure-style status tag.
 */
export default function StatusBadge({ status = 'Upcoming', className = '' }) {
  const style = STATUS_STYLES[status] || STATUS_STYLES.Upcoming;
  return (
    <span
      className={`datara-mono-label inline-flex items-center gap-1.5 border-2 px-2.5 py-0.5 text-[11px] font-extrabold uppercase tracking-wider ${style} ${className}`}
    >
      {status === 'Live' && (
        <span className="h-2 w-2 rounded-full bg-[#14091E] animate-pulse" aria-hidden="true" />
      )}
      {status}
    </span>
  );
}
