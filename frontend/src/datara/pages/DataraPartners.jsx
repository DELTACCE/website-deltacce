import React from 'react';
import DataraLayout from '../components/DataraLayout';
import SectionHeading from '../components/SectionHeading';
import { PartnersContainer } from '../integration';

export default function DataraPartners() {
  return (
    <DataraLayout>
      <section className="mx-auto max-w-6xl px-4 sm:px-6 py-16 space-y-10">
        <SectionHeading as="h1"
          eyebrow="Collaborations"
          title="Partners & Sponsors"
          subtitle="Approved sponsors, strategic collaborations, and institutional partners."
        />

        <PartnersContainer />
      </section>
    </DataraLayout>
  );
}
