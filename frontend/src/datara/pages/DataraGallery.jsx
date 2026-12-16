import React from 'react';
import SectionHeading from '../components/SectionHeading';
import { GalleryContainer } from '../integration';
import DataraFluidLayout from '../components/motion/DataraFluidLayout';
import { HeroItem, HeroStagger, RevealSection } from '../components/motion/MotionPrimitives';

export default function DataraGallery() {
  return (
    <DataraFluidLayout>
      <section className="relative datara-fluid-hero-surface text-white">
        <HeroStagger className="relative z-10 mx-auto max-w-6xl px-4 sm:px-6 py-16 sm:py-20">
          <HeroItem>
            <SectionHeading
              as="h1"
              dark
              eyebrow="Media"
              title="Gallery"
              subtitle="Approved photographs and highlights from DATARA '27."
            />
          </HeroItem>
        </HeroStagger>
      </section>

      <section className="relative datara-fluid-band-open py-14 sm:py-20 text-[#14091E]">
        <RevealSection className="relative z-10 mx-auto max-w-6xl px-4 sm:px-6">
          <GalleryContainer />
        </RevealSection>
      </section>
    </DataraFluidLayout>
  );
}
