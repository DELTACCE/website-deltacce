import React from 'react';
import SectionHeading from '../components/SectionHeading';
import PrimaryButton from '../components/PrimaryButton';
import SecondaryButton from '../components/SecondaryButton';
import DataraFluidLayout from '../components/motion/DataraFluidLayout';
import {
  HeroItem,
  HeroStagger,
  RevealSection,
  StaggerGroup,
  StaggerItem,
} from '../components/motion/MotionPrimitives';
import { ABOUT_PILLARS, DATARA_META } from '../data/events';

export default function DataraAbout() {
  return (
    <DataraFluidLayout>
      {/* Monumental Dark-Violet About Hero */}
      <section className="relative datara-fluid-hero-surface text-white">
        <HeroStagger className="relative z-10 mx-auto max-w-7xl px-4 sm:px-6 py-16 sm:py-24 space-y-6">
          <HeroItem>
            <div className="relative inline-block">
              <div
                aria-hidden="true"
                className="datara-fluid-heading-glow pointer-events-none absolute -inset-x-8 -inset-y-4 rounded-full"
              />
              <h1 className="datara-display relative text-5xl sm:text-7xl font-extrabold lowercase tracking-tight text-white">
                about <span className="text-[#FFE02E]">us</span>
              </h1>
            </div>
          </HeroItem>
          <HeroItem>
            <div className="inline-block rounded-full border border-[#FFE02E]/35 bg-[#FFE02E]/10 px-4 py-1.5 text-xs sm:text-sm font-extrabold uppercase tracking-[0.18em] text-[#FFE02E]">
              THE PEOPLE. THE PURPOSE. THE VISION.
            </div>
          </HeroItem>
          <HeroItem>
            <p className="max-w-3xl text-base sm:text-lg text-white/85">
              {DATARA_META.tagline} - {DATARA_META.period}
            </p>
          </HeroItem>
        </HeroStagger>
      </section>

      {/* Three Sculpted Living Data Network Blocks */}
      <section className="relative datara-fluid-band-open py-16 sm:py-20 text-white">
        <RevealSection className="relative z-10 mx-auto max-w-7xl px-4 sm:px-6 space-y-8">
          <div className="datara-living-card datara-living-card--magenta p-7 sm:p-9 space-y-3">
            <h2 className="datara-display text-xl sm:text-2xl font-extrabold uppercase text-[#FFE02E]">
              Christ College of Engineering (Autonomous), Irinjalakuda
            </h2>
            <p className="text-sm sm:text-base leading-relaxed text-white/85">
              Committed to academic excellence, innovation and holistic development. Through
              experiential learning, technical initiatives and student-led programmes, the institution
              empowers future engineers to create meaningful impact.
            </p>
          </div>

          <div className="grid gap-6 md:grid-cols-2">
            <div className="datara-living-card p-7 sm:p-8 space-y-3">
              <h2 className="datara-display text-xl sm:text-2xl font-extrabold uppercase text-[#FFE02E]">
                Data Oriented Thinkers’ Association (DELTA)
              </h2>
              <p className="text-sm sm:text-base leading-relaxed text-white/85">
                DELTA is the student association of the {DATARA_META.department}, dedicated to fostering
                innovation, technical excellence, creativity and collaboration through meaningful
                learning experiences and student-led initiatives.
              </p>
            </div>

            <div className="datara-living-card p-7 sm:p-8 space-y-3">
              <h2 className="datara-display text-xl sm:text-2xl font-extrabold uppercase text-[#FF6FB0]">
                DATARA ’27
              </h2>
              <p className="text-sm sm:text-base leading-relaxed text-white/85">
                The flagship department festival organised by DELTA, bringing together technology,
                recognition, creativity and celebration. Through technical competitions, distinguished
                award ceremonies, live entertainment and an extraordinary destination hackathon, DATARA ’27
                encourages individuals to build, rise and reach beyond conventional boundaries.
              </p>
            </div>
          </div>

          {/* 3 Sculpted Pillars */}
          <StaggerGroup className="grid gap-5 sm:grid-cols-3 pt-2">
            {ABOUT_PILLARS.map((pillar) => (
              <StaggerItem key={pillar.title}>
                <div
                  style={{ borderTopColor: pillar.bg }}
                  className="datara-living-card border-t-4 p-6"
                >
                  <div
                    style={{ color: pillar.bg }}
                    className="datara-display text-2xl sm:text-3xl font-extrabold"
                  >
                    {pillar.title}
                  </div>
                  <div className="datara-mono-label mt-1.5 text-xs font-bold uppercase tracking-wider text-white/80">
                    {pillar.subtitle}
                  </div>
                </div>
              </StaggerItem>
            ))}
          </StaggerGroup>
        </RevealSection>
      </section>

      {/* CTA Transition into Footer */}
      <section className="relative datara-fluid-band-dusk py-14 text-white">
        <RevealSection className="relative z-10 mx-auto max-w-7xl px-4 sm:px-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
          <SectionHeading
            dark
            title="Meet the Organising Team"
            subtitle="Connect with the faculty and student coordinators leading DATARA ’27."
          />
          <div className="flex flex-wrap gap-3 shrink-0">
            <PrimaryButton to="/datara/team">View Team</PrimaryButton>
            <SecondaryButton to="/datara/contact">Contact Us</SecondaryButton>
          </div>
        </RevealSection>
      </section>
    </DataraFluidLayout>
  );
}
