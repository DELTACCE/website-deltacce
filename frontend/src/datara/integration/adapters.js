import { formatISTTime, getISTDateKey } from '../utils/datetime';

// Converts the output of my selectors into the exact props that Person 1's
// presentational components expect. Keeping this in one place means a change to
// either side is a one-file fix.

/** selectSchedule() result -> ScheduleList props { groups, isEmpty }. */
export function toScheduleListProps(schedule) {
  const groups = (schedule && schedule.groups ? schedule.groups : []).map((group) => ({
    dateLabel: group.dateLabel,
    items: group.items.map((item) => ({
      id: item.id,
      title: item.title,
      description: item.description || '',
      startTime: item.startsAt && !item.timeUnknown ? formatISTTime(item.startsAt) : 'TBD',
      endTime: item.endsAt ? formatISTTime(item.endsAt) : 'TBD',
      venue: item.venue || '',
    })),
  }));
  return { groups, isEmpty: groups.length === 0 };
}

/** selectAnnouncements() item -> AnnouncementCard `item`. */
export function toAnnouncementItem(announcement) {
  return {
    id: announcement.id,
    title: announcement.title,
    // The card shows a short summary. Use the long body only when there is no summary.
    summary: announcement.summary || announcement.body || '',
    // The card prints this string, so give it an unambiguous IST calendar date.
    publishedAt: announcement.publishedAt ? getISTDateKey(announcement.publishedAt) || '' : '',
    category: announcement.category || '',
    pinned: announcement.pinned === true,
  };
}

/** selectPartners() item -> PartnerCard `partner`. */
export function toPartnerItem(partner) {
  return {
    id: partner.id,
    name: partner.name,
    logoUrl: partner.logoUrl,
    websiteUrl: partner.websiteUrl,
    category: partner.category || '',
  };
}
