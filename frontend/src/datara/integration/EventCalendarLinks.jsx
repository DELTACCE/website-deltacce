import React from 'react';
import AddToCalendar from './AddToCalendar';
import { useEvents } from '../hooks/useDataraData';

/**
 * "Add to calendar" for one event, looked up by slug. Shows nothing while
 * loading, when the event is unknown, when its time is not confirmed, or once
 * it is over (AddToCalendar decides the last two).
 */
export default function EventCalendarLinks({ slug }) {
  const { events, status } = useEvents();
  if (status !== 'ready') return null;
  const event = events.find((item) => item.slug === slug);
  return <AddToCalendar event={event} />;
}
