import React from 'react';
import DataraLayout from '../components/DataraLayout';
import SectionHeading from '../components/SectionHeading';
import { ScheduleContainer } from '../integration';

export default function DataraSchedule() {
  return (
    <DataraLayout>
      <section className="mx-auto max-w-5xl px-4 sm:px-6 py-16 space-y-10">
        <SectionHeading as="h1"
          eyebrow="Timeline (Asia/Kolkata)"
          title="Event Schedule"
          subtitle="Chronological schedule of confirmed DATARA '27 sessions."
        />
        <ScheduleContainer />
      </section>
    </DataraLayout>
  );
}
