import React from 'react';
import { getSectionRendererComponent } from './sectionRegistry';

/**
 * Reusable section-by-section renderer for DATARA Event Builder pages AND
 * individual card detail pages.
 */
export default function BuilderPageRenderer({
  pageSnapshot,
  event = null,
  detailItem = null,
  backTo = '/datara/events',
  backLabel = 'Back to Events',
  isPreview = false,
  onPreviewItemDetail = null,
  onPreviewBack = null,
}) {
  const sections = Array.isArray(detailItem?.detailSections)
    ? detailItem.detailSections
    : Array.isArray(pageSnapshot?.sections)
    ? pageSnapshot.sections
    : [];

  const resolvedEvent = event || {
    id: pageSnapshot?.eventId || null,
    slug: pageSnapshot?.eventSlug || '',
    title: pageSnapshot?.eventTitle || 'Event',
  };

  const eventSlug = resolvedEvent.slug || pageSnapshot?.eventSlug || '';

  return (
    <div
      data-testid="builder-page-container"
      className="datara-builder-page mx-auto max-w-5xl px-4 sm:px-6 py-12 sm:py-16 space-y-12"
    >
      {sections.map((section) => {
        const Component = getSectionRendererComponent(section.section_type);
        const label = section.heading || section.section_type;
        return (
          <section
            key={section.id}
            id={`section-${section.id}`}
            aria-label={label}
            className="datara-builder-section scroll-mt-24"
          >
            <Component
              section={section}
              event={resolvedEvent}
              eventSlug={eventSlug}
              detailItem={detailItem}
              backTo={backTo}
              backLabel={backLabel}
              isPreview={isPreview}
              onPreviewItemDetail={onPreviewItemDetail}
              onPreviewBack={onPreviewBack}
            />
          </section>
        );
      })}
    </div>
  );
}
