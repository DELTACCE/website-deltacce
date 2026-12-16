import React from 'react';
import SectionHeading from '../components/SectionHeading';
import { AnnouncementsContainer } from '../integration';
import DataraFluidLayout from '../components/motion/DataraFluidLayout';
import { HeroItem, HeroStagger, RevealSection } from '../components/motion/MotionPrimitives';

export default function DataraAnnouncements() {
  return (
    <DataraFluidLayout>
      <section className="relative datara-fluid-hero-surface text-white">
        <HeroStagger className="relative z-10 mx-auto max-w-5xl px-4 sm:px-6 py-16 sm:py-20">
          <HeroItem>
            <SectionHeading
              as="h1"
              dark
              eyebrow="Notices"
              title="Announcements"
              subtitle="Official updates and notices from the DATARA '27 organising team."
            />
          </HeroItem>
        </HeroStagger>
      </section>

      <section className="relative datara-fluid-band-open py-14 sm:py-20 text-[#14091E]">
        <RevealSection className="relative z-10 mx-auto max-w-5xl px-4 sm:px-6">
          <AnnouncementsContainer />
        </RevealSection>
      </section>
    </DataraFluidLayout>
  );
}
