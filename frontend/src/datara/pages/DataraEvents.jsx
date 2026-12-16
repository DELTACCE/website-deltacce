import React from 'react';
import DataraLayout from '../components/DataraLayout';
import SectionHeading from '../components/SectionHeading';
import { EventCardsContainer } from '../integration';

export default function DataraEvents() {
  return (
    <DataraLayout>
      <section className="mx-auto max-w-7xl px-4 sm:px-6 py-16">
        <SectionHeading
          as="h1"
          eyebrow="Programme"
          title="DATARA '27 Events"
          subtitle="Explore all published DATARA '27 flagship programmes, competitions, and events."
        />

        <div data-testid="datara-events-grid" className="mt-10 datara-events-grid">
          <EventCardsContainer />
        </div>
      </section>
    </DataraLayout>
  );
}
