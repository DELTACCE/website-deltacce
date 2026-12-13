import React, { useMemo } from 'react';
import EventCard from '../components/EventCard';
import LoadingState from '../components/LoadingState';
import ErrorState from '../components/ErrorState';
import { useEvents } from '../hooks/useDataraData';

/**
 * Event cards with a computed status.
 *
 * `cards` is Person 1's design content (title, summary, poster, route...). Once
 * the events have loaded, the matching published event (same slug) supplies the
 * status: Upcoming, Live, Completed, or TBD when the end time is not known. The
 * card design is unchanged.
 *
 * The built-in cards are NEVER shown as a fallback. While the data loads there is
 * a loading state, and if it fails (including a production build with no Supabase
 * configuration) there is an error state with a retry button. Showing the
 * built-in cards then would present their fixed "Upcoming" badges as if they
 * were real and current.
 *
 * The states span the whole grid (`col-span-full`) because this component is
 * rendered inside a multi-column grid on the Home and Events pages.
 */
export default function EventCardsContainer({ cards }) {
  const { events, status, reload } = useEvents();

  const bySlug = useMemo(() => new Map(events.map((event) => [event.slug, event])), [events]);

  if (status === 'loading') {
    return (
      <div className="col-span-full">
        <LoadingState message="Loading events..." />
      </div>
    );
  }

  if (status === 'error') {
    return (
      <div className="col-span-full">
        <ErrorState title="Unable to load events" onRetry={reload} />
      </div>
    );
  }

  return cards.map((card) => {
    const live = bySlug.get(card.slug);
    return <EventCard key={card.id} event={live ? { ...card, status: live.timingLabel } : card} />;
  });
}
