import { useMemo } from 'react';
import * as service from '../services';
import { selectAnnouncements } from '../selectors/announcements';
import { selectEvents } from '../selectors/events';
import { selectGallery } from '../selectors/gallery';
import { selectPartners } from '../selectors/partners';
import { selectSchedule } from '../selectors/schedule';
import { useAsyncResource } from './useAsyncResource';
import { useNow } from './useNow';

// These are the only hooks Person 1's components should call for data.
// Components receive plain results; they never fetch and never filter by
// status themselves. Every hook returns { status, error, reload, ...result }.

const loadEvents = () => service.getEvents();
const loadSchedules = () => service.getSchedules();
const loadAnnouncements = () => service.getAnnouncements();
const loadPartners = () => service.getPartners();
const loadGallery = () => service.getGallery();

/** { events, status, error, reload }. Published only, sorted, with timing. */
export function useEvents() {
  const { data, status, error, reload } = useAsyncResource(loadEvents);
  const now = useNow();
  const events = useMemo(() => selectEvents(data, { now }), [data, now]);
  return { events, status, error, reload };
}

/** { groups, isEmpty, emptyMessage, status, error, reload }. */
export function useSchedule({ eventId } = {}) {
  const { data, status, error, reload } = useAsyncResource(loadSchedules);
  const now = useNow();
  const schedule = useMemo(() => selectSchedule(data, { eventId, now }), [data, eventId, now]);
  return { ...schedule, status, error, reload };
}

/** { announcements, status, error, reload }. Published only, pinned first, newest first. */
export function useAnnouncements() {
  const { data, status, error, reload } = useAsyncResource(loadAnnouncements);
  const now = useNow();
  const announcements = useMemo(() => selectAnnouncements(data, { now }), [data, now]);
  return { announcements, status, error, reload };
}

/** { partners, status, error, reload }. Published only, in display order. */
export function usePartners() {
  const { data, status, error, reload } = useAsyncResource(loadPartners);
  const partners = useMemo(() => selectPartners(data), [data]);
  return { partners, status, error, reload };
}

/** { images, status, error, reload }. Published only, with guaranteed alt text. */
export function useGallery() {
  const { data, status, error, reload } = useAsyncResource(loadGallery);
  const images = useMemo(() => selectGallery(data), [data]);
  return { images, status, error, reload };
}
