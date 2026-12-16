import React from 'react';

/**
 * Brochure-styled Countdown display component.
 * Props contract: { parts: { days, hours, minutes, seconds }, phase: 'before' | 'during' | 'after' }
 */
export default function Countdown({
  parts = { days: 0, hours: 0, minutes: 0, seconds: 0 },
  phase = 'before',
}) {
  if (phase === 'during') {
    return (
      <div
        role="status"
        className="inline-flex items-center gap-3 border-2 border-[#14091E] bg-[#9AC21E] px-6 py-4 text-[#14091E] shadow-[5px_5px_0_#14091E]"
      >
        <span className="h-3 w-3 rounded-full bg-[#E61C7A] animate-pulse" aria-hidden="true" />
        <span className="datara-display text-lg font-extrabold tracking-wide uppercase">
          DATARA ’27 Main Day is Live Now!
        </span>
      </div>
    );
  }

  if (phase === 'after') {
    return (
      <div
        role="status"
        className="inline-flex items-center gap-3 border-2 border-[#14091E] bg-white px-6 py-4 text-[#14091E] shadow-[5px_5px_0_#14091E]"
      >
        <span className="datara-display text-base font-bold">
          DATARA ’27 Main Day has concluded. Thank you for being part of it.
        </span>
      </div>
    );
  }

  const units = [
    { label: 'Days', value: parts.days },
    { label: 'Hours', value: parts.hours },
    { label: 'Minutes', value: parts.minutes },
    { label: 'Seconds', value: parts.seconds },
  ];

  return (
    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4" aria-label="Countdown to Main Day">
      {units.map((unit) => (
        <div
          key={unit.label}
          className="border-2 border-[#14091E] bg-white px-4 py-4 text-center shadow-[4px_4px_0_#14091E]"
        >
          <div className="datara-display text-3xl sm:text-4xl font-extrabold text-[#5B1E84] tabular-nums">
            {String(unit.value ?? 0).padStart(2, '0')}
          </div>
          <div className="datara-mono-label mt-1 text-xs font-extrabold uppercase tracking-widest text-[#E61C7A]">
            {unit.label}
          </div>
        </div>
      ))}
    </div>
  );
}
