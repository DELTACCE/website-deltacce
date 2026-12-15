import {
  MOCK_ANNOUNCEMENTS,
  MOCK_ARTISTS,
  MOCK_AWARD_CATEGORIES,
  MOCK_EVENTS,
  MOCK_GALLERY,
  MOCK_PARTNERS,
  MOCK_SCHEDULES,
  MOCK_TECHNICAL_PRE_EVENTS,
} from './mockData';

// MOCK implementation of the DATARA data service.
// To use the real backend, create another file that exports the same five
// functions and change the single import in ../index.js. Components and hooks
// never import this file directly.

export const SERVICE_SOURCE = 'mock';

// Return deep copies so callers (and tests) can never mutate the shared data.
const copy = (rows) => JSON.parse(JSON.stringify(rows));
const respond = (rows) => Promise.resolve(copy(rows));

/** Raw event rows. Visibility filtering happens in the selectors. */
export function getEvents() {
  return respond(MOCK_EVENTS);
}

/** Raw schedule rows. */
export function getSchedules() {
  return respond(MOCK_SCHEDULES);
}

/** Raw announcement rows. */
export function getAnnouncements() {
  return respond(MOCK_ANNOUNCEMENTS);
}

/** Raw partner/sponsor rows. */
export function getPartners() {
  return respond(MOCK_PARTNERS);
}

/** Raw gallery image rows. */
export function getGallery() {
  return respond(MOCK_GALLERY);
}

/** Raw award category rows (awardees excluded on public DISHA view). */
export function getAwards() {
  return respond(MOCK_AWARD_CATEGORIES);
}

/** Raw artist rows. Strictly filtered by `eventId` in selector. */
export function getArtists() {
  return respond(MOCK_ARTISTS);
}

/** Raw technical pre-event competition rows. */
export function getTechnicalPreEvents() {
  return respond(MOCK_TECHNICAL_PRE_EVENTS);
}

/**
 * Submit a contact or sponsorship enquiry. kind: 'contact' | 'sponsorship'.
 *
 * MOCK: no endpoint has been decided, so this sends NOTHING and says so. The
 * UI must show "backend pending" and never a fake success message.
 * Result shape for every implementation: { ok: boolean, reason?: string }.
 *   ok: true                    -> the enquiry was received
 *   ok: false, 'not_configured' -> no destination exists yet (this mock)
 *   ok: false, anything else    -> a real failure; the UI shows an error
 */
// eslint-disable-next-line no-unused-vars
export function submitEnquiry(kind, values) {
  return Promise.resolve({ ok: false, reason: 'not_configured' });
}

/** Mock builder page lookup returns null so existing routes & mock pages work unchanged. */
// eslint-disable-next-line no-unused-vars
export function getBuilderPageByEventSlug(eventSlug) {
  return Promise.resolve(null);
}

/** Mock builder card detail lookup returns null by default. */
// eslint-disable-next-line no-unused-vars
export function getBuilderCardDetail(eventSlug, itemSlug) {
  return Promise.resolve(null);
}
