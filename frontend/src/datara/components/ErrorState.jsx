import React from 'react';
import { AlertTriangle } from 'lucide-react';
import SecondaryButton from './SecondaryButton';

/**
 * Accessible error state component with optional retry callback.
 */
export default function ErrorState({
  title = 'Unable to load content',
  message = 'Something went wrong while loading this section. Please try again.',
  onRetry = null,
}) {
  return (
    <div
      role="alert"
      className="datara-status-card rounded-2xl border border-[#E6177C]/30 bg-[#E6177C]/5 px-6 py-10 text-center"
    >
      <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-[#E6177C]/15 text-[#E6177C]">
        <AlertTriangle className="h-5 w-5" aria-hidden="true" />
      </div>
      <h3 className="datara-heading text-lg font-bold text-[#170C2B]">{title}</h3>
      <p className="mx-auto mt-1.5 max-w-md text-sm text-[#170C2B]/75">{message}</p>
      {onRetry && (
        <div className="mt-5">
          <SecondaryButton onClick={onRetry}>Try Again</SecondaryButton>
        </div>
      )}
    </div>
  );
}
