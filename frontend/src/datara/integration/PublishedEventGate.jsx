import React, { useMemo } from 'react';
import BuilderPageRenderer from '../builder/renderer/BuilderPageRenderer';
import DataraLayout from '../components/DataraLayout';
import ErrorState from '../components/ErrorState';
import LoadingState from '../components/LoadingState';
import PrimaryButton from '../components/PrimaryButton';
import SecondaryButton from '../components/SecondaryButton';
import { useBuilderPage, useEvents } from '../hooks/useDataraData';

/**
 * Gates an event detail page on live published visibility from `useEvents()`.
 * If an active published Event Builder page exists for this slug (`page_mode = 'builder'`),
 * renders the dynamic builder page transparently while preserving legacy custom pages
 * when no published builder revision exists.
 */
export default function PublishedEventGate({ slug, children }) {
  const { events, status, reload } = useEvents();
  const {
    builderPage,
    status: builderStatus,
    reload: reloadBuilder,
  } = useBuilderPage(slug);

  const liveEvent = useMemo(
    () => events.find((item) => item.slug === slug) || null,
    [events, slug]
  );

  if (status === 'loading' || (liveEvent && builderStatus === 'loading')) {
    return (
      <DataraLayout>
        <section className="mx-auto max-w-5xl px-4 sm:px-6 py-16">
          <h1 className="sr-only">Loading event details</h1>
          <LoadingState message="Loading event details..." />
        </section>
      </DataraLayout>
    );
  }

  if (status === 'error') {
    return (
      <DataraLayout>
        <section className="mx-auto max-w-5xl px-4 sm:px-6 py-16">
          <h1 className="sr-only">Event unavailable</h1>
          <ErrorState
            title="Unable to load event"
            message="We could not verify whether this event is currently published. Please try again."
            onRetry={() => {
              reload();
              reloadBuilder();
            }}
          />
        </section>
      </DataraLayout>
    );
  }

  if (!liveEvent) {
    return (
      <DataraLayout>
        <section className="mx-auto max-w-3xl px-4 sm:px-6 py-24 text-center">
          <p className="datara-mono-label text-xs font-extrabold uppercase tracking-widest text-[#E6177C] mb-3">
            Unavailable
          </p>
          <h1 className="datara-display text-4xl font-extrabold text-[#170C2B] mb-4">
            Event Not Available
          </h1>
          <p className="text-base text-[#5A4D6B] mb-8">
            This event is not currently published or does not exist.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <PrimaryButton to="/datara/events">Browse Events</PrimaryButton>
            <SecondaryButton to="/datara">Back to DATARA Home</SecondaryButton>
          </div>
        </section>
      </DataraLayout>
    );
  }

  if (builderPage) {
    return (
      <DataraLayout>
        <BuilderPageRenderer pageSnapshot={builderPage} event={liveEvent} />
      </DataraLayout>
    );
  }

  return typeof children === 'function' ? children(liveEvent) : children;
}
