import React from 'react';
import DataraLayout from '../components/DataraLayout';
import SectionHeading from '../components/SectionHeading';
import { EventCardsContainer } from '../integration';
import { FEATURED_EVENTS } from '../data/events';

export default function DataraEvents() {
  return (
    <DataraLayout>
      <section className="mx-auto max-w-7xl px-4 sm:px-6 py-16">
        <SectionHeading as="h1"
          eyebrow="Programme"
          title="DATARA '27 Events"
          subtitle="Explore all flagship events and technical pre-events."
        />

        <div className="mt-10 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          <EventCardsContainer cards={FEATURED_EVENTS} />
        </div>
      </section>
    </DataraLayout>
  );
}
