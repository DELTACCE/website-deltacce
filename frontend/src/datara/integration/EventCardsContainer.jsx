import React, { useMemo } from 'react';
import EventCard from '../components/EventCard';
import EmptyState from '../components/EmptyState';
import LoadingState from '../components/LoadingState';
import ErrorState from '../components/ErrorState';
import { useEvents } from '../hooks/useDataraData';
import { filterFeaturedEvents, toEventCard } from '../selectors/events';

/**
 * Event cards populated dynamically from live published events.
 *
 * When `cards` is omitted (standard mode used by Events and Home), every
 * published event returned by `useEvents()` is eligible and converted via
 * `toEventCard` - without restricting to a hardcoded slug allowlist.
 *
 * When `featuredOnly` is true (Home page Featured Events section), only
 * published events with `featured === true` (`is_featured` in Supabase) appear.
 *
 * When an explicit `cards` array is provided, only matching live slugs are
 * rendered with static design fields merged with live status/poster metadata
 * (preserved for existing card-template consumers/tests).
 */
export default function EventCardsContainer({
  cards = null,
  featuredOnly = false,
  emptyTitle = 'Events To Be Announced',
  emptyDescription = 'Published event details will appear here once announced by the organisers.',
}) {
  const { events, status, reload } = useEvents();

  const visibleCards = useMemo(() => {
    const eligible = featuredOnly ? filterFeaturedEvents(events) : events;

    if (Array.isArray(cards)) {
      const bySlug = new Map(eligible.map((event) => [event.slug, event]));
      return cards
        .filter((card) => bySlug.has(card.slug))
        .map((card) => {
          const live = bySlug.get(card.slug);
          return {
            ...card,
            poster: live.poster_url || card.poster || null,
            posterAlt: live.poster_alt || card.posterAlt || null,
            status: live.timingLabel,
          };
        });
    }

    return eligible.map((live, index) => toEventCard(live, index));
  }, [cards, events, featuredOnly]);

  if (status === 'loading') {
    return (
      <div className="w-full col-span-full">
        <LoadingState message="Loading events..." />
      </div>
    );
  }

  if (status === 'error') {
    return (
      <div className="w-full col-span-full">
        <ErrorState title="Unable to load events" onRetry={reload} />
      </div>
    );
  }

  if (visibleCards.length === 0) {
    return (
      <div className="w-full col-span-full">
        <EmptyState title={emptyTitle} description={emptyDescription} />
      </div>
    );
  }

  return visibleCards.map((card) => <EventCard key={card.id} event={card} />);
}
