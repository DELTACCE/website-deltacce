import React from 'react';
import { ExternalLink, Mail, MapPin, Phone } from 'lucide-react';
import DataraLayout from '../components/DataraLayout';
import SectionHeading from '../components/SectionHeading';
import { ContactFormContainer, SponsorshipFormContainer } from '../integration';
import { DATARA_META } from '../data/events';
import { FACULTY_COORDINATORS, STUDENT_COORDINATORS } from '../data/team';

export default function DataraContact() {
  return (
    <DataraLayout>
      {/* Hero */}
      <section className="datara-bg-violet border-b-[3px] border-[#14091E] text-white">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 py-14 sm:py-16">
          <SectionHeading as="h1"
            dark
            eyebrow="Get in Touch"
            title="Contact & Sponsorships"
            subtitle={`${DATARA_META.organiser} · ${DATARA_META.department} · ${DATARA_META.college}.`}
          />
        </div>
      </section>

      <section className="bg-[#FFFDF7] py-14 sm:py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 space-y-12">
          {/* Location & Official Channels */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="datara-card bg-white p-6 flex items-start gap-4">
              <Mail className="h-5 w-5 text-[#E61C7A] shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <h2 className="datara-display text-base font-extrabold text-[#5B1E84]">Official Email</h2>
                <a href="mailto:delta@cce.edu.in" className="text-sm font-semibold text-[#14091E] underline">
                  delta@cce.edu.in
                </a>
              </div>
            </div>

            <div className="datara-card bg-white p-6 flex items-start gap-4">
              <MapPin className="h-5 w-5 text-[#E61C7A] shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <h2 className="datara-display text-base font-extrabold text-[#5B1E84]">Venue &amp; Department</h2>
                <p className="text-sm text-[#574864]">
                  {DATARA_META.department}, {DATARA_META.college}
                </p>
              </div>
            </div>

            <div className="datara-card bg-white p-6 space-y-2">
              <h2 className="datara-display text-base font-extrabold text-[#5B1E84]">Official Portals</h2>
              <div className="flex flex-wrap gap-2">
                <a
                  href={DATARA_META.hacknskyUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="datara-mono-label inline-flex items-center gap-1 border border-[#14091E] bg-[#F5E11B] px-2.5 py-1 text-xs font-extrabold uppercase text-[#14091E]"
                >
                  hacknsky.in <ExternalLink className="h-3 w-3" />
                </a>
                <a
                  href={DATARA_META.deltaUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="datara-mono-label inline-flex items-center gap-1 border border-[#14091E] bg-[#5B1E84] px-2.5 py-1 text-xs font-extrabold uppercase text-white"
                >
                  delta.in <ExternalLink className="h-3 w-3" />
                </a>
              </div>
            </div>
          </div>

          {/* Brochure Coordinator Directory */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="datara-card bg-white p-6 space-y-3">
              <h2 className="datara-display text-lg font-extrabold text-[#5B1E84]">
                Faculty Coordinators
              </h2>
              <ul className="space-y-2 text-sm">
                {FACULTY_COORDINATORS.map((p) => (
                  <li key={p.name} className="flex items-center justify-between gap-2 border-b border-[#14091E]/10 pb-2 last:border-b-0 last:pb-0">
                    <span className="font-bold text-[#14091E]">{p.name}</span>
                    <a
                      href={`tel:${p.phone.replace(/\s+/g, '')}`}
                      className="inline-flex items-center gap-1 font-semibold text-[#E61C7A] hover:underline"
                    >
                      <Phone className="h-3.5 w-3.5" />
                      {p.phone}
                    </a>
                  </li>
                ))}
              </ul>
            </div>

            <div className="datara-card bg-white p-6 space-y-3">
              <h2 className="datara-display text-lg font-extrabold text-[#5B1E84]">
                Student Coordinators
              </h2>
              <ul className="space-y-2 text-sm">
                {STUDENT_COORDINATORS.map((p) => (
                  <li key={p.name} className="flex items-center justify-between gap-2 border-b border-[#14091E]/10 pb-2 last:border-b-0 last:pb-0">
                    <span className="font-bold text-[#14091E]">{p.name}</span>
                    <a
                      href={`tel:${p.phone.replace(/\s+/g, '')}`}
                      className="inline-flex items-center gap-1 font-semibold text-[#E61C7A] hover:underline"
                    >
                      <Phone className="h-3.5 w-3.5" />
                      {p.phone}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* Forms */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-10">
            <div className="datara-card bg-white p-7">
              <h2 className="datara-display text-2xl font-extrabold text-[#5B1E84] mb-5">
                General Enquiry
              </h2>
              <ContactFormContainer />
            </div>

            <div className="datara-card bg-white p-7">
              <h2 className="datara-display text-2xl font-extrabold text-[#E61C7A] mb-5">
                Sponsorship &amp; Partnership Enquiry
              </h2>
              <SponsorshipFormContainer />
            </div>
          </div>
        </div>
      </section>
    </DataraLayout>
  );
}
