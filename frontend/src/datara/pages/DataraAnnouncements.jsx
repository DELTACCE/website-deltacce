import React from 'react';
import DataraLayout from '../components/DataraLayout';
import SectionHeading from '../components/SectionHeading';
import { AnnouncementsContainer } from '../integration';

export default function DataraAnnouncements() {
  return (
    <DataraLayout>
      <section className="mx-auto max-w-5xl px-4 sm:px-6 py-16 space-y-10">
        <SectionHeading as="h1"
          eyebrow="Notices"
          title="Announcements"
          subtitle="Official updates and notices from the DATARA '27 organising team."
        />

        <AnnouncementsContainer />
      </section>
    </DataraLayout>
  );
}
