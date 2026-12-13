import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ExternalLink, Sparkles, Mountain } from 'lucide-react';
import DataraLayout from '../components/DataraLayout';
import { CountdownContainer, EventCardsContainer } from '../integration';
import PrimaryButton from '../components/PrimaryButton';
import SecondaryButton from '../components/SecondaryButton';
import SectionHeading from '../components/SectionHeading';
import {
  ABOUT_PILLARS,
  DATARA_META,
  FEATURED_EVENTS,
  HACKNSKY_INFO,
  IMPORTANT_DATES,
} from '../data/events';

export default function DataraHome() {
  return (
    <DataraLayout>
      {/* 1. HERO — Brochure Page 1 Right: Royal Violet Halftone + Sticker Display */}
      <section className="datara-bg-violet border-b-[3px] border-[#14091E] text-white">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 py-14 sm:py-20 lg:py-24">
          <div className="grid gap-10 lg:grid-cols-12 lg:items-center">
            <div className="lg:col-span-7 space-y-6">
              <p className="datara-mono-label text-xs sm:text-sm font-extrabold uppercase tracking-[0.26em] text-[#F5E11B]">
                DELTA PRESENTS
              </p>

              {/* Brochure Sticker Title */}
              <div className="py-2">
                <div className="datara-sticker-badge px-6 py-4 sm:px-8 sm:py-5">
                  <h1 className="datara-display text-5xl sm:text-6xl lg:text-7xl font-extrabold leading-none text-white">
                    Datara <span className="text-[#F5E11B]">‘27</span>
                  </h1>
                </div>
              </div>

              <div className="inline-block border-2 border-[#14091E] bg-[#F5E11B] px-4 py-2 text-xs sm:text-sm font-extrabold uppercase tracking-[0.14em] text-[#14091E] shadow-[4px_4px_0_#14091E]">
                {DATARA_META.subtitle}
              </div>

              <div className="space-y-2">
                <p className="datara-display text-xl sm:text-2xl font-extrabold tracking-wide text-[#E61C7A]">
                  {DATARA_META.tagline}
                </p>
                <p className="max-w-2xl text-base sm:text-lg font-medium text-white/90">
                  {DATARA_META.intro}
                </p>
              </div>

              <div className="flex flex-wrap gap-4 pt-2">
                <PrimaryButton to="/datara/registration">
                  Register &amp; Participate
                  <ArrowRight className="h-4 w-4" />
                </PrimaryButton>
                <SecondaryButton to="/datara/events">
                  Explore Flagship Events
                </SecondaryButton>
              </div>
            </div>

            {/* Brochure Dual Date Card */}
            <div className="lg:col-span-5 space-y-5">
              <div className="border-[3px] border-[#14091E] bg-[#E61C7A] shadow-[7px_7px_0_#14091E]">
                <div className="grid grid-cols-2 border-b-[3px] border-[#14091E] bg-[#F5E11B] text-[#14091E]">
                  <div className="border-r-[3px] border-[#14091E] px-4 py-3 text-center">
                    <span className="datara-mono-label text-xs font-extrabold uppercase tracking-wider">
                      Main Day
                    </span>
                  </div>
                  <div className="px-4 py-3 text-center">
                    <span className="datara-mono-label text-xs font-extrabold uppercase tracking-wider">
                      HACKnSKY
                    </span>
                  </div>
                </div>
                <div className="grid grid-cols-2 text-white">
                  <div className="border-r-[3px] border-[#14091E] px-4 py-5 text-center">
                    <div className="datara-display text-xl sm:text-2xl font-extrabold">
                      16 JAN 2027
                    </div>
                  </div>
                  <div className="px-4 py-5 text-center">
                    <div className="datara-display text-xl sm:text-2xl font-extrabold">
                      22, 23 JAN 2027
                    </div>
                  </div>
                </div>
                <div className="border-t-[3px] border-[#14091E] bg-[#3D105E] px-4 py-2.5 text-center">
                  <p className="datara-mono-label text-[11px] font-bold uppercase tracking-[0.16em] text-[#F5E11B]">
                    Department Day · DISHA ’27 · Pro Show · HACKnSKY
                  </p>
                </div>
              </div>

              <div className="border-2 border-[#14091E] bg-white/10 px-5 py-4 text-sm text-white/90">
                <p className="font-bold text-[#F5E11B]">{DATARA_META.organiser}</p>
                <p className="text-xs mt-1 text-white/80">
                  {DATARA_META.department} · {DATARA_META.college}
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. COUNTDOWN & TIMELINE — Brochure Page 1 Left: Acid Yellow Halftone + Violet Timeline Bars */}
      <section className="datara-bg-yellow border-b-[3px] border-[#14091E] text-[#14091E]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 py-14 sm:py-16">
          <div className="grid gap-10 lg:grid-cols-12 lg:items-start">
            {/* Left: Countdown to Main Day */}
            <div className="lg:col-span-5 space-y-5">
              <span className="datara-mono-label inline-block border-2 border-[#14091E] bg-[#5B1E84] px-3 py-1 text-xs font-extrabold uppercase tracking-[0.18em] text-[#F5E11B] shadow-[3px_3px_0_#14091E]">
                Countdown · Asia/Kolkata
              </span>
              <h2 className="datara-display text-3xl sm:text-4xl font-extrabold text-[#14091E]">
                Counting Down to Main Day
              </h2>
              <p className="text-sm sm:text-base font-medium text-[#14091E]/85">
                16 January 2027 · Christ College of Engineering (Autonomous), Irinjalakuda.
              </p>
              <CountdownContainer />
            </div>

            {/* Right: 6-Row Brochure Milestone Timeline */}
            <div className="lg:col-span-7 space-y-3">
              <div className="flex items-center justify-between mb-2">
                <h3 className="datara-display text-xl sm:text-2xl font-extrabold uppercase text-[#14091E]">
                  Festival Roadmap
                </h3>
                <Link
                  to="/datara/schedule"
                  className="datara-mono-label text-xs font-extrabold uppercase tracking-wider text-[#5B1E84] underline decoration-2 underline-offset-4 hover:text-[#E61C7A]"
                >
                  Full Schedule →
                </Link>
              </div>

              {IMPORTANT_DATES.map((item) => (
                <div
                  key={item.shortDate}
                  className="flex flex-col sm:flex-row sm:items-center border-2 border-[#14091E] bg-[#5B1E84] text-white shadow-[4px_4px_0_#14091E]"
                >
                  <div className="sm:w-32 shrink-0 border-b-2 sm:border-b-0 sm:border-r-2 border-[#14091E] bg-[#E61C7A] px-4 py-2.5 text-center">
                    <span className="datara-mono-label text-xs sm:text-sm font-extrabold uppercase tracking-wider text-white">
                      {item.shortDate}
                    </span>
                  </div>
                  <div className="flex flex-1 items-center justify-between gap-3 px-4 py-2.5">
                    <span className="datara-mono-label text-sm sm:text-base font-bold uppercase tracking-wide">
                      {item.title}
                    </span>
                    <span className="datara-mono-label hidden md:inline-block text-[11px] font-bold uppercase text-[#F5E11B]">
                      {item.date}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 3. ABOUT US & 3 PILLARS — Brochure Page 2 Left */}
      <section className="datara-bg-violet border-b-[3px] border-[#14091E] text-white">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 py-14 sm:py-16 space-y-8">
          <div className="space-y-3">
            <h2 className="datara-display datara-pop-title-yellow text-4xl sm:text-5xl font-extrabold lowercase">
              about us
            </h2>
            <div className="inline-block border-2 border-[#14091E] bg-[#F5E11B] px-4 py-1.5 text-xs sm:text-sm font-extrabold uppercase tracking-[0.18em] text-[#5B1E84] shadow-[4px_4px_0_#14091E]">
              THE PEOPLE. THE PURPOSE. THE VISION.
            </div>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <div className="datara-card-magenta p-6 sm:p-8 space-y-3">
              <h3 className="datara-display text-xl sm:text-2xl font-extrabold uppercase text-[#F5E11B]">
                Data Oriented Thinkers’ Association (DELTA)
              </h3>
              <p className="text-sm sm:text-base leading-relaxed text-white/95">
                DELTA is the student association of the Department of Computer Science and Engineering
                (Data Science), dedicated to fostering innovation, technical excellence, creativity and
                collaboration through meaningful learning experiences and student-led initiatives.
              </p>
            </div>

            <div className="datara-card-magenta p-6 sm:p-8 space-y-3">
              <h3 className="datara-display text-xl sm:text-2xl font-extrabold uppercase text-[#F5E11B]">
                DATARA ’27
              </h3>
              <p className="text-sm sm:text-base leading-relaxed text-white/95">
                The flagship department festival organised by DELTA, bringing together technology,
                recognition, creativity and celebration — encouraging individuals to build, rise and
                reach beyond conventional boundaries.
              </p>
            </div>
          </div>

          {/* 3 Brochure Pillars: BUILD / RISE / REACH BEYOND */}
          <div className="grid gap-4 sm:grid-cols-3">
            {ABOUT_PILLARS.map((pillar) => (
              <div
                key={pillar.title}
                style={{ backgroundColor: pillar.bg, color: pillar.text }}
                className="border-2 border-[#14091E] p-5 shadow-[5px_5px_0_#14091E]"
              >
                <div className="datara-display text-2xl font-extrabold">{pillar.title}</div>
                <div className="datara-mono-label mt-1 text-xs font-extrabold uppercase tracking-wider">
                  {pillar.subtitle}
                </div>
              </div>
            ))}
          </div>

          <div>
            <PrimaryButton to="/datara/about">
              Read Full Story &amp; Vision
              <ArrowRight className="h-4 w-4" />
            </PrimaryButton>
          </div>
        </div>
      </section>

      {/* 4. FLAGSHIP EVENTS — Brochure Page 2 Right */}
      <section className="bg-[#FFFDF7] border-b-[3px] border-[#14091E]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 py-14 sm:py-16 space-y-10">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <h2 className="datara-display datara-pop-title text-4xl sm:text-5xl font-extrabold lowercase">
                flagship events
              </h2>
              <div className="mt-3 inline-block border-2 border-[#14091E] bg-[#5B1E84] px-4 py-1 text-xs font-extrabold uppercase tracking-[0.18em] text-[#F5E11B] shadow-[3px_3px_0_#14091E]">
                FOUR EXPERIENCES. ONE CELEBRATION.
              </div>
            </div>
            <SecondaryButton to="/datara/events">View All Events</SecondaryButton>
          </div>

          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            <EventCardsContainer cards={FEATURED_EVENTS} />
          </div>
        </div>
      </section>

      {/* 5. HACKnSKY SPOTLIGHT — Brochure Page 2 Right */}
      <section className="datara-bg-violet border-b-[3px] border-[#14091E] text-white">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 py-14 sm:py-16">
          <div className="border-[3px] border-[#14091E] bg-[#3D105E] p-6 sm:p-10 shadow-[8px_8px_0_#F5E11B]">
            <div className="grid gap-8 lg:grid-cols-12 lg:items-center">
              <div className="lg:col-span-8 space-y-4">
                <div className="inline-flex items-center gap-2 border-2 border-[#14091E] bg-[#9AC21E] px-3 py-1 text-xs font-extrabold uppercase tracking-wider text-[#14091E]">
                  <Mountain className="h-4 w-4" />
                  04 / {HACKNSKY_INFO.dates} · {HACKNSKY_INFO.tagline}
                </div>
                <h2 className="datara-display text-3xl sm:text-5xl font-extrabold text-[#F5E11B]">
                  {HACKNSKY_INFO.title}
                </h2>
                <p className="text-base sm:text-lg text-white/90 max-w-2xl">
                  {HACKNSKY_INFO.description}
                </p>
                <div className="flex flex-wrap gap-3 pt-1">
                  <span className="datara-mono-label border-2 border-[#14091E] bg-[#E61C7A] px-3 py-1.5 text-xs font-extrabold uppercase text-white">
                    {HACKNSKY_INFO.prizePool}
                  </span>
                  <span className="datara-mono-label border-2 border-[#14091E] bg-white px-3 py-1.5 text-xs font-extrabold uppercase text-[#14091E]">
                    {HACKNSKY_INFO.meta}
                  </span>
                  <span className="datara-mono-label border-2 border-[#14091E] bg-[#F5E11B] px-3 py-1.5 text-xs font-extrabold uppercase text-[#14091E]">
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
                <SecondaryButton to="/datara/registration">
                  Registration Info
                </SecondaryButton>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 6. LET'S BUILD TOGETHER — Brochure Page 1 Left White Callout */}
      <section className="datara-bg-yellow text-[#14091E]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 py-14 sm:py-16">
          <div className="datara-card bg-white p-6 sm:p-10">
            <div className="grid gap-8 lg:grid-cols-12 lg:items-center">
              <div className="lg:col-span-8 space-y-3">
                <div className="inline-flex items-center gap-2 text-xs font-extrabold uppercase tracking-[0.18em] text-[#E61C7A]">
                  <Sparkles className="h-4 w-4" />
                  Partnerships &amp; Sponsorships
                </div>
                <SectionHeading
                  title="LET’S BUILD TOGETHER."
                  subtitle="Join us in empowering young innovators, celebrating excellence and creating extraordinary experiences."
                />
                <p className="datara-mono-label text-xs sm:text-sm font-extrabold uppercase tracking-wider text-[#5B1E84]">
                  SPONSORSHIPS · STRATEGIC COLLABORATIONS · INSTITUTIONAL PARTNERSHIPS
                </p>
              </div>
              <div className="lg:col-span-4 flex flex-wrap lg:justify-end gap-3">
                <PrimaryButton to="/datara/partners">Partner With Us</PrimaryButton>
                <SecondaryButton to="/datara/contact">Contact Team</SecondaryButton>
              </div>
            </div>
          </div>
        </div>
      </section>
    </DataraLayout>
  );
}
