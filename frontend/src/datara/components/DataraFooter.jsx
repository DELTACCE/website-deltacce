import React from 'react';
import { Link } from 'react-router-dom';
import { ExternalLink } from 'lucide-react';
import { DATARA_META } from '../data/events';
import { FACULTY_COORDINATORS, STUDENT_COORDINATORS } from '../data/team';

/**
 * Independent DATARA '27 Footer.
 * Mirrors the brochure's purple footer block with verified organising details & coordinators.
 */
export default function DataraFooter() {
  return (
    <footer className="border-t-[3px] border-[#14091E] bg-[#5B1E84] text-white">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 py-12">
        <div className="grid gap-10 lg:grid-cols-12">
          {/* Organising Identity */}
          <div className="lg:col-span-5 space-y-4">
            <div className="inline-block border-2 border-[#14091E] bg-[#E61C7A] px-3 py-1 text-xs font-extrabold uppercase tracking-widest text-white shadow-[3px_3px_0_#F5E11B]">
              DATARA ’27 · 14 DEC 2026 – 23 JAN 2027
            </div>
            <h3 className="datara-display text-2xl sm:text-3xl font-extrabold text-white">
              BUILD. RISE. <span className="text-[#F5E11B]">REACH BEYOND.</span>
            </h3>
            <div className="space-y-1 text-sm text-white/90">
              <p className="font-bold text-[#F5E11B]">Organised by DELTA</p>
              <p>Data Oriented Thinkers’ Association</p>
              <p>{DATARA_META.department}</p>
              <p>{DATARA_META.college}</p>
            </div>
            <div className="flex flex-wrap gap-3 pt-2">
              <a
                href={DATARA_META.hacknskyUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="datara-mono-label inline-flex items-center gap-1.5 border-2 border-[#14091E] bg-[#F5E11B] px-3 py-1.5 text-xs font-extrabold uppercase text-[#14091E] shadow-[3px_3px_0_#14091E] hover:-translate-y-0.5 transition-transform"
              >
                hacknsky.in
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
              <a
                href={DATARA_META.deltaUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="datara-mono-label inline-flex items-center gap-1.5 border-2 border-[#14091E] bg-white px-3 py-1.5 text-xs font-extrabold uppercase text-[#14091E] shadow-[3px_3px_0_#14091E] hover:-translate-y-0.5 transition-transform"
              >
                delta.in
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>
          </div>

          {/* Navigation Links */}
          <div className="lg:col-span-3">
            <h4 className="datara-mono-label text-xs font-extrabold uppercase tracking-[0.2em] text-[#F5E11B] mb-4">
              Explore DATARA
            </h4>
            <ul className="grid grid-cols-2 lg:grid-cols-1 gap-2 text-sm font-semibold">
              <li><Link to="/datara" className="hover:text-[#F5E11B]">Home</Link></li>
              <li><Link to="/datara/about" className="hover:text-[#F5E11B]">About</Link></li>
              <li><Link to="/datara/events" className="hover:text-[#F5E11B]">Events</Link></li>
              <li><Link to="/datara/schedule" className="hover:text-[#F5E11B]">Schedule</Link></li>
              <li><Link to="/datara/team" className="hover:text-[#F5E11B]">Team</Link></li>
              <li><Link to="/datara/partners" className="hover:text-[#F5E11B]">Partners</Link></li>
              <li><Link to="/datara/contact" className="hover:text-[#F5E11B]">Contact</Link></li>
            </ul>
          </div>

          {/* Verified Brochure Coordinators */}
          <div className="lg:col-span-4 space-y-5">
            <div>
              <h4 className="datara-mono-label text-xs font-extrabold uppercase tracking-[0.2em] text-[#F5E11B] mb-2.5">
                Faculty Coordinators
              </h4>
              <ul className="space-y-1.5 text-sm">
                {FACULTY_COORDINATORS.map((person) => (
                  <li key={person.name}>
                    <span className="font-semibold">{person.name}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <h4 className="datara-mono-label text-xs font-extrabold uppercase tracking-[0.2em] text-[#F5E11B] mb-2.5">
                Student Coordinators
              </h4>
              <ul className="space-y-1.5 text-sm">
                {STUDENT_COORDINATORS.map((person) => (
                  <li key={person.name}>
                    <span className="font-semibold">{person.name}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>

        <div className="mt-10 border-t border-white/20 pt-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-white/80">
          <p>© 2026–2027 DATARA ’27 · Data Oriented Thinkers’ Association (DELTA)</p>
          <p className="datara-mono-label uppercase tracking-wider text-[#F5E11B]">
            Department Day · DISHA ’27 · Pro Show · HACKnSKY
          </p>
        </div>
      </div>
    </footer>
  );
}
