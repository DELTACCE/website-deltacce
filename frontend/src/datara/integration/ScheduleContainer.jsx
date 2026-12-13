import React from 'react';
import ScheduleList from '../components/ScheduleList';
import LoadingState from '../components/LoadingState';
import ErrorState from '../components/ErrorState';
import { useSchedule } from '../hooks/useDataraData';
import { toScheduleListProps } from './adapters';

/**
 * Schedule section with live data. Replaces `<ScheduleList groups=... />` fed
 * from the hardcoded data file. `eventId` optionally limits it to one event.
 */
export default function ScheduleContainer({ eventId }) {
  const schedule = useSchedule({ eventId });
  if (schedule.status === 'loading') return <LoadingState message="Loading schedule..." />;
  if (schedule.status === 'error') {
    return <ErrorState title="Unable to load the schedule" onRetry={schedule.reload} />;
  }
  return <ScheduleList {...toScheduleListProps(schedule)} />;
}
