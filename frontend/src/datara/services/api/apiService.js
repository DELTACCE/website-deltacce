import * as api from '../../../services/dataraApi';
import * as builderApi from '../../../services/eventBuilderApi';
import { PUBLISHED_STATUS } from '../../config';
import { toISTStamp } from '../../utils/datetime';

// REAL implementation of the DATARA data service, built on Person 2's
// `frontend/src/services/dataraApi.js` (Supabase public views + Edge Function).
//
// It exports the same six functions as services/mock/mockService.js and returns
// the same raw row shapes, so selectors, hooks, containers and tests do not change.
//
// What this adapter does and why:
//  - Every `datara_public_*` view already hides drafts, archived, unpublished,
//    future-scheduled and expired rows. Rows that reach this file are therefore
//    public, so they are marked `status: 'published'` for the selectors.
//  - dataraApi.js returns { data, error }. Errors are thrown here, so the hooks
//    show their error state with a retry button.
//  - Their normalised `status` label (Upcoming/Live/...) is ignored. Status is
//    computed by utils/eventStatus.js from the raw start and end.

export const SERVICE_SOURCE = 'supabase';

// The only enquiry source pages the Edge Function accepts are /datara,
// /datara/contact and /datara/partners. Both forms live on /datara/contact.
const ENQUIRY_SOURCE_PAGE = '/datara/contact';

// dataraApi.js fills missing text with these words. They are not real values.
const UNKNOWN_TEXT = /^(tbd|tba|to be announced|to be decided)$/i;
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function knownText(value) {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed && !UNKNOWN_TEXT.test(trimmed) ? trimmed : null;
}

function unwrap(result, what) {
  if (!result) throw new Error(`${what}: no response from the data service.`);
  if (result.error) throw result.error;
  return result.data;
}

// "2027-01-16T04:30:00+00:00" -> { date: '2027-01-16', time: '10:00' } in IST.
function splitIst(value) {
  const stamp = toISTStamp(value);
  if (!stamp) return { date: null, time: null };
  return {
    date: `${stamp.slice(0, 4)}-${stamp.slice(4, 6)}-${stamp.slice(6, 8)}`,
    time: `${stamp.slice(9, 11)}:${stamp.slice(11, 13)}`,
  };
}

/** Raw event rows in the agreed shape. */
export async function getEvents() {
  const events = unwrap(await api.getPublicEvents(), 'Events');
  return (Array.isArray(events) ? events : []).map((event) => {
    const start = splitIst(event.startAt);
    const end = splitIst(event.endAt);
    return {
      id: event.id,
      title: event.title,
      subtitle: event.subtitle || null,
      slug: event.slug,
      route: event.route || null,
      short_description: event.shortDescription || event.summary || null,
      description: event.description || event.summary || null,
      additional_details: event.additionalDetails || null,
      category: event.category || null,
      poster_url: event.poster || null,
      poster_alt: event.posterAlt || null,
      landscape_banner_url: event.landscapeBanner || null,
      landscape_banner_alt: event.landscapeBannerAlt || null,
      portrait_banner_url: event.portraitBanner || null,
      portrait_banner_alt: event.portraitBannerAlt || null,
      date_label: knownText(event.date),
      start_time_label: knownText(event.time),
      start_date: start.date,
      start_time: start.time,
      // A missing end stays missing, so open-ended events show TBD, never "Completed".
      end_date: end.date,
      end_time: end.time,
      venue: knownText(event.venue),
      eligibility: knownText(event.eligibility),
      registration_url: event.registrationUrl || null,
      display_order: Number.isFinite(Number(event.displayOrder)) ? Number(event.displayOrder) : null,
      status: PUBLISHED_STATUS,
      featured: Boolean(event.isFeatured),
      show_in_roadmap: event.showInRoadmap !== false,
    };
  });
}

/** Raw schedule rows. dataraApi groups by date, so the groups are flattened back to rows. */
export async function getSchedules() {
  const schedule = unwrap(await api.getPublicSchedules(), 'Schedule');
  const groups = schedule && Array.isArray(schedule.groups) ? schedule.groups : [];
  return groups.flatMap((group) =>
    (Array.isArray(group.items) ? group.items : []).map((item) => ({
      id: item.id,
      event_id: item.eventId || null,
      title: item.title,
      description: item.description || null,
      start_datetime: item.startAt || null,
      end_datetime: item.endAt || null,
      venue: knownText(item.venue),
      status: PUBLISHED_STATUS,
      display_order: item.displayOrder ?? null,
    }))
  );
}

/** Raw announcement rows. */
export async function getAnnouncements() {
  const rows = unwrap(await api.getPublicAnnouncements(), 'Announcements');
  return (Array.isArray(rows) ? rows : []).map((row) => ({
    id: row.id,
    title: row.title,
    summary: row.summary || '',
    body: row.body || '',
    category: row.category || '',
    status: PUBLISHED_STATUS,
    pinned: row.pinned === true,
    published_at: row.publishedAt || null,
    link_url: row.externalLink || null,
  }));
}

/** Raw partner rows. */
export async function getPartners() {
  const rows = unwrap(await api.getPublicPartners(), 'Partners');
  return (Array.isArray(rows) ? rows : []).map((row) => ({
    id: row.id,
    name: row.name,
    category: row.category || '',
    logo_url: row.logoUrl || null,
    website_url: row.websiteUrl || null,
    status: PUBLISHED_STATUS,
    display_order: row.displayOrder ?? null,
  }));
}

/**
 * Raw gallery rows. Images only: the lightbox cannot play video, so video rows
 * are left out instead of rendering as broken images.
 */
export async function getGallery() {
  const rows = unwrap(await api.getPublicGallery(), 'Gallery');
  return (Array.isArray(rows) ? rows : [])
    .filter((row) => !row.mediaType || row.mediaType === 'image')
    .map((row) => ({
      id: row.id,
      image_url: row.url || null,
      alt_text: row.alt || null,
      caption: row.caption || null,
      status: PUBLISHED_STATUS,
      display_order: row.displayOrder ?? null,
    }));
}

function normalizeApiAwardee(awardee) {
  return {
    id: awardee.id,
    category_id: awardee.categoryId || null,
    name: awardee.name,
    designation_or_role: awardee.designation || null,
    organization: awardee.organisation || null,
    bio: awardee.bio || null,
    achievement_summary: awardee.achievementSummary || null,
    photo_url: awardee.photoUrl || null,
    photo_alt: awardee.photoAlt || (awardee.name ? `${awardee.name} portrait` : null),
    edition_year: awardee.editionYear ?? null,
    display_order: awardee.displayOrder ?? 0,
    status: PUBLISHED_STATUS,
  };
}

/** Raw published award category and awardee rows from public views. */
export async function getAwards() {
  const awards = unwrap(await api.getPublicAwards(), 'Awards');
  const categories = awards && Array.isArray(awards.categories) ? awards.categories : [];
  const flatAwardees = awards && Array.isArray(awards.awardees) ? awards.awardees : [];

  return categories.map((row) => {
    const rawAwardees = Array.isArray(row.awardees)
      ? row.awardees
      : flatAwardees.filter((awardee) => awardee.categoryId === row.id);

    return {
      id: row.id,
      name: row.name,
      slug: row.slug,
      description: row.description || null,
      badge_url: row.badgeUrl || null,
      badge_alt: row.name ? `${row.name} badge` : null,
      display_order: row.displayOrder ?? 0,
      status: PUBLISHED_STATUS,
      awardees: rawAwardees.map(normalizeApiAwardee),
    };
  });
}

/** Public artists for a linked published event (`eventId` required). */
export async function getArtists({ eventId } = {}) {
  if (!eventId) return [];
  const options = UUID_REGEX.test(String(eventId)) ? { eventId: String(eventId) } : {};
  const rows = unwrap(await api.getPublicArtists(options), 'Artists');
  return (Array.isArray(rows) ? rows : []).map((artist) => ({
    id: artist.id,
    event_id: artist.eventId || null,
    name: artist.name,
    stage_name: artist.stageName || null,
    genre_or_role: artist.genreOrRole || null,
    bio: artist.bio || null,
    photo_url: artist.photoUrl || null,
    photo_alt: artist.photoAlt || null,
    banner_url: artist.bannerUrl || null,
    performance_start_at: artist.performanceStartAt || null,
    performance_end_at: artist.performanceEndAt || null,
    performance_time: knownText(artist.performanceTime),
    venue: knownText(artist.venue),
    social_links: artist.socialLinks || {},
    is_headliner: Boolean(artist.isHeadliner),
    display_order: artist.displayOrder ?? 0,
    status: PUBLISHED_STATUS,
  }));
}

/** Public technical pre-event competitions linked to `parentEventId`. */
export async function getTechnicalPreEvents({ parentEventId } = {}) {
  if (!parentEventId) return [];
  const options = UUID_REGEX.test(String(parentEventId))
    ? { parentEventId: String(parentEventId) }
    : {};
  const rows = unwrap(await api.getPublicTechnicalPreEvents(options), 'Technical Pre-Events');
  return (Array.isArray(rows) ? rows : []).map((comp) => ({
    id: comp.id,
    parent_event_id: comp.parentEventId || null,
    title: comp.title,
    slug: comp.slug,
    competition_type: comp.competitionType || null,
    short_description: comp.shortDescription || null,
    description: comp.description || null,
    poster_url: comp.poster || null,
    poster_alt: comp.posterAlt || null,
    landscape_banner_url: comp.landscapeBanner || null,
    landscape_banner_alt: comp.landscapeBannerAlt || null,
    portrait_banner_url: comp.portraitBanner || null,
    portrait_banner_alt: comp.portraitBannerAlt || null,
    competition_date: comp.competitionDate || null,
    start_time: comp.startTime || null,
    end_time: comp.endTime || null,
    timezone: comp.timezone || 'Asia/Kolkata',
    venue: knownText(comp.venue),
    eligibility: knownText(comp.eligibility),
    max_team_size: comp.maxTeamSize ?? null,
    rules_and_guidelines: comp.rulesAndGuidelines || null,
    participation_instructions: comp.participationInstructions || null,
    highlights: comp.highlights || null,
    prize_info: comp.prizeInfo || null,
    additional_details: comp.additionalDetails || null,
    registration_enabled: Boolean(comp.registrationEnabled),
    registration_url: comp.registrationUrl || null,
    registration_deadline: comp.registrationDeadline || null,
    registration_instructions: comp.registrationInstructions || null,
    coordinator_name: comp.coordinatorName || null,
    coordinator_email: comp.coordinatorEmail || null,
    coordinator_phone: comp.coordinatorPhone || null,
    display_order: comp.displayOrder ?? 0,
    status: PUBLISHED_STATUS,
  }));
}

/**
 * Submit a contact or sponsorship enquiry through the `submit-datara-enquiry`
 * Edge Function. Result: { ok: true } or
 * { ok: false, reason: 'rate_limited' | 'validation' | 'not_configured' | <code>, fieldErrors? }.
 */
export async function submitEnquiry(kind, values) {
  const payload = { ...values, sourcePage: ENQUIRY_SOURCE_PAGE };
  let result;
  if (kind === 'contact') result = await api.submitContactEnquiry(payload);
  else if (kind === 'sponsorship') result = await api.submitSponsorshipEnquiry(payload);
  else return { ok: false, reason: 'unknown_kind' };

  if (result && !result.error && result.data && result.data.accepted === true) {
    return { ok: true };
  }

  const error = (result && result.error) || new Error('Enquiry was not accepted.');
  if (/not configured/i.test(error.message || '')) return { ok: false, reason: 'not_configured' };
  if (error.code === 'RATE_LIMITED') return { ok: false, reason: 'rate_limited' };
  if (error.code === 'VALIDATION_ERROR') {
    return { ok: false, reason: 'validation', fieldErrors: error.fieldErrors || null };
  }
  return { ok: false, reason: error.code || 'error' };
}

/** Published builder page snapshot for `eventSlug`, or null if no published builder page exists. */
export async function getBuilderPageByEventSlug(eventSlug) {
  return unwrap(
    await builderApi.getPublicBuilderPageByEventSlug(eventSlug),
    'Event Builder Page'
  );
}

/** Published builder card detail page for `eventSlug` + `itemSlug`, or null if unavailable. */
export async function getBuilderCardDetail(eventSlug, itemSlug) {
  return unwrap(
    await builderApi.getPublicBuilderCardDetail(eventSlug, itemSlug),
    'Event Builder Card Detail'
  );
}
