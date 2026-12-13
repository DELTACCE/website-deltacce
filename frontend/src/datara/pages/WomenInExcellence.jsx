import React from 'react';
import { Award } from 'lucide-react';
import DataraLayout from '../components/DataraLayout';
import SectionHeading from '../components/SectionHeading';
import { EventStatusBadge } from '../integration';

export default function WomenInExcellence() {
  const placeholderCategories = [1, 2, 3, 4, 5];

  return (
    <DataraLayout>
      <section className="mx-auto max-w-5xl px-4 sm:px-6 py-16 space-y-10">
        <div className="flex flex-wrap items-center gap-3">
          <EventStatusBadge slug="women-in-excellence" />
          <span className="text-xs font-bold uppercase tracking-wider text-[#D81B81]">
            During Department Day · 16 January 2027
          </span>
        </div>

        <SectionHeading as="h1"
          title="Women in Excellence"
          subtitle="Award ceremony during Department Day honouring inspiring women across five award categories."
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {placeholderCategories.map((num) => (
            <div
              key={num}
              className="rounded-2xl border border-[#48116D]/15 bg-white p-6 flex flex-col justify-between"
            >
              <div>
                <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#EAE5F0] text-[#48116D] mb-4">
                  <Award className="h-5 w-5" aria-hidden="true" />
                </div>
                <h2 className="datara-heading text-lg font-bold text-[#171717]">
                  Category {num}: To Be Announced
                </h2>
                <p className="mt-2 text-sm text-[#171717]/70">
                  Awardee & category details: To Be Announced
                </p>
              </div>
            </div>
          ))}
        </div>
      </section>
    </DataraLayout>
  );
}
