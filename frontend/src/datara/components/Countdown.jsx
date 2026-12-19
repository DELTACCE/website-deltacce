import React from 'react';

/**
 * Departure-board countdown for DATARA '27 Main Day.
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
        className="inline-flex items-center gap-3 rounded-full border-2 border-[#170C2B] bg-[#A4E22B] px-6 py-4 text-[#170C2B] shadow-[6px_6px_0_#170C2B]"
      >
        <span className="h-3 w-3 animate-pulse rounded-full bg-[#E6177C]" aria-hidden="true" />
        <span className="datara-display text-base font-extrabold sm:text-lg">
          DATARA ’27 Main Day is Live Now!
        </span>
      </div>
    );
  }

  if (phase === 'after') {
    return (
      <div
        role="status"
        className="inline-flex items-center gap-3 rounded-2xl border-2 border-[#170C2B] bg-[#FFF8E6] px-6 py-4 text-[#170C2B] shadow-[6px_6px_0_#170C2B]"
      >
        <span className="datara-display text-sm font-bold sm:text-base">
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
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4" aria-label="Countdown to Main Day">
      {units.map((unit) => (
        <div
          key={unit.label}
          className="relative overflow-hidden rounded-[18px] border-2 border-[#170C2B] bg-[#170C2B] px-4 py-4 text-center shadow-[6px_6px_0_#E6177C]"
        >
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-1/2 h-px bg-[#0A0415]"
          />
          <div className="datara-display text-3xl font-extrabold tabular-nums text-[#FFE02E] sm:text-4xl">
            {String(unit.value ?? 0).padStart(2, '0')}
          </div>
          <div className="datara-mono-label mt-1 text-[11px] uppercase tracking-[0.16em] text-[#A4E22B]">
            {unit.label}
          </div>
        </div>
      ))}
    </div>
  );
}
