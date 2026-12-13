import React from 'react';
import DataraLayout from '../components/DataraLayout';
import SectionHeading from '../components/SectionHeading';
import EmptyState from '../components/EmptyState';
import { PRE_EVENTS_LIST } from '../data/events';

export default function TechnicalPreEvents() {
  return (
    <DataraLayout>
      <section className="mx-auto max-w-6xl px-4 sm:px-6 py-16 space-y-10">
        <SectionHeading as="h1"
          eyebrow="15 December 2026 onwards"
          title="Technical Pre-events"
          subtitle="Technical competitions, collaborative challenges and innovation-driven pre-events leading up to DATARA '27 Main Day."
        />

        {PRE_EVENTS_LIST.length === 0 ? (
          <EmptyState
            title="Individual Pre-events: TBD"
            description="Event titles, dates, venues, eligibility, and official registration links will be published here as they are confirmed."
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {PRE_EVENTS_LIST.map((item) => (
              <article
                key={item.id}
                className="rounded-2xl border border-[#48116D]/15 bg-white p-6 space-y-3"
              >
                <h2 className="datara-heading text-xl font-bold text-[#171717]">{item.title}</h2>
                <p className="text-sm text-[#171717]/75">{item.description}</p>
                <div className="text-xs text-[#171717]/70 space-y-1">
                  <div>Date: {item.date || 'TBD'}</div>
                  <div>Venue: {item.venue || 'TBD'}</div>
                  <div>Eligibility: {item.eligibility || 'TBD'}</div>
                </div>
                {item.registrationUrl && (
                  <a
                    href={item.registrationUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-block mt-2 text-sm font-semibold text-[#D81B81] underline"
                  >
                    Register
                  </a>
                )}
              </article>
            ))}
          </div>
        )}
      </section>
    </DataraLayout>
  );
}
