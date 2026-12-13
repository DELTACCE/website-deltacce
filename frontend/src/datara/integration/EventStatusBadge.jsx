import React from 'react';
import StatusBadge from '../components/StatusBadge';
import { useEvents } from '../hooks/useDataraData';

/**
 * Computed Upcoming / Live / Completed badge for one event, found by slug.
 * Shows "TBD" when the end time is not confirmed, and nothing while loading or
 * when the event is not in the published data. Never invents a status.
 */
export default function EventStatusBadge({ slug, className = '' }) {
  const { events, status } = useEvents();
  if (status !== 'ready') return null;
  const event = events.find((e) => e.slug === slug);
  if (!event) return null;
  return <StatusBadge status={event.timingLabel} className={className} />;
}
