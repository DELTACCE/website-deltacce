import React, { useMemo } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Calendar, Clock, ExternalLink, MapPin, ShieldCheck } from 'lucide-react';
import DataraLayout from '../components/DataraLayout';
import ErrorState from '../components/ErrorState';
import EventHeroBanner from '../components/EventHeroBanner';
import LoadingState from '../components/LoadingState';
import PrimaryButton from '../components/PrimaryButton';
import SectionHeading from '../components/SectionHeading';
import DataraNotFound from './DataraNotFound';
import BuilderPageRenderer from '../builder/renderer/BuilderPageRenderer';
import { useBuilderPage, useEvents } from '../hooks/useDataraData';
import { EventCalendarLinks, EventStatusBadge } from '../integration';
import {
  formatEventCategory,
  formatEventDateLabel,
  formatEventTimeLabel,
} from '../selectors/events';

/**
 * Standard read-only detail page for published DATARA events that do not use a
 * bespoke flagship page (e.g. HACKnSKY and general events created via Admin).
 * Unknown, draft, unpublished, archived, or future-scheduled slugs resolve to
 * `DataraNotFound` without leaking hidden records.
 */
export default function DataraEventDetail() {
  const { slug } = useParams();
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

  if (status === 'loading' || builderStatus === 'loading') {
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
    return <DataraNotFound />;
  }

  if (builderPage) {
    return (
      <DataraLayout>
        <BuilderPageRenderer pageSnapshot={builderPage} event={liveEvent} />
      </DataraLayout>
    );
  }

  const dateLabel = formatEventDateLabel(liveEvent);
  const timeLabel = formatEventTimeLabel(liveEvent);
  const categoryLabel = formatEventCategory(liveEvent.category);
  const headerSubtitle = liveEvent.subtitle || liveEvent.short_description || null;
  const fullDescription =
    liveEvent.description && liveEvent.description !== headerSubtitle
      ? liveEvent.description
      : null;

  const metadataCards = [
    { label: 'Date', value: dateLabel, icon: Calendar },
    timeLabel && { label: 'Time', value: `${timeLabel} (IST)`, icon: Clock },
    liveEvent.venue && { label: 'Venue', value: liveEvent.venue, icon: MapPin },
    liveEvent.eligibility && {
      label: 'Eligibility',
      value: liveEvent.eligibility,
      icon: ShieldCheck,
    },
  ].filter(Boolean);

  return (
    <DataraLayout>
      <section className="mx-auto max-w-5xl px-4 sm:px-6 py-12 sm:py-16 space-y-10">
        <div>
          <Link
            to="/datara/events"
            className="datara-mono-label inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[#5E1A93] hover:text-[#E6177C]"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Back to Events
          </Link>
        </div>

        <header className="space-y-6">
          <div className="flex flex-wrap items-center gap-3">
            <span className="datara-mono-label inline-block border-2 border-[#170C2B] bg-[#E6177C] px-3 py-1 text-xs font-extrabold uppercase tracking-[0.18em] text-white shadow-[3px_3px_0_#170C2B]">
              {categoryLabel}
            </span>
            <EventStatusBadge slug={liveEvent.slug} />
            {(dateLabel !== 'TBD' || timeLabel) && (
              <span className="text-xs font-bold uppercase tracking-wider text-[#E6177C]">
                {[dateLabel !== 'TBD' ? dateLabel : null, timeLabel].filter(Boolean).join(' · ')}
              </span>
            )}
          </div>

          <SectionHeading as="h1" title={liveEvent.title} subtitle={headerSubtitle} />

          <EventHeroBanner event={liveEvent} title={liveEvent.title} />
        </header>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {metadataCards.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.label}
                className="rounded-2xl border border-[#5E1A93]/15 bg-white p-5"
              >
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#5E1A93]">
                  <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{item.label}</span>
                </div>
                <div className="mt-1 font-semibold text-[#170C2B] break-words">
                  {item.value}
                </div>
              </div>
            );
          })}
        </div>

        {(fullDescription || liveEvent.additional_details) && (
          <div className="space-y-6">
            {fullDescription && (
              <article className="datara-card bg-white p-6 sm:p-8 space-y-3">
                <h2 className="datara-display text-2xl font-extrabold text-[#5E1A93]">
                  About This Event
                </h2>
                <p className="text-sm sm:text-base leading-relaxed text-[#170C2B]/85 whitespace-pre-line">
                  {fullDescription}
                </p>
              </article>
            )}

            {liveEvent.additional_details && (
              <article className="datara-card bg-white p-6 sm:p-8 space-y-3">
                <h2 className="datara-display text-2xl font-extrabold text-[#5E1A93]">
                  Additional Information
                </h2>
                <p className="text-sm sm:text-base leading-relaxed text-[#170C2B]/85 whitespace-pre-line">
                  {liveEvent.additional_details}
                </p>
              </article>
            )}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-4">
          <EventCalendarLinks slug={liveEvent.slug} />

          {liveEvent.registrationLink && (
            <PrimaryButton
              href={liveEvent.registrationLink}
              target="_blank"
              rel="noopener noreferrer"
            >
              Visit Official Portal / Register
              <ExternalLink className="h-4 w-4" aria-hidden="true" />
            </PrimaryButton>
          )}
        </div>
      </section>
    </DataraLayout>
  );
}
