import React from 'react';
import { Music } from 'lucide-react';
import DataraLayout from '../components/DataraLayout';
import SectionHeading from '../components/SectionHeading';
import { EventCalendarLinks, EventStatusBadge } from '../integration';
import EmptyState from '../components/EmptyState';

export default function ProShow() {
  return (
    <DataraLayout>
      <section className="mx-auto max-w-5xl px-4 sm:px-6 py-16 space-y-10">
        <div className="flex flex-wrap items-center gap-3">
          <EventStatusBadge slug="proshow" />
          <span className="text-xs font-bold uppercase tracking-wider text-[#D81B81]">
            16 January 2027 · 2:00 PM – 3:30 PM (IST)
          </span>
        </div>

        <SectionHeading as="h1"
          title="Pro Show"
          subtitle="Live musical performance celebrating creativity, entertainment and the vibrant spirit of DATARA '27."
        />

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="rounded-2xl border border-[#48116D]/15 bg-white p-5">
            <div className="text-xs font-bold uppercase tracking-wider text-[#48116D]">Artist</div>
            <div className="mt-1 font-semibold text-[#171717]">To Be Announced</div>
          </div>
          <div className="rounded-2xl border border-[#48116D]/15 bg-white p-5">
            <div className="text-xs font-bold uppercase tracking-wider text-[#48116D]">Time</div>
            <div className="mt-1 font-semibold text-[#171717]">2:00 PM – 3:30 PM (IST)</div>
          </div>
          <div className="rounded-2xl border border-[#48116D]/15 bg-white p-5">
            <div className="text-xs font-bold uppercase tracking-wider text-[#48116D]">Venue & Access</div>
            <div className="mt-1 font-semibold text-[#171717]">Christ College of Engineering</div>
          </div>
        </div>

        <EventCalendarLinks slug="proshow" />
        <EmptyState
          icon={Music}
          title="Artist Lineup & Access Details: To Be Announced"
          description="Official artist announcement and entry instructions will be published here once confirmed."
        />
      </section>
    </DataraLayout>
  );
}
