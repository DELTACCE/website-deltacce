import React from 'react';
import { ExternalLink, Mail, MapPin } from 'lucide-react';
import SectionHeading from '../components/SectionHeading';
import { ContactFormContainer, SponsorshipFormContainer } from '../integration';
import DataraFluidLayout from '../components/motion/DataraFluidLayout';
import {
  HeroItem,
  HeroStagger,
  RevealSection,
} from '../components/motion/MotionPrimitives';
import { DATARA_META } from '../data/events';
import { FACULTY_COORDINATORS, STUDENT_COORDINATORS } from '../data/team';

export default function DataraContact() {
  return (
    <DataraFluidLayout>
      {/* Hero */}
      <section className="relative datara-fluid-hero-surface text-white">
        <HeroStagger className="relative z-10 mx-auto max-w-7xl px-4 sm:px-6 py-16 sm:py-22">
          <HeroItem>
            <SectionHeading
              as="h1"
              dark
              eyebrow="Get in Touch"
              title="Contact & Sponsorships"
              subtitle={`${DATARA_META.organiser} · ${DATARA_META.department} · ${DATARA_META.college}.`}
            />
          </HeroItem>
        </HeroStagger>
      </section>

      <section className="relative datara-fluid-band-open py-16 sm:py-20">
        <RevealSection className="relative z-10 mx-auto max-w-7xl px-4 sm:px-6 space-y-12">
          {/* Location & Official Channels */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 text-white">
            <div className="datara-living-card p-6 flex items-start gap-4">
              <Mail className="h-5 w-5 text-[#FF6FB0] shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <h2 className="datara-display text-base font-extrabold text-[#FFE02E]">Official Email</h2>
                <a href="mailto:delta@cce.edu.in" className="text-sm font-semibold text-white/90 underline">
                  delta@cce.edu.in
                </a>
              </div>
            </div>

            <div className="datara-living-card p-6 flex items-start gap-4">
              <MapPin className="h-5 w-5 text-[#FF6FB0] shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <h2 className="datara-display text-base font-extrabold text-[#FFE02E]">Venue &amp; Department</h2>
                <p className="text-sm text-white/80">
                  {DATARA_META.department}, {DATARA_META.college}
                </p>
              </div>
            </div>

            <div className="datara-living-card p-6 space-y-2.5">
              <h2 className="datara-display text-base font-extrabold text-[#FFE02E]">Official Portals</h2>
              <div className="flex flex-wrap gap-2">
                <a
                  href={DATARA_META.hacknskyUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="datara-mono-label inline-flex items-center gap-1 rounded-md border border-[#FFE02E]/45 bg-[#FFE02E]/15 px-3 py-1 text-xs font-extrabold uppercase text-[#FFE02E]"
                >
                  hacknsky.in <ExternalLink className="h-3 w-3" />
                </a>
                <a
                  href={DATARA_META.deltaUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="datara-mono-label inline-flex items-center gap-1 rounded-md border border-white/20 bg-white/10 px-3 py-1 text-xs font-extrabold uppercase text-white"
                >
                  delta.in <ExternalLink className="h-3 w-3" />
                </a>
              </div>
            </div>
          </div>

          {/* Brochure Coordinator Directory */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-white">
            <div className="datara-living-card p-6 space-y-3">
              <h2 className="datara-display text-lg font-extrabold text-[#FFE02E]">
                Faculty Coordinators
              </h2>
              <ul className="space-y-2 text-sm">
                {FACULTY_COORDINATORS.map((p) => (
                  <li key={p.name} className="border-b border-white/10 pb-2 last:border-b-0 last:pb-0">
                    <span className="font-bold text-white/95">{p.name}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="datara-living-card p-6 space-y-3">
              <h2 className="datara-display text-lg font-extrabold text-[#FFE02E]">
                Student Coordinators
              </h2>
              <ul className="space-y-2 text-sm">
                {STUDENT_COORDINATORS.map((p) => (
                  <li key={p.name} className="border-b border-white/10 pb-2 last:border-b-0 last:pb-0">
                    <span className="font-bold text-white/95">{p.name}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* Forms preserved over clean elevated light form panels for crisp input legibility */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-10 text-[#170C2B]">
            <div className="rounded-2xl border border-white/20 bg-white/95 p-7 shadow-[0_24px_56px_-18px_rgba(6,1,14,0.8)]">
              <h2 className="datara-display text-2xl font-extrabold text-[#5E1A93] mb-5">
                General Enquiry
              </h2>
              <ContactFormContainer />
            </div>

            <div className="rounded-2xl border border-white/20 bg-white/95 p-7 shadow-[0_24px_56px_-18px_rgba(6,1,14,0.8)]">
              <h2 className="datara-display text-2xl font-extrabold text-[#E6177C] mb-5">
                Sponsorship &amp; Partnership Enquiry
              </h2>
              <SponsorshipFormContainer />
            </div>
          </div>
        </RevealSection>
      </section>
    </DataraFluidLayout>
  );
}
