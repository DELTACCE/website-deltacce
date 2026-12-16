# DATARA '27 integration layer

Everything the pages show now comes through one path:

```
Supabase views and Edge Function (frontend/src/services/dataraApi.js, Person 2)
  -> services/api/apiService.js (adapter)  -> selectors (visibility, ordering, status)
  -> hooks -> integration containers -> Person 1's components
```

With no Supabase env values in development or tests, `services/index.js` uses
`services/mock/mockService.js` instead. A production build never falls back to mock
data: without the env values the pages show their error state.

Person 1's components never fetch and never filter by status. The pages import
containers from `../integration`.

## Where each page gets its data

| Page | Container | Source |
|---|---|---|
| `DataraHome` | `CountdownContainer`, `EventCardsContainer` | `useCountdown`, `useEvents` |
| `DataraEvents` | `EventCardsContainer` | `useEvents` |
| `DataraSchedule` | `ScheduleContainer` | `useSchedule` |
| `DataraAnnouncements` | `AnnouncementsContainer` | `useAnnouncements` |
| `DataraPartners` | `PartnersContainer` | `usePartners` |
| `DataraGallery` | `GalleryContainer` (includes the lightbox) | `useGallery` |
| `DataraContact` | `ContactFormContainer`, `SponsorshipFormContainer` | `useEnquiryForm` |
| `DepartmentDay`, `ProShow`, `WomenInExcellence` | `EventStatusBadge`, `EventCalendarLinks` | `useEvents` |

Event cards keep Person 1's design content (`data/events.js`) and take only the
status from live data. `data/events.js`, `data/team.js` and `data/forms.js` are
still used by the pages. `data/schedule.js`, `data/announcements.js`,
`data/partners.js` and `data/gallery.js` are no longer imported by anything. The
same content now lives in `services/mock/mockData.js`.

## What each piece guarantees

- **Visibility:** only rows with `status = 'published'` are shown. Draft,
  scheduled, archived, unknown and missing statuses are hidden everywhere.
- **Time zone:** all dates and times are read and shown as Asia/Kolkata.
- **Event status:** Upcoming, Live or Completed from start and end. If an event
  has started but has no confirmed end (for example "15 Dec onwards"), the
  badge says TBD. No end is ever invented.
- **Schedule:** a row whose `start_datetime` is only a date (for example
  `2026-12-14`) shows its time as TBD and sorts after timed items on that day.
- **Countdown:** targets 10:00 IST on 16 Jan 2027 and switches to "live" until
  15:30 IST, then "concluded". Both times are in `config.js`.
- **Calendar:** links appear only when date, start time and end time are all
  set, and the event is not over.
- **Forms:** validation, a hidden honeypot named `website`, a 3 second minimum
  fill time and a 60 second cooldown. With no endpoint, the form status is
  `pending_backend`. A success message appears only when the service returns
  `{ ok: true }`.
- **Lightbox:** Esc closes, Left and Right Arrow navigate (wrapping), Tab stays
  inside, focus returns to the thumbnail, page scroll is locked while open.
- **Links and images:** only http(s) URLs are rendered. Gallery alt text is
  never empty.

## The real backend adapter

`services/api/apiService.js` exports the same six functions as the mock
(`getEvents`, `getSchedules`, `getAnnouncements`, `getPartners`, `getGallery`,
`submitEnquiry`) on top of Person 2's `dataraApi.js`. What it does:

- **Visibility:** the `datara_public_*` views already hide drafts, archived,
  unpublished, future-scheduled and expired rows, so every row that reaches the
  adapter is public and is marked `published` for the selectors.
- **Events:** `startAt` and `endAt` are split into IST date and time. A missing end
  stays missing, so an open-ended event reads TBD. Their `status` label is ignored
  and Upcoming, Live and Completed are computed by `utils/eventStatus.js`.
- **Unknown text:** "TBD", "TBA" and "To Be Announced" venues become empty.
- **Schedule:** their date groups are flattened to rows and regrouped by the
  selector. A session with no start time goes to "Date to be announced".
- **Gallery:** images only. Video rows are left out because the lightbox cannot play them.
- **Errors:** thrown, so each section shows its error state with a retry button.
- **Enquiries:** sent through the `submit-datara-enquiry` Edge Function with the
  source page `/datara/contact`. Results are `{ ok: true }` or `{ ok: false, reason }`
  where the reason is `rate_limited`, `validation` (with `fieldErrors`),
  `not_configured`, or the server error code. The form shows a clear message for each.

Event slugs in the database must match Person 1's cards: `department-day`,
`women-in-excellence`, `proshow`, `pre-events`, `hacknsky`. Otherwise the cards
fall back to their built-in status.

`__tests__/endToEnd.test.js` runs Person 2's real API functions on database-style
rows through the adapter, the selectors and the real pages, with only the Supabase
client faked. It has not been run against a live Supabase stack.

## Running the checks

From `frontend/`:

- `npm test -- --watchAll=false` runs every test, including route tests for all
  `/datara/*` pages and a smoke test of the whole app.
- `npx eslint src --ext .js,.jsx --max-warnings 0` lints everything.
- `npm run build` makes the production build.

`package.json` maps `react-router/dom` for Jest, and `src/setupTests.js`
provides `TextEncoder`, because Create React App's Jest 27 cannot load
react-router v7 without them.
