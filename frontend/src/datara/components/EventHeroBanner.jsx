import React from 'react';
import EventPoster from './EventPoster';
import { safeExternalUrl } from '../utils/url';

/**
 * Shared responsive hero banner for DATARA flagship event detail pages.
 *
 * Selection priority:
 *   Desktop (>= 640px): Landscape Banner (16:9) -> Poster -> fallback (null)
 *   Mobile (< 640px):   Portrait Banner (9:16) -> Landscape Banner (16:9) -> Poster -> fallback (null)
 */
export default function EventHeroBanner({ event, title }) {
  const fallbackTitle = title || event?.title || 'Event';
  const landscapeUrl = safeExternalUrl(event?.landscape_banner_url);
  const portraitUrl = safeExternalUrl(event?.portrait_banner_url);
  const posterUrl = safeExternalUrl(event?.poster_url);

  const desktopSrc = landscapeUrl || posterUrl || null;
  const mobileSrc = portraitUrl || landscapeUrl || posterUrl || null;

  if (!desktopSrc && !mobileSrc) return null;

  // Portrait-only upload: display 9:16 on mobile while preserving desktop fallback (none).
  if (!desktopSrc && portraitUrl) {
    return (
      <figure className="datara-card overflow-hidden sm:hidden">
        <img
          src={portraitUrl}
          alt={event?.portrait_banner_alt || `${fallbackTitle} portrait banner`}
          className="block h-auto max-h-[720px] w-full object-contain"
        />
      </figure>
    );
  }

  // Poster-only upload: preserve existing EventPoster presentation.
  if (!landscapeUrl && !portraitUrl && posterUrl) {
    return <EventPoster src={posterUrl} alt={event?.poster_alt} title={fallbackTitle} />;
  }

  const heroAlt =
    (landscapeUrl && event?.landscape_banner_alt) ||
    (portraitUrl && event?.portrait_banner_alt) ||
    event?.poster_alt ||
    `${fallbackTitle} banner`;

  const desktopIsPoster = !landscapeUrl && Boolean(posterUrl);
  let imgClassName = 'block h-auto w-full object-contain';
  if (portraitUrl && desktopIsPoster) {
    imgClassName =
      'block h-auto max-h-[720px] w-full object-contain sm:max-h-[540px] sm:bg-[#14091E]';
  } else if (portraitUrl) {
    imgClassName = 'block h-auto max-h-[720px] w-full object-contain sm:max-h-none';
  }

  return (
    <figure className="datara-card overflow-hidden">
      <picture data-testid="event-hero-picture" className="block w-full">
        <source
          data-testid="event-hero-source"
          media="(min-width: 640px)"
          srcSet={desktopSrc}
        />
        <img src={mobileSrc} alt={heroAlt} className={imgClassName} />
      </picture>
    </figure>
  );
}
