import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ExternalLink, Sparkles, Mountain } from 'lucide-react';
import { CountdownContainer, EventCardsContainer } from '../integration';
import PrimaryButton from '../components/PrimaryButton';
import SecondaryButton from '../components/SecondaryButton';
import SectionHeading from '../components/SectionHeading';
import DataraFluidLayout from '../components/motion/DataraFluidLayout';
import {
  HeroItem,
  HeroStagger,
  RevealSection,
  StaggerGroup,
  StaggerItem,
} from '../components/motion/MotionPrimitives';
import {
  ABOUT_PILLARS,
  DATARA_META,
  HACKNSKY_INFO,
  IMPORTANT_DATES,
} from '../data/events';

export default function DataraHome() {
  return (
    <DataraFluidLayout>
      {/* 1. HERO — Monumental Entry into The Living Data Network */}
      <section className="relative datara-fluid-hero-surface text-white">
        <HeroStagger className="relative z-10 mx-auto max-w-7xl px-4 sm:px-6 py-20 sm:py-28 lg:py-32">
          <div className="grid gap-12 lg:grid-cols-12 lg:items-center">
            <div className="lg:col-span-7 space-y-7">
              <HeroItem>
                <div className="inline-flex items-center gap-2.5 rounded-full border border-[#F5E11B]/30 bg-[#F5E11B]/10 px-4 py-1.5">
                  <span className="h-2 w-2 rounded-full bg-[#E61C7A]" aria-hidden="true" />
                  <span className="datara-mono-label text-xs font-bold uppercase tracking-[0.24em] text-[#F5E11B]">
                    DELTA PRESENTS
                  </span>
                </div>
              </HeroItem>

              {/* Monumental Editorial Hero Title integrated into The Living Data Network */}
              <HeroItem>
                <div className="relative">
                  <div
                    aria-hidden="true"
                    className="datara-fluid-heading-glow pointer-events-none absolute -inset-x-10 -inset-y-6 rounded-full"
                  />
                  <h1 className="datara-display relative text-6xl sm:text-7xl lg:text-[5.75rem] font-extrabold leading-[0.94] tracking-tight text-white">
                    Datara{' '}
                    <span className="bg-gradient-to-r from-[#F5E11B] via-[#FFE96B] to-[#E61C7A] bg-clip-text text-transparent">
                      ’27
                    </span>
                  </h1>
                </div>
              </HeroItem>

              <HeroItem>
                <div className="inline-flex items-center rounded-lg border border-white/15 bg-white/5 px-4 py-2 text-xs sm:text-sm font-bold uppercase tracking-[0.16em] text-white/95">
                  {DATARA_META.subtitle}
                </div>
              </HeroItem>

              <HeroItem>
                <div className="space-y-3 border-l-2 border-[#E61C7A]/70 pl-5">
                  <p className="datara-display text-xl sm:text-2xl font-extrabold tracking-wide text-[#F5E11B]">
                    {DATARA_META.tagline}
                  </p>
                  <p className="max-w-2xl text-base sm:text-lg leading-relaxed text-white/85">
                    {DATARA_META.intro}
                  </p>
                </div>
              </HeroItem>

              <HeroItem>
                <div className="flex flex-wrap gap-4 pt-2">
                  <SecondaryButton to="/datara/events">
                    Explore Flagship Events
                  </SecondaryButton>
                </div>
              </HeroItem>
            </div>

            {/* Right Telemetry Dates Module */}
            <HeroItem className="lg:col-span-5 space-y-5">
              <div className="datara-living-card datara-living-card--magenta overflow-hidden">
                <div className="grid grid-cols-2 border-b border-white/12 bg-white/5">
                  <div className="border-r border-white/12 px-4 py-3 text-center">
                    <span className="datara-mono-label text-[11px] font-extrabold uppercase tracking-[0.2em] text-[#F5E11B]">
                      Main Day
                    </span>
                  </div>
                  <div className="px-4 py-3 text-center">
                    <span className="datara-mono-label text-[11px] font-extrabold uppercase tracking-[0.2em] text-[#FF7EC0]">
                      HACKnSKY
                    </span>
                  </div>
                </div>
                <div className="grid grid-cols-2 text-white">
                  <div className="border-r border-white/12 px-4 py-6 text-center">
                    <div className="datara-display text-xl sm:text-2xl font-extrabold tracking-tight">
                      16 JAN 2027
                    </div>
                  </div>
                  <div className="px-4 py-6 text-center">
                    <div className="datara-display text-xl sm:text-2xl font-extrabold tracking-tight">
                      22, 23 JAN 2027
                    </div>
                  </div>
                </div>
                <div className="border-t border-white/12 bg-[#140524]/80 px-4 py-3 text-center">
                  <p className="datara-mono-label text-[11px] font-bold uppercase tracking-[0.16em] text-white/80">
                    Department Day · DISHA ’27 · Pro Show · HACKnSKY
                  </p>
                </div>
              </div>

              <div className="datara-living-card px-5 py-4 text-sm text-white/90">
                <p className="font-bold text-[#F5E11B]">{DATARA_META.organiser}</p>
                <p className="text-xs mt-1 text-white/75">
                  {DATARA_META.department} · {DATARA_META.college}
                </p>
              </div>
            </HeroItem>
          </div>
        </HeroStagger>
      </section>

      {/* 2. COUNTDOWN & TIMELINE — Integrated Telemetry & Connected Network Nodes */}
      <section className="relative datara-fluid-band-plum text-white">
        <RevealSection className="relative z-10 mx-auto max-w-7xl px-4 sm:px-6 py-16 sm:py-20">
          <div className="grid gap-12 lg:grid-cols-12 lg:items-start">
            {/* Left: Countdown to Main Day */}
            <div className="lg:col-span-5 space-y-5">
              <span className="datara-mono-label inline-flex items-center gap-2 rounded-full border border-[#F5E11B]/35 bg-[#F5E11B]/10 px-3.5 py-1 text-xs font-extrabold uppercase tracking-[0.18em] text-[#F5E11B]">
                Countdown · Asia/Kolkata
              </span>
              <h2 className="datara-display text-3xl sm:text-4xl font-extrabold text-white">
                Counting Down to Main Day
              </h2>
              <p className="text-sm sm:text-base text-white/80">
                16 January 2027 · Christ College of Engineering (Autonomous), Irinjalakuda.
              </p>
              <CountdownContainer />
            </div>

            {/* Right: Connected Network Milestone Track */}
            <div className="lg:col-span-7 space-y-4">
              <div className="flex items-center justify-between mb-3">
                <h3 className="datara-display text-xl sm:text-2xl font-extrabold uppercase text-white">
                  Festival Roadmap
                </h3>
                <Link
                  to="/datara/schedule"
                  className="datara-mono-label text-xs font-extrabold uppercase tracking-wider text-[#F5E11B] underline decoration-[#F5E11B]/50 decoration-2 underline-offset-4 hover:text-white"
                >
                  Full Schedule →
                </Link>
              </div>

              <StaggerGroup className="space-y-3 border-l border-[#E61C7A]/35 pl-4">
                {IMPORTANT_DATES.map((item) => (
                  <StaggerItem key={item.shortDate}>
                    <div className="datara-living-card flex flex-col sm:flex-row sm:items-center overflow-hidden">
                      <div className="sm:w-32 shrink-0 border-b sm:border-b-0 sm:border-r border-white/10 bg-[#E61C7A]/20 px-4 py-3 text-center">
                        <span className="datara-mono-label text-xs sm:text-sm font-extrabold uppercase tracking-wider text-[#FF7FC2]">
                          {item.shortDate}
                        </span>
                      </div>
                      <div className="flex flex-1 items-center justify-between gap-3 px-4 py-3">
                        <span className="datara-mono-label text-sm sm:text-base font-bold uppercase tracking-wide text-white">
                          {item.title}
                        </span>
                        <span className="datara-mono-label hidden md:inline-block text-[11px] font-bold uppercase text-[#F5E11B]/90">
                          {item.date}
                        </span>
                      </div>
                    </div>
                  </StaggerItem>
                ))}
              </StaggerGroup>
            </div>
          </div>
        </RevealSection>
      </section>

      {/* 3. HACKnSKY SPOTLIGHT — Deep Network Flagship Feature */}
      <section className="relative datara-fluid-band-deep text-white">
        <RevealSection className="relative z-10 mx-auto max-w-7xl px-4 sm:px-6 py-16 sm:py-20">
          <div className="datara-living-card datara-living-card--magenta p-7 sm:p-11">
            <div className="grid gap-8 lg:grid-cols-12 lg:items-center">
              <div className="lg:col-span-8 space-y-5">
                <div className="inline-flex items-center gap-2 rounded-full border border-[#9AC21E]/45 bg-[#9AC21E]/15 px-3.5 py-1 text-xs font-extrabold uppercase tracking-wider text-[#C5F048]">
                  <Mountain className="h-4 w-4" />
                  04 / {HACKNSKY_INFO.dates} · {HACKNSKY_INFO.tagline}
                </div>
                <h2 className="datara-display text-3xl sm:text-5xl font-extrabold text-white">
                  <span className="text-[#F5E11B]">{HACKNSKY_INFO.title}</span>
                </h2>
                <p className="text-base sm:text-lg leading-relaxed text-white/85 max-w-2xl">
                  {HACKNSKY_INFO.description}
                </p>
                <div className="flex flex-wrap gap-3 pt-1">
                  <span className="datara-mono-label rounded-md border border-[#E61C7A]/45 bg-[#E61C7A]/20 px-3.5 py-1.5 text-xs font-extrabold uppercase text-[#FF8DC8]">
                    {HACKNSKY_INFO.prizePool}
                  </span>
                  <span className="datara-mono-label rounded-md border border-white/20 bg-white/10 px-3.5 py-1.5 text-xs font-extrabold uppercase text-white">
                    {HACKNSKY_INFO.meta}
                  </span>
                  <span className="datara-mono-label rounded-md border border-[#F5E11B]/45 bg-[#F5E11B]/15 px-3.5 py-1.5 text-xs font-extrabold uppercase text-[#F5E11B]">
                    {HACKNSKY_INFO.destinations}
                  </span>
                </div>
              </div>

              <div className="lg:col-span-4 flex flex-col sm:flex-row lg:flex-col gap-3 lg:items-end">
                <PrimaryButton
                  href={HACKNSKY_INFO.externalUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Visit hacknsky.in
                  <ExternalLink className="h-4 w-4" />
                </PrimaryButton>
              </div>
            </div>
          </div>
        </RevealSection>
      </section>

      {/* 4. FEATURED EVENTS — Open Dark Ecosystem Band (Protected EventCardsContainer Untouched) */}
      <section
        aria-labelledby="datara-featured-events-heading"
        className="relative datara-fluid-band-open text-white"
      >
        <RevealSection className="relative z-10 mx-auto max-w-7xl px-4 sm:px-6 py-16 sm:py-20 space-y-10">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="space-y-3">
              <h2
                id="datara-featured-events-heading"
                className="datara-display text-4xl sm:text-5xl font-extrabold lowercase tracking-tight text-white"
              >
                featured{' '}
                <span className="text-[#F5E11B]">events</span>
              </h2>
              <div className="inline-block rounded-full border border-[#E61C7A]/40 bg-[#E61C7A]/15 px-4 py-1 text-xs font-extrabold uppercase tracking-[0.18em] text-[#FF8EC8]">
                HIGHLIGHTS OF DATARA ’27.
              </div>
            </div>
            <SecondaryButton to="/datara/events">View All Events</SecondaryButton>
          </div>

          <div data-testid="datara-featured-events-grid" className="datara-events-grid text-[#14091E]">
            <EventCardsContainer
              featuredOnly
              emptyTitle="Featured Events To Be Announced"
              emptyDescription="Featured event highlights will appear here once published."
            />
          </div>
        </RevealSection>
      </section>

      {/* 5. ABOUT US & 3 PILLARS — Sculpted Obsidian-Violet Cards & Pillars */}
      <section className="relative datara-fluid-violet-surface text-white">
        <RevealSection className="relative z-10 mx-auto max-w-7xl px-4 sm:px-6 py-16 sm:py-20 space-y-8">
          <div className="space-y-3">
            <h2 className="datara-display text-4xl sm:text-5xl font-extrabold lowercase tracking-tight text-white">
              about <span className="text-[#F5E11B]">us</span>
            </h2>
            <div className="inline-block rounded-full border border-[#F5E11B]/35 bg-[#F5E11B]/10 px-4 py-1.5 text-xs sm:text-sm font-extrabold uppercase tracking-[0.18em] text-[#F5E11B]">
              THE PEOPLE. THE PURPOSE. THE VISION.
            </div>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <div className="datara-living-card datara-living-card--magenta p-7 sm:p-8 space-y-3">
              <h3 className="datara-display text-xl sm:text-2xl font-extrabold uppercase text-[#F5E11B]">
                Data Oriented Thinkers’ Association (DELTA)
              </h3>
              <p className="text-sm sm:text-base leading-relaxed text-white/85">
                DELTA is the student association of the Department of Computer Science and Engineering
                (Data Science), dedicated to fostering innovation, technical excellence, creativity and
                collaboration through meaningful learning experiences and student-led initiatives.
              </p>
            </div>

            <div className="datara-living-card datara-living-card--magenta p-7 sm:p-8 space-y-3">
              <h3 className="datara-display text-xl sm:text-2xl font-extrabold uppercase text-[#F5E11B]">
                DATARA ’27
              </h3>
              <p className="text-sm sm:text-base leading-relaxed text-white/85">
                The flagship department festival organised by DELTA, bringing together technology,
                recognition, creativity and celebration — encouraging individuals to build, rise and
                reach beyond conventional boundaries.
              </p>
            </div>
          </div>

          {/* 3 Pillars redesigned as sculpted dark-violet tiles with crisp colored top rules */}
          <StaggerGroup className="grid gap-5 sm:grid-cols-3">
            {ABOUT_PILLARS.map((pillar) => (
              <StaggerItem key={pillar.title}>
                <div
                  style={{ borderTopColor: pillar.bg }}
                  className="datara-living-card border-t-4 p-6"
                >
                  <div
                    style={{ color: pillar.bg }}
                    className="datara-display text-2xl font-extrabold"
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

          <div className="pt-2">
            <PrimaryButton to="/datara/about">
              Read Full Story &amp; Vision
              <ArrowRight className="h-4 w-4" />
            </PrimaryButton>
          </div>
        </RevealSection>
      </section>

      {/* 6. LET'S BUILD TOGETHER — Seamless Obsidian-Violet Dusk Into Footer */}
      <section className="relative datara-fluid-band-dusk text-white">
        <RevealSection className="relative z-10 mx-auto max-w-7xl px-4 sm:px-6 py-16 sm:py-20">
          <div className="datara-living-card p-7 sm:p-11">
            <div className="grid gap-8 lg:grid-cols-12 lg:items-center">
              <div className="lg:col-span-8 space-y-4">
                <div className="inline-flex items-center gap-2 text-xs font-extrabold uppercase tracking-[0.18em] text-[#FF7FC2]">
                  <Sparkles className="h-4 w-4" />
                  Partnerships &amp; Sponsorships
                </div>
                <SectionHeading
                  dark
                  title="LET’S BUILD TOGETHER."
                  subtitle="Join us in empowering young innovators, celebrating excellence and creating extraordinary experiences."
                />
                <p className="datara-mono-label text-xs sm:text-sm font-extrabold uppercase tracking-wider text-[#F5E11B]">
                  SPONSORSHIPS · STRATEGIC COLLABORATIONS · INSTITUTIONAL PARTNERSHIPS
                </p>
              </div>
              <div className="lg:col-span-4 flex flex-wrap lg:justify-end gap-3">
                <PrimaryButton to="/datara/partners">Partner With Us</PrimaryButton>
                <SecondaryButton to="/datara/contact">Contact Team</SecondaryButton>
              </div>
            </div>
          </div>
        </RevealSection>
      </section>
    </DataraFluidLayout>
  );
}
