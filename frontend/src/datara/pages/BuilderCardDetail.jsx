import React, { useMemo } from 'react';
import { useParams } from 'react-router-dom';
import DataraLayout from '../components/DataraLayout';
import ErrorState from '../components/ErrorState';
import LoadingState from '../components/LoadingState';
import DataraNotFound from './DataraNotFound';
import BuilderPageRenderer from '../builder/renderer/BuilderPageRenderer';
import { useBuilderCardDetail, useEvents } from '../hooks/useDataraData';

/**
 * Public renderer for optional Individual Card Detail Pages mounted at:
 *   /datara/events/:eventSlug/:itemSlug
 *
 * Strictly enforces published parent event visibility, published builder
 * page revision, visible section/card, and `detail_page_enabled = true`.
 */
export default function BuilderCardDetail() {
  const { eventSlug, itemSlug } = useParams();
  const { events, status: eventsStatus, error: eventsError, reload: reloadEvents } = useEvents();
  const { cardDetail, status: detailStatus, error: detailError, reload: reloadDetail } =
    useBuilderCardDetail(eventSlug, itemSlug);

  const liveEvent = useMemo(
    () => events.find((ev) => ev.slug === eventSlug) || null,
    [events, eventSlug]
  );

  if (eventsStatus === 'loading' || detailStatus === 'loading') {
    return (
      <DataraLayout>
        <section className="mx-auto max-w-5xl px-4 sm:px-6 py-16">
          <h1 className="sr-only">Loading details</h1>
          <LoadingState message="Loading page details..." />
        </section>
      </DataraLayout>
    );
  }

  if (eventsStatus === 'error' || detailStatus === 'error') {
    return (
      <DataraLayout>
        <section className="mx-auto max-w-5xl px-4 sm:px-6 py-16">
          <h1 className="sr-only">Page unavailable</h1>
          <ErrorState
            title="Unable to load page"
            message={
              detailError?.message ||
              eventsError?.message ||
              'Unable to verify this published detail page.'
            }
            onRetry={() => {
              reloadEvents();
              reloadDetail();
            }}
          />
        </section>
      </DataraLayout>
    );
  }

  if (!liveEvent || !cardDetail) {
    return <DataraNotFound />;
  }

  return (
    <DataraLayout>
      <BuilderPageRenderer
        pageSnapshot={cardDetail.page}
        event={liveEvent}
        detailItem={cardDetail.item}
        backTo={`/datara/events/${liveEvent.slug}`}
        backLabel={`Back to ${liveEvent.title || 'Event'}`}
      />
    </DataraLayout>
  );
}
