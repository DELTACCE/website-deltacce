import React from 'react';

/**
 * Accessible loading state component.
 */
export default function LoadingState({ message = 'Loading content...' }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="datara-status-card flex flex-col items-center justify-center rounded-2xl border border-[#48116D]/15 bg-white/70 px-6 py-12 text-center"
    >
      <div
        className="h-8 w-8 animate-spin rounded-full border-4 border-[#EAE5F0] border-t-[#D81B81]"
        aria-hidden="true"
      />
      <p className="mt-4 text-sm font-medium text-[#171717]/75">{message}</p>
    </div>
  );
}
