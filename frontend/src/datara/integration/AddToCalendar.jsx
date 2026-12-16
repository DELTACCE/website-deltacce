import React from 'react';
import SecondaryButton from '../components/SecondaryButton';
import { buildIcsDataUrl, icsFileName } from '../utils/calendar';

/**
 * "Add to calendar" links for one event from useEvents().
 * Renders nothing unless the event has a confirmed date AND start and end
 * time, and is not already over (`event.calendarUrl` is null otherwise).
 */
export default function AddToCalendar({ event }) {
  if (!event || !event.calendarUrl) return null;
  const icsUrl = buildIcsDataUrl(event);
  return (
    <div className="flex flex-wrap gap-3" aria-label={`Add ${event.title} to your calendar`}>
      <SecondaryButton href={event.calendarUrl} target="_blank" rel="noopener noreferrer">
        Google Calendar
      </SecondaryButton>
      {icsUrl ? (
        <SecondaryButton href={icsUrl} download={icsFileName(event)}>
          Download .ics
        </SecondaryButton>
      ) : null}
    </div>
  );
}
