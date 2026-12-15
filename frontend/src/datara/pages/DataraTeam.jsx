import React from 'react';
import { Building2, Users, GraduationCap } from 'lucide-react';
import SectionHeading from '../components/SectionHeading';
import PrimaryButton from '../components/PrimaryButton';
import DataraFluidLayout from '../components/motion/DataraFluidLayout';
import {
  HeroItem,
  HeroStagger,
  RevealSection,
  StaggerGroup,
  StaggerItem,
} from '../components/motion/MotionPrimitives';
import {
  FACULTY_COORDINATORS,
  ORGANISING_BODY,
  STUDENT_COORDINATORS,
} from '../data/team';

export default function DataraTeam() {
  return (
    <DataraFluidLayout>
      {/* Page Hero */}
      <section className="relative datara-fluid-hero-surface text-white">
        <HeroStagger className="relative z-10 mx-auto max-w-7xl px-4 sm:px-6 py-16 sm:py-22">
          <HeroItem>
            <SectionHeading
              as="h1"
              dark
              eyebrow="Organising Committee"
              title="The Team Behind DATARA ’27"
              subtitle="Organised by DELTA (Data Oriented Thinkers’ Association), Department of Computer Science and Engineering (Data Science), Christ College of Engineering (Autonomous), Irinjalakuda."
            />
          </HeroItem>
        </HeroStagger>
      </section>

      {/* Organising Institution & Association */}
      <section className="relative datara-fluid-band-plum text-white">
        <RevealSection className="relative z-10 mx-auto max-w-7xl px-4 sm:px-6 py-12">
          <div className="datara-living-card datara-living-card--magenta p-7 sm:p-9 flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-2 text-xs font-extrabold uppercase tracking-[0.18em] text-[#FF7EC0]">
                <Building2 className="h-4 w-4" />
                Organising Body
              </div>
              <h2 className="datara-display text-2xl sm:text-3xl font-extrabold text-[#F5E11B]">
                {ORGANISING_BODY.association}
              </h2>
              <p className="text-sm sm:text-base font-semibold text-white">
                {ORGANISING_BODY.department}
              </p>
              <p className="text-sm text-white/75">{ORGANISING_BODY.institution}</p>
            </div>
            <PrimaryButton to="/datara/contact">Reach Out to Us</PrimaryButton>
          </div>
        </RevealSection>
      </section>

      {/* Faculty & Student Coordinators */}
      <section className="relative datara-fluid-band-dusk py-16 sm:py-20 text-white">
        <RevealSection className="relative z-10 mx-auto max-w-7xl px-4 sm:px-6 space-y-12">
          {/* Faculty Coordinators */}
          <div className="space-y-6">
            <div className="flex items-center gap-3">
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[#E61C7A]/45 bg-[#E61C7A]/20 text-[#FF88C6]">
                <GraduationCap className="h-5 w-5" />
              </span>
              <h2 className="datara-display text-2xl sm:text-3xl font-extrabold text-white">
                Faculty Coordinators
              </h2>
            </div>

            <StaggerGroup className="grid gap-6 sm:grid-cols-2">
              {FACULTY_COORDINATORS.map((member) => (
                <StaggerItem key={member.name}>
                  <div className="datara-living-card p-6">
                    <div>
                      <span className="datara-mono-label inline-block rounded-md border border-[#F5E11B]/35 bg-[#F5E11B]/10 px-2.5 py-0.5 text-[11px] font-extrabold uppercase tracking-wider text-[#F5E11B] mb-2.5">
                        {member.role}
                      </span>
                      <h3 className="datara-display text-xl font-extrabold text-white">
                        {member.name}
                      </h3>
                    </div>
                  </div>
                </StaggerItem>
              ))}
            </StaggerGroup>
          </div>

          {/* Student Coordinators */}
          <div className="space-y-6">
            <div className="flex items-center gap-3">
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[#F5E11B]/40 bg-[#F5E11B]/15 text-[#F5E11B]">
                <Users className="h-5 w-5" />
              </span>
              <h2 className="datara-display text-2xl sm:text-3xl font-extrabold text-white">
                Student Coordinators
              </h2>
            </div>

            <StaggerGroup className="grid gap-6 sm:grid-cols-2">
              {STUDENT_COORDINATORS.map((member) => (
                <StaggerItem key={member.name}>
                  <div className="datara-living-card p-6">
                    <div>
                      <span className="datara-mono-label inline-block rounded-md border border-[#9AC21E]/40 bg-[#9AC21E]/15 px-2.5 py-0.5 text-[11px] font-extrabold uppercase tracking-wider text-[#C6F248] mb-2.5">
                        {member.role}
                      </span>
                      <h3 className="datara-display text-xl font-extrabold text-white">
                        {member.name}
                      </h3>
                    </div>
                  </div>
                </StaggerItem>
              ))}
            </StaggerGroup>
          </div>
        </RevealSection>
      </section>
    </DataraFluidLayout>
  );
}
