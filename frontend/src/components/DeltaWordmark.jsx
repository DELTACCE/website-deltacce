import React from 'react';

export default function DeltaWordmark() {
  return (
    <span className="inline-flex items-center justify-center gap-[0.16em] sm:gap-[0.2em] font-bold leading-none tracking-wider">
      <svg viewBox="0 0 100 100" className="h-[0.82em] w-auto shrink-0" fill="currentColor">
        <path fillRule="evenodd" d="M 20 10 L 80 45 C 85 48, 85 52, 80 55 L 20 90 C 15 93, 10 90, 10 83 L 10 17 C 10 10, 15 7, 20 10 Z M 32 37 L 58 50 L 32 63 Z" />
      </svg>
      <span className="font-heading">E</span>
      <span className="font-heading">L</span>
      <span className="font-heading">T</span>
      <svg viewBox="0 0 100 100" className="h-[0.82em] w-auto shrink-0" fill="currentColor">
        <path fillRule="evenodd" d="M 50 12 C 54 12, 57 16, 59 20 L 92 78 C 95 83, 93 90, 87 90 L 13 90 C 7 90, 5 83, 8 78 L 41 20 C 43 16, 46 12, 50 12 Z M 50 45 L 65 72 L 35 72 Z" />
      </svg>
    </span>
  );
}
