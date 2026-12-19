import React from 'react';
import DataraLayout from '../components/DataraLayout';
import EventHeroBanner from '../components/EventHeroBanner';
import SectionHeading from '../components/SectionHeading';
import { EventCalendarLinks, EventStatusBadge, PublishedEventGate } from '../integration';
import EmptyState from '../components/EmptyState';
import { FEATURED_EVENTS } from '../data/events';

export default function DepartmentDay() {
  const event = FEATURED_EVENTS.find((e) => e.id === 'department-day');

  return (
    <PublishedEventGate slug="department-day">
      {(liveEvent) => (
        <DataraLayout>
          <section className="mx-auto max-w-5xl px-4 sm:px-6 py-16 space-y-10">
            <div className="flex flex-wrap items-center gap-3">
              <EventStatusBadge slug="department-day" />
              <span className="text-xs font-bold uppercase tracking-wider text-[#E6177C]">
                16 January 2027 · 10:00 AM – 1:00 PM
              </span>
            </div>

            <SectionHeading
              as="h1"
              title="Department Day"
              subtitle={liveEvent.description || event?.summary}
            />

            <EventHeroBanner
              event={liveEvent}
              title={liveEvent.title || 'Department Day'}
            />

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="rounded-2xl border border-[#5E1A93]/15 bg-white p-5">
            <div className="text-xs font-bold uppercase tracking-wider text-[#5E1A93]">Date</div>
            <div className="mt-1 font-semibold text-[#170C2B]">16 January 2027</div>
          </div>
          <div className="rounded-2xl border border-[#5E1A93]/15 bg-white p-5">
            <div className="text-xs font-bold uppercase tracking-wider text-[#5E1A93]">Time</div>
            <div className="mt-1 font-semibold text-[#170C2B]">10:00 AM – 1:00 PM (IST)</div>
          </div>
          <div className="rounded-2xl border border-[#5E1A93]/15 bg-white p-5">
            <div className="text-xs font-bold uppercase tracking-wider text-[#5E1A93]">Venue</div>
            <div className="mt-1 font-semibold text-[#170C2B]">Christ College of Engineering</div>
          </div>
        </div>

        <EventCalendarLinks slug="department-day" />
            <EmptyState
              title="Programme, Speakers & Guests: To Be Announced"
              description="The detailed Department Day agenda and guest list will be published here once confirmed by the organisers."
            />
          </section>
        </DataraLayout>
      )}
    </PublishedEventGate>
  );
}
