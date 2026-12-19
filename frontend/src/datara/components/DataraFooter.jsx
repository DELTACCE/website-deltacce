import React from 'react';
import { Link } from 'react-router-dom';
import { ExternalLink } from 'lucide-react';
import { DATARA_META } from '../data/events';
import { FACULTY_COORDINATORS, STUDENT_COORDINATORS } from '../data/team';
import dataraWordmark from '../assets/datara-wordmark.webp';

const FOOT_LINKS = [
  { label: 'Home', to: '/datara' },
  { label: 'About', to: '/datara/about' },
  { label: 'Events', to: '/datara/events' },
  { label: 'Schedule', to: '/datara/schedule' },
  { label: 'Team', to: '/datara/team' },
  { label: 'Partners', to: '/datara/partners' },
  { label: 'Contact', to: '/datara/contact' },
];

/**
 * DATARA '27 "Expedition" footer: ink station sign-off with the wordmark on a paper plate.
 */
export default function DataraFooter() {
  return (
    <footer className="relative z-10 bg-[#170C2B] pb-8 pt-[clamp(48px,6vw,84px)] text-[#CFC3E2]">
      <div className="mx-auto w-full max-w-[1336px] px-[clamp(20px,4vw,48px)]">
        <div className="grid gap-[clamp(24px,4vw,64px)] lg:grid-cols-[5fr_3fr_4fr]">
          {/* Organising Identity */}
          <div>
            <span className="inline-block rounded-[20px] bg-[#F3E8CF] px-[18px] py-3.5">
              <img
                src={dataraWordmark}
                alt="DATARA ’27"
                width="157"
                height="50"
                loading="lazy"
                decoding="async"
                className="block h-[50px] w-auto"
              />
            </span>
            <p className="mt-[18px] max-w-[42ch] text-[15px] leading-relaxed">
              Organised by <strong className="text-[#FFE02E]">DELTA</strong>, the Data Oriented Thinkers’ Association.{' '}
              {DATARA_META.department}, {DATARA_META.college}.
            </p>
            <div className="mt-4 flex flex-wrap gap-3">
              <a
                href={DATARA_META.hacknskyUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="datara-mono-label inline-flex items-center gap-1.5 rounded-full bg-[#A4E22B] px-3.5 py-1.5 text-xs uppercase tracking-wider text-[#170C2B] transition-transform hover:-translate-y-0.5"
              >
                hacknsky.in
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
              <a
                href={DATARA_META.deltaUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="datara-mono-label inline-flex items-center gap-1.5 rounded-full border border-[#F3E8CF]/60 px-3.5 py-1.5 text-xs uppercase tracking-wider text-[#F3E8CF] transition-transform hover:-translate-y-0.5"
              >
                delta.in
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
            </div>
          </div>

          {/* Navigation Links */}
          <div>
            <h4 className="datara-mono-label mb-3.5 text-xs uppercase tracking-[0.16em] !font-medium text-[#A4E22B]">
              Explore DATARA
            </h4>
            <ul className="grid grid-cols-2 gap-2 text-sm lg:grid-cols-1">
              {FOOT_LINKS.map((l) => (
                <li key={l.to}>
                  <Link to={l.to} className="text-[#F3E8CF] underline-offset-4 hover:underline">
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Coordinators */}
          <div className="space-y-5">
            <div>
              <h4 className="datara-mono-label mb-2.5 text-xs uppercase tracking-[0.16em] !font-medium text-[#A4E22B]">
                Faculty Coordinators
              </h4>
              <ul className="space-y-1.5 text-sm">
                {FACULTY_COORDINATORS.map((person) => (
                  <li key={person.name}>
                    <span className="font-semibold text-[#F3E8CF]">{person.name}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <h4 className="datara-mono-label mb-2.5 text-xs uppercase tracking-[0.16em] !font-medium text-[#A4E22B]">
                Student Coordinators
              </h4>
              <ul className="space-y-1.5 text-sm">
                {STUDENT_COORDINATORS.map((person) => (
                  <li key={person.name}>
                    <span className="font-semibold text-[#F3E8CF]">{person.name}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>

        <div className="datara-mono-label mt-[clamp(32px,5vw,56px)] flex flex-col flex-wrap items-start justify-between gap-3 border-t border-white/15 pt-5 text-xs tracking-[0.06em] sm:flex-row sm:items-center">
          <p>© 2026–2027 DATARA ’27 · Data Oriented Thinkers’ Association (DELTA)</p>
          <p className="uppercase text-[#FFE02E]">Department Day · DISHA ’27 · Pro Show · HACKnSKY</p>
        </div>
      </div>
    </footer>
  );
}
