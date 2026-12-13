import React from 'react';
import { ExternalLink, ClipboardList, Calendar, AlertCircle } from 'lucide-react';
import DataraLayout from '../components/DataraLayout';
import SectionHeading from '../components/SectionHeading';
import PrimaryButton from '../components/PrimaryButton';
import SecondaryButton from '../components/SecondaryButton';
import StatusBadge from '../components/StatusBadge';
import { FEATURED_EVENTS, HACKNSKY_INFO } from '../data/events';

export default function DataraRegistration() {
  return (
    <DataraLayout>
      {/* Hero */}
      <section className="datara-bg-violet border-b-[3px] border-[#14091E] text-white">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 py-14 sm:py-16">
          <SectionHeading as="h1"
            dark
            eyebrow="Participation & Passes"
            title="DATARA ’27 Registration"
            subtitle="Register for HACKnSKY on the official hackathon portal or check registration status for Main Day and Technical Pre-Events."
          />
        </div>
      </section>

      {/* HACKnSKY Official Registration */}
      <section className="datara-bg-yellow border-b-[3px] border-[#14091E] text-[#14091E]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 py-12">
          <div className="datara-card bg-white p-6 sm:p-10">
            <div className="grid gap-8 lg:grid-cols-12 lg:items-center">
              <div className="lg:col-span-8 space-y-3">
                <div className="flex flex-wrap items-center gap-2">
                  <StatusBadge status="Flagship" />
                  <span className="datara-mono-label text-xs font-extrabold uppercase tracking-wider text-[#E61C7A]">
                    {HACKNSKY_INFO.dates} · {HACKNSKY_INFO.destinations}
                  </span>
                </div>
                <h2 className="datara-display text-3xl sm:text-4xl font-extrabold text-[#5B1E84]">
                  {HACKNSKY_INFO.title} — {HACKNSKY_INFO.tagline}
                </h2>
                <p className="text-sm sm:text-base text-[#14091E]/85">
                  {HACKNSKY_INFO.description} {HACKNSKY_INFO.prizePool} · {HACKNSKY_INFO.meta}.
                </p>
              </div>
              <div className="lg:col-span-4 flex flex-wrap lg:justify-end gap-3">
                <PrimaryButton
                  href={HACKNSKY_INFO.externalUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Open hacknsky.in
                  <ExternalLink className="h-4 w-4" />
                </PrimaryButton>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Event-wise Registration Status */}
      <section className="bg-[#FFFDF7] py-14 sm:py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 space-y-8">
          <div className="flex items-center gap-3">
            <span className="inline-flex h-10 w-10 items-center justify-center border-2 border-[#14091E] bg-[#E61C7A] text-white shadow-[3px_3px_0_#14091E]">
              <ClipboardList className="h-5 w-5" />
            </span>
            <h2 className="datara-display text-2xl sm:text-3xl font-extrabold text-[#14091E]">
              Main Day &amp; Pre-Events Registration
            </h2>
          </div>

          <div className="grid gap-6 md:grid-cols-2">
            {FEATURED_EVENTS.map((event) => (
              <div key={event.id} className="datara-card bg-white p-6 flex flex-col justify-between gap-4">
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="datara-mono-label text-xs font-extrabold uppercase tracking-wider text-[#E61C7A]">
                      {event.category}
                    </span>
                    <StatusBadge status={event.registrationUrl ? 'Live' : 'To Be Announced'} />
                  </div>
                  <h3 className="datara-display text-xl font-extrabold text-[#5B1E84]">
                    {event.title}
                  </h3>
                  <p className="text-sm text-[#574864]">{event.summary}</p>
                  <div className="flex items-center gap-2 pt-1 text-xs font-bold text-[#14091E]">
                    <Calendar className="h-3.5 w-3.5 text-[#E61C7A]" />
                    <span>{event.date}</span>
                    {event.time && <span>· {event.time}</span>}
                  </div>
                </div>

                <div className="pt-3 border-t-2 border-[#14091E]/10 flex flex-wrap items-center justify-between gap-3">
                  {event.registrationUrl ? (
                    <PrimaryButton
                      href={event.registrationUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      Register Now
                      <ExternalLink className="h-4 w-4" />
                    </PrimaryButton>
                  ) : (
                    <span className="datara-mono-label inline-flex items-center gap-1.5 text-xs font-bold uppercase text-[#574864]">
                      <AlertCircle className="h-4 w-4 text-[#F26D1F]" />
                      Registration link To Be Announced
                    </span>
                  )}
                  <SecondaryButton to={event.route}>Event Details</SecondaryButton>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
    </DataraLayout>
  );
}
