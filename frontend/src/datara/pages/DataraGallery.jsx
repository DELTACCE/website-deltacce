import React from 'react';
import DataraLayout from '../components/DataraLayout';
import SectionHeading from '../components/SectionHeading';
import { GalleryContainer } from '../integration';

export default function DataraGallery() {
  return (
    <DataraLayout>
      <section className="mx-auto max-w-6xl px-4 sm:px-6 py-16 space-y-10">
        <SectionHeading as="h1"
          eyebrow="Media"
          title="Gallery"
          subtitle="Approved photographs and highlights from DATARA '27."
        />

        <GalleryContainer />
      </section>
    </DataraLayout>
  );
}
