import React from 'react';
import AnnouncementCard from '../components/AnnouncementCard';
import EmptyState from '../components/EmptyState';
import LoadingState from '../components/LoadingState';
import ErrorState from '../components/ErrorState';
import { useAnnouncements } from '../hooks/useDataraData';
import { toAnnouncementItem } from './adapters';

/**
 * Announcements list with live data: published only, pinned first, newest first.
 * Drafts, scheduled and archived posts never reach this component.
 */
export default function AnnouncementsContainer() {
  const { announcements, status, reload } = useAnnouncements();
  if (status === 'loading') return <LoadingState message="Loading announcements..." />;
  if (status === 'error') {
    return <ErrorState title="Unable to load announcements" onRetry={reload} />;
  }
  if (announcements.length === 0) {
    return (
      <EmptyState
        title="No Announcements Yet"
        description="Official announcements and schedule updates will appear here."
      />
    );
  }
  return (
    <div className="space-y-4">
      {announcements.map((announcement) => (
        <AnnouncementCard key={announcement.id} item={toAnnouncementItem(announcement)} />
      ))}
    </div>
  );
}
