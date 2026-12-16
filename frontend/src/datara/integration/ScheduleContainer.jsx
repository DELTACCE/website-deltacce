import React, { useMemo } from 'react';
import ScheduleList from '../components/ScheduleList';
import LoadingState from '../components/LoadingState';
import ErrorState from '../components/ErrorState';
import { useSchedule, useEvents } from '../hooks/useDataraData';
import { toScheduleListProps } from './adapters';
import { EVENT_STATUS, EVENT_STATUS_LABEL } from '../utils/eventStatus';
import { selectUndatedUpcomingEvents } from '../utils/roadmap';

/**
 * Schedule section with live data. Replaces `<ScheduleList groups=... />` fed
 * from the hardcoded data file. `eventId` optionally limits it to one event.
 */
export default function ScheduleContainer({ eventId }) {
  const schedule = useSchedule({ eventId });
  const { events } = useEvents();

  const mergedProps = useMemo(() => {
    const baseProps = toScheduleListProps(schedule);
    if (eventId) return baseProps;

    const undatedUpcoming = selectUndatedUpcomingEvents(events);
    if (undatedUpcoming.length === 0) return baseProps;

    const upcomingLabel = EVENT_STATUS_LABEL[EVENT_STATUS.UPCOMING];
    const groups = [
      ...(baseProps.groups || []),
      {
        dateLabel: upcomingLabel,
        status: upcomingLabel,
        items: undatedUpcoming,
      },
    ];

    return {
      ...baseProps,
      groups,
      isEmpty: groups.length === 0,
    };
  }, [schedule, events, eventId]);

  if (schedule.status === 'loading') return <LoadingState message="Loading schedule..." />;
  if (schedule.status === 'error') {
    return <ErrorState title="Unable to load the schedule" onRetry={schedule.reload} />;
  }
  return <ScheduleList {...mergedProps} />;
}
