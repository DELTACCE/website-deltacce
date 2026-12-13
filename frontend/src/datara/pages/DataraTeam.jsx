import React from 'react';
import { Phone, Building2, Users, GraduationCap } from 'lucide-react';
import DataraLayout from '../components/DataraLayout';
import SectionHeading from '../components/SectionHeading';
import PrimaryButton from '../components/PrimaryButton';
import {
  FACULTY_COORDINATORS,
  ORGANISING_BODY,
  STUDENT_COORDINATORS,
} from '../data/team';

export default function DataraTeam() {
  return (
    <DataraLayout>
      {/* Page Hero */}
      <section className="datara-bg-violet border-b-[3px] border-[#14091E] text-white">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 py-14 sm:py-16">
          <SectionHeading as="h1"
            dark
            eyebrow="Organising Committee"
            title="The Team Behind DATARA ’27"
            subtitle="Organised by DELTA (Data Oriented Thinkers’ Association), Department of Computer Science and Engineering (Data Science), Christ College of Engineering (Autonomous), Irinjalakuda."
          />
        </div>
      </section>

      {/* Organising Institution & Association */}
      <section className="datara-bg-yellow border-b-[3px] border-[#14091E] text-[#14091E]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 py-12">
          <div className="datara-card bg-white p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-2 text-xs font-extrabold uppercase tracking-[0.18em] text-[#E61C7A]">
                <Building2 className="h-4 w-4" />
                Organising Body
              </div>
              <h2 className="datara-display text-2xl sm:text-3xl font-extrabold text-[#5B1E84]">
                {ORGANISING_BODY.association}
              </h2>
              <p className="text-sm sm:text-base font-semibold text-[#14091E]">
                {ORGANISING_BODY.department}
              </p>
              <p className="text-sm text-[#574864]">{ORGANISING_BODY.institution}</p>
            </div>
            <PrimaryButton to="/datara/contact">Reach Out to Us</PrimaryButton>
          </div>
        </div>
      </section>

      {/* Faculty & Student Coordinators */}
      <section className="bg-[#FFFDF7] py-14 sm:py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 space-y-12">
          {/* Faculty Coordinators */}
          <div className="space-y-6">
            <div className="flex items-center gap-3">
              <span className="inline-flex h-10 w-10 items-center justify-center border-2 border-[#14091E] bg-[#E61C7A] text-white shadow-[3px_3px_0_#14091E]">
                <GraduationCap className="h-5 w-5" />
              </span>
              <h2 className="datara-display text-2xl sm:text-3xl font-extrabold text-[#14091E]">
                Faculty Coordinators
              </h2>
            </div>

            <div className="grid gap-6 sm:grid-cols-2">
              {FACULTY_COORDINATORS.map((member) => (
                <div key={member.name} className="datara-card bg-white p-6 flex items-center justify-between gap-4">
                  <div>
                    <span className="datara-mono-label inline-block border border-[#14091E] bg-[#F5E11B] px-2.5 py-0.5 text-[11px] font-extrabold uppercase tracking-wider text-[#14091E] mb-2">
                      {member.role}
                    </span>
                    <h3 className="datara-display text-xl font-extrabold text-[#5B1E84]">
                      {member.name}
                    </h3>
                  </div>
                  <a
                    href={`tel:${member.phone.replace(/\s+/g, '')}`}
                    className="datara-mono-label inline-flex items-center gap-2 border-2 border-[#14091E] bg-[#5B1E84] px-4 py-2 text-xs font-extrabold text-white shadow-[3px_3px_0_#14091E] hover:bg-[#E61C7A] transition-colors shrink-0"
                  >
                    <Phone className="h-3.5 w-3.5" />
                    {member.phone}
                  </a>
                </div>
              ))}
            </div>
          </div>

          {/* Student Coordinators */}
          <div className="space-y-6">
            <div className="flex items-center gap-3">
              <span className="inline-flex h-10 w-10 items-center justify-center border-2 border-[#14091E] bg-[#5B1E84] text-[#F5E11B] shadow-[3px_3px_0_#14091E]">
                <Users className="h-5 w-5" />
              </span>
              <h2 className="datara-display text-2xl sm:text-3xl font-extrabold text-[#14091E]">
                Student Coordinators
              </h2>
            </div>

            <div className="grid gap-6 sm:grid-cols-2">
              {STUDENT_COORDINATORS.map((member) => (
                <div key={member.name} className="datara-card bg-white p-6 flex items-center justify-between gap-4">
                  <div>
                    <span className="datara-mono-label inline-block border border-[#14091E] bg-[#9AC21E] px-2.5 py-0.5 text-[11px] font-extrabold uppercase tracking-wider text-[#14091E] mb-2">
                      {member.role}
                    </span>
                    <h3 className="datara-display text-xl font-extrabold text-[#14091E]">
                      {member.name}
                    </h3>
                  </div>
                  <a
                    href={`tel:${member.phone.replace(/\s+/g, '')}`}
                    className="datara-mono-label inline-flex items-center gap-2 border-2 border-[#14091E] bg-[#F5E11B] px-4 py-2 text-xs font-extrabold text-[#14091E] shadow-[3px_3px_0_#14091E] hover:bg-[#E61C7A] hover:text-white transition-colors shrink-0"
                  >
                    <Phone className="h-3.5 w-3.5" />
                    {member.phone}
                  </a>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>
    </DataraLayout>
  );
}
