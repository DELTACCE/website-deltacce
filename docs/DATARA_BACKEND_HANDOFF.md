# DATARA '27 — Backend Integration & Operations Handoff

Prepared on branch `datara-admin` (latest checkpoint prior to handoff doc: `3c66698`).  
Module scope: Backend, PostgreSQL schema/RLS, Edge Functions, Service Layer, and Admin Dashboard for DATARA '27 integrated inside DELTA.

---

## 1. Backend Architecture

DATARA '27 shares the existing DELTA Supabase project and Supabase Auth user pool while remaining isolated from DELTA application tables, Storage buckets, policies, and admin routes:

- **Database Layer (`supabase/migrations/`):**
  - `20261211155930_datara_initial_schema.sql` — 12 core `datara_*` tables, 9 `datara_public_*` read views (`security_barrier = true`), role verification helpers, audit/actor/timestamp triggers, last-super-admin concurrency lock trigger, scheduled claim RPCs, restrictive grants, RLS policies, and Storage buckets/policies.
  - `20261212063245_datara_submit_enquiry_rpc.sql` — Atomic transaction-scoped advisory-lock rate-limiting RPC (`public.datara_submit_enquiry`).
  - `20261213120500_datara_proshow_event_banners_and_details.sql` — Additional event details and 16:9 / 9:16 banner columns on `datara_events` and `datara_public_events`.
  - `20261213194500_datara_technical_pre_events.sql` — `datara_technical_pre_events` competition table, RLS/grants, and `datara_public_technical_pre_events`.
  - `20261214213500_datara_event_builder.sql` — Reusable Event Builder (`datara_event_pages`, `datara_event_page_revisions`, `datara_event_sections`, `datara_event_section_items`, `datara_event_item_sections`, `datara_public_event_pages`, publish/unpublish RPCs).
  - `20261214233000_datara_builder_custom_media.sql` — Normalized `datara_builder_custom_media` table and `datara_hydrate_snapshot_custom_media` snapshot hydration.
  - `20261215233500_datara_scope_builder_dirty_triggers.sql` — Scopes Builder child dirty triggers to ignore metadata-only updates (`updated_by`, `updated_at`, `created_by`, `created_at`).
  - Reference canonical SQL: `supabase/datara_schema.sql` (19 tables, 11 public views).
- **Storage Buckets:**
  - `datara-private-staging` (`public = false`, 50 MiB max, JPEG/PNG/WebP/MP4/WebM/PDF only)
  - `datara-public-media` (`public = true`, 50 MiB max, JPEG/PNG/WebP/MP4/WebM/PDF only, anonymous listing disabled)
- **Supabase Edge Functions (`supabase/functions/`):**
  - `submit-datara-enquiry` (`verify_jwt = false`) — Public contact/sponsorship enquiry intake, validation, honeypot filtering, trusted IP extraction, server-side HMAC-SHA256 hashing (`DATARA_ENQUIRY_HMAC_SECRET`), and rate-limited RPC call.
  - `manage-datara-media` (`verify_jwt = true`) — Authenticated upload to private staging, file signature verification, staging-to-public promotion, superseded public/staging cleanup, and safe deletion across legacy content, technical pre-events, Event Builder sections/items, and `builder_custom_media`.
- **Frontend Service Modules (`frontend/src/services/`):**
  - `dataraApi.js` — Public read-only API + public enquiry submission + public media URL resolution.
  - `dataraAuth.js` — Admin login, logout, session check, database-backed role verification, and UI permission helper.
  - `dataraAdminApi.js` — Role-scoped CRUD across content modules (including Technical Pre-Events), enquiries workflow, read-only audit logs, and super-admin allowlist management.
  - `dataraMediaApi.js` — Upload, promotion, and deletion wrappers calling `manage-datara-media`.
  - `eventBuilderApi.js` — Event Builder page/section/card/detail-section/custom-media CRUD, draft preview resolution, and publish/unpublish/duplicate RPC wrappers.
- **Admin UI & Route Splitting (`frontend/src/datara/admin/`, `frontend/src/datara/routes/DataraRoutes.jsx`):**
  - Mounted in `frontend/src/datara/routes/DataraRoutes.jsx` at `/datara/admin/login` and `/datara/admin/*` using `React.lazy` and `Suspense` so public DATARA visitors do not download admin bundle chunks, while preserving public navigation (`DataraNavbar.jsx`, `DataraFooter.jsx`) and existing DELTA routes (`/admin`).

All event/schedule timestamps normalize cleanly to `Asia/Kolkata` (IST, `+05:30`).

---

## 2. Database Tables & Public Views

### Base Tables (RLS Enabled on All 19 Tables)

| Table | Purpose | Key Constraints / Features |
|---|---|---|
| `datara_admins` | Administrator allowlist (PK `user_id` FK `auth.users`) | Roles: `super_admin`, `admin`, `editor`; `is_active`; immutable `user_id`; last-active-`super_admin` advisory-lock protection |
| `datara_events` | Flagship Day, pre-events, ceremonies, general events | `slug` regex, statuses `draft\|published\|unpublished\|scheduled\|archived`, `chk_datara_events_no_staging_when_published`, 16:9 & 9:16 banner columns, lease columns |
| `datara_technical_pre_events` | Individual competitions under Technical Pre-Events | `parent_event_id` FK `datara_events`, unique `slug`, poster/banner slots, registration/coordinator fields |
| `datara_schedules` | Session schedule blocks | Nullable `event_id` (`ON DELETE RESTRICT`), `Asia/Kolkata` timestamps, statuses `draft\|published\|unpublished\|archived` |
| `datara_announcements` | Notices & pinned updates | Nullable `event_id`, `is_pinned`, `expires_at`, statuses including `scheduled`, `chk_datara_ann_no_staging_when_published`, lease columns |
| `datara_partners` | Sponsors & partners | `partner_type` (`sponsor\|partner\|institutional\|community\|media`), `logo_*`, HTTP(S) URL checks |
| `datara_gallery` | Photos and videos | Requires `alt_text`, `permission_confirmed`, and either `(media_bucket & media_path)` or `external_media_url` (`chk_datara_gallery_media_source`) |
| `datara_award_categories` | Women in Excellence categories | Unique `slug`, `badge_bucket`/`badge_path` |
| `datara_awardees` | Award recipients | Required `category_id` (`ON DELETE RESTRICT`), `edition_year` default `2027` |
| `datara_artists` | Pro Show performers | Headliner flag, `banner_bucket`/`banner_path`, stage `social_links` JSON object check, internal `access_notes` excluded from public view |
| `datara_site_settings` | Public/private JSONB config | Snake-case `setting_key`, `is_public` boolean |
| `datara_enquiries` | Contact & sponsorship inbox | `enquiry_type` (`contact\|sponsorship`), statuses `new\|in_review\|handled\|archived`, `client_ip_hash`, `client_email_hash` |
| `datara_audit_logs` | Append-only DB audit trail | PostgreSQL trigger-populated; preserves historical UUID without FK cascade; redacts enquiry PII & hashes |
| `datara_event_pages` | Event Builder page container (`legacy_custom` or `builder`) | Unique `event_id`, `published_revision_id`, `has_unpublished_changes`, `draft_version` |
| `datara_event_page_revisions` | Validated immutable published snapshots | `snapshot` JSONB checked against `datara-private-staging`; `status` `published\|archived` |
| `datara_event_sections` | Top-level Event Builder sections | 26 section types, `section_data` JSONB, `media_*` and landscape/portrait banner slots |
| `datara_event_section_items` | Card Collection items inside Builder sections | 4 card layouts, 5 action types, optional `detail_page_enabled` |
| `datara_event_item_sections` | Nested detail-page sections for Builder cards | Linked to `datara_event_section_items` |
| `datara_builder_custom_media` | Normalized media slots inside custom JSONB sections | Supports `artists`, `awards`, `awardees`, `gallery`, `image_carousel`, `partner_grid` |

### Public Read Views (`WITH (security_barrier = true)`, Owner `postgres`)

Public frontend pages must read ONLY these 11 views (never base tables):

1. `datara_public_events` — Published events, plus due scheduled events (`published_at <= now()`) with non-staging posters/banners.
2. `datara_public_technical_pre_events` — Published competitions linked to a public parent event with non-staging assets.
3. `datara_public_schedules` — Published schedules; excludes rows linked to non-public `event_id`.
4. `datara_public_announcements` — Published / due-scheduled unexpired announcements; excludes rows linked to non-public `event_id`.
5. `datara_public_partners` — Published partners.
6. `datara_public_gallery` — Published items with `permission_confirmed = TRUE`, non-staging media, and public parent event (if linked).
7. `datara_public_award_categories` — Published award categories with non-staging badges.
8. `datara_public_awardees` — Published awardees whose parent `category_id` is published and photo is non-staging.
9. `datara_public_artists` — Published artists with public parent event (if linked) and non-staging assets; omits internal `access_notes`.
10. `datara_public_site_settings` — Settings where `is_public = TRUE` (exposes `setting_key`, `setting_value`, `description`).
11. `datara_public_event_pages` — Active `builder`-mode published event pages with clean Revision snapshots (no `datara-private-staging`).

---

## 3. RLS & Role Permission Matrix

| Resource / Action | `anon` | Ordinary DELTA User (`authenticated`) | `editor` | `admin` | `super_admin` | `service_role` |
|---|---|---|---|---|---|---|
| `datara_public_*` Views (`SELECT`) | Allowed | Allowed | Allowed | Allowed | Allowed | Revoked |
| Content Tables `SELECT` (8 content tables) | Denied | Denied | Allowed (all rows) | Allowed | Allowed | Column-scoped (media/scheduler cols only) |
| Content Tables `INSERT` / `UPDATE` | Denied | Denied | Draft/Unpublished rows only | All statuses | All statuses | Media/Scheduler cols via column grants |
| Content Tables `DELETE` | Denied | Denied | Denied | Allowed | Allowed | Denied |
| `datara_site_settings` `SELECT` | Denied | Denied | `is_public = TRUE` only | All rows | All rows | Denied |
| `datara_site_settings` `INSERT` / `UPDATE` / `DELETE` | Denied | Denied | Denied | Allowed | Allowed | Denied |
| `datara_enquiries` `SELECT` / `UPDATE` / `DELETE` | Denied | Denied | Denied | Allowed | Allowed | Denied (RPC only) |
| `datara_enquiries` `INSERT` | Denied | Denied | Denied | Denied | Denied | Via `datara_submit_enquiry` RPC only |
| `datara_audit_logs` `SELECT` | Denied | Denied | Denied | Allowed | Allowed | Denied |
| `datara_admins` `SELECT` | Denied | Denied (empty) | Own record only | All rows | All rows | `user_id, role, is_active` only |
| `datara_admins` `INSERT` / `UPDATE` / `DELETE` | Denied | Denied | Denied | Denied | Allowed (last active `super_admin` protected) | Denied |
| `manage-datara-media` (`upload` staging) | `401` | `403` | Allowed (staging on `draft`/`unpublished`) | Allowed | Allowed | Internal execution |
| `manage-datara-media` (`promote` / `delete`) | `401` | `403` | `403` | Allowed | Allowed | Internal execution |

Key database safeguards:
- All `SECURITY DEFINER` helpers execute with `SET search_path = ''`, schema-qualified references, and `postgres` ownership.
- Ordinary DELTA users using the `authenticated` role are explicitly denied by `is_datara_admin()` / `has_datara_role()`.

---

## 4. Public API (`frontend/src/services/dataraApi.js`)

Every read/submission function returns `{ data, error }`.

| Function | Signature / Options | Normalized Return Shape (`data`) |
|---|---|---|
| `getPublicEvents` | `({ category, featuredOnly } = {})` | Array of `{ id, number, slug, route, title, subtitle, category, categoryKey, shortDescription, summary, description, poster, posterAlt, startAt, endAt, date, time, timezone, venue, eligibility, registrationUrl, isFeatured, displayOrder, publishStatus, publishedAt }` (no computed `status` label; UI/adapter derives timing status cleanly when `endAt` is `null`) |
| `getPublicEventBySlug` | `(slug)` | Single normalized event object or `null` when not found |
| `getPublicSchedules` | `({ eventId } = {})` | `{ groups: [{ dateKey, dateLabel, items: [{ id, eventId, title, description, startAt, endAt, startTime, endTime, timeLabel, timezone, venue, speakerOrLead, displayOrder }] }], isEmpty }` (grouped in `Asia/Kolkata`) |
| `getPublicAnnouncements` | `({ category, limit = 50 } = {})` | Array of `{ id, eventId, title, slug, summary, body, category, categoryKey, mediaUrl, mediaAlt, attachmentUrl, externalLink, pinned, publishedAt, expiresAt }` |
| `getPublicPartners` | `({ partnerType } = {})` | Array of `{ id, name, partnerType, tier, category, logoUrl, logoAlt, websiteUrl, description, displayOrder }` |
| `getPublicGallery` | `({ album, mediaType, featuredOnly = false } = {})` | Array of `{ id, eventId, title, caption, alt, mediaType, album, url, thumbnailUrl, mimeType, fileSizeBytes, width, height, durationSeconds, isFeatured, displayOrder }` |
| `getPublicAwards` | `()` | `{ categories: [{ id, name, slug, description, badgeUrl, displayOrder, awardees: [...] }], awardees: [{ id, categoryId, name, designation, organisation, bio, achievementSummary, photoUrl, photoAlt, editionYear, displayOrder }] }` |
| `getPublicArtists` | `({ eventId } = {})` | Array of `{ id, eventId, name, stageName, genreOrRole, bio, photoUrl, photoAlt, bannerUrl, performanceStartAt, performanceEndAt, performanceTime, venue, socialLinks, isHeadliner, displayOrder }` |
| `getPublicSiteSettings` | `()` | Allowlisted object extracted by key (`hacknsky_url`, `delta_url`, `contact_email`, `official_links`, `social_links`, `event_dates`, `venue_info`, `coordinators`, `registration_status`) |
| `resolvePublicMediaUrl` | `(bucket, path, externalUrl = null)` | Safe HTTPS/HTTP URL or Supabase public bucket URL; returns `null` for `datara-private-staging` or invalid URL schemes |
| `submitContactEnquiry` | `({ name, email, subject, message, website, sourcePage })` | `{ accepted: true, message }` or structured validation/rate-limit error (`error.fieldErrors`) |
| `submitSponsorshipEnquiry` | `({ name, organisation, organization_name, email, phone, sponsorshipInterest, message, website, sourcePage })` | `{ accepted: true, message }` or structured validation/rate-limit error (`error.fieldErrors`) |

Also exported constants: `DATARA_TIMEZONE`, `DATARA_PUBLIC_MEDIA_BUCKET`, `DATARA_PRIVATE_STAGING_BUCKET`, `ALLOWED_PUBLIC_SITE_SETTING_KEYS`.

---

## 5. Authentication Workflow (`frontend/src/services/dataraAuth.js`)

1. **`signInDataraAdmin(email, password)`**: Signs in via `supabase.auth.signInWithPassword`, validates user via `getUser()`, queries their `datara_admins` row (`is_active = true`, valid role). If the authenticated user is not an active DATARA admin (e.g., an ordinary DELTA account), calls `signOut()` immediately and returns an authorization error. Returns `{ user, session, role, adminProfile, error }`.
2. **`verifyCurrentDataraAdmin()`**: Checks live session via `supabase.auth.getSession()` + `supabase.auth.getUser()`, queries `datara_admins`, and returns `{ isAuthorized, role, adminProfile, error }` (distinguishing auth vs network/configuration errors cleanly).
3. **`getDataraSession()`**: Retrieves and server-verifies `{ session, user, error }`.
4. **`signOutDataraAdmin()`**: Terminates the active Supabase Auth session cleanly (`{ error }`).
5. **`hasDataraPermission(role, action)`**: UI visibility guard matching `DATARA_ROLES` and `DATARA_PERMISSIONS`. Database RLS remains the authoritative security boundary.

---

## 6. Admin CRUD API (`frontend/src/services/dataraAdminApi.js`)

All functions return `{ data, error }` and reject prohibited system-managed fields (`id`, `created_by`, `updated_by`, `created_at`, `updated_at`, `scheduler_claim_token`, `scheduler_claimed_until`, `client_ip_hash`, `client_email_hash`, `handled_by`). List endpoints support pagination `{ limit = 50, offset = 0 }` (`limit` 1–100).

- **Events:** `listAdminEvents`, `createAdminEvent`, `updateAdminEvent`, `deleteAdminEvent`
- **Schedules:** `listAdminSchedules`, `createAdminSchedule`, `updateAdminSchedule`, `deleteAdminSchedule`
- **Announcements:** `listAdminAnnouncements`, `createAdminAnnouncement`, `updateAdminAnnouncement`, `deleteAdminAnnouncement`
- **Partners:** `listAdminPartners`, `createAdminPartner`, `updateAdminPartner`, `deleteAdminPartner`
- **Gallery:** `listAdminGallery`, `createAdminGalleryItem`, `updateAdminGalleryItem`, `deleteAdminGalleryItem`
- **Award Categories:** `listAdminAwardCategories`, `createAdminAwardCategory`, `updateAdminAwardCategory`, `deleteAdminAwardCategory`
- **Awardees:** `listAdminAwardees`, `createAdminAwardee`, `updateAdminAwardee`, `deleteAdminAwardee`
- **Artists:** `listAdminArtists`, `createAdminArtist`, `updateAdminArtist`, `deleteAdminArtist`
- **Site Settings:** `listAdminSiteSettings`, `createAdminSiteSetting`, `updateAdminSiteSetting`, `deleteAdminSiteSetting`
- **Enquiries:** `listEnquiries`, `getEnquiryById`, `updateEnquiryStatus`, `deleteEnquiry` (IP/email hashes stripped)
- **Audit Logs (Read-Only):** `listAuditLogs`
- **Admin Allowlist (`super_admin` only for mutations):** `listDataraAdmins`, `createDataraAdmin`, `updateDataraAdmin`, `deleteDataraAdmin`

---

## 7. Edge Function Endpoints & Request Formats

### A. `POST /functions/v1/submit-datara-enquiry`
- **Config:** `verify_jwt = false` (`supabase/config.jsonc`)
- **Accepted Content-Type:** `application/json`, max body `16 KiB`
- **Request Fields:**
  - Common: `enquiry_type` (`"contact"` | `"sponsorship"`), `name` (2–120), `email` (valid <= 255), `message` (10–4000), optional `website` (honeypot — non-empty triggers silent `200` without insert), optional `source_page` (allowlisted `/datara`, `/datara/contact`, `/datara/partners`)
  - Contact: optional `subject` (<= 200)
  - Sponsorship: required `organisation` or `organization_name` (2–200), optional `phone` (7–30), optional `sponsorship_interest` (<= 150)
- **Rate Limits & Fingerprinting:** Gateway-extracted client IP + normalized email hashed with keyed HMAC-SHA256 (`DATARA_ENQUIRY_HMAC_SECRET`), enforced atomically in `public.datara_submit_enquiry`: **5 / 15 min per IP** and **3 / 60 min per email**.
- **Responses:** `200` `{ accepted: true, message }`, `400` validation/untrusted IP, `413` body too large, `415` non-JSON, `429` `{ code: "RATE_LIMITED", ... }`, `500` server error.

### B. `POST | DELETE /functions/v1/manage-datara-media`
- **Config:** `verify_jwt = true` (`supabase/config.jsonc`)
- **Authorization:** Requires valid Supabase Auth Bearer JWT referencing an active `datara_admins` account.
- **Supported `entityType` / `slot` combinations:**
  - `event`: `poster`
  - `announcement`: `media`, `attachment`
  - `partner`: `logo`
  - `gallery`: `media`, `thumbnail`
  - `award_category`: `badge`
  - `awardee`: `photo`
  - `artist`: `photo`, `banner`
- **Actions:**
  - **Upload (`POST multipart/form-data`):** fields `action="upload"`, `entityType`, `entityId`, `slot`, `file`. Validates extension, MIME type, actual file signature/magic bytes, and size (`<= 50 MiB`); stores in `datara-private-staging`. Allowed for `editor`, `admin`, `super_admin` (`editor` limited to `draft`/`unpublished` records).
  - **Promote (`POST application/json`):** `{ action: "promote", entityType, entityId, slot }`. Copies staged asset to `datara-public-media`, updates entity DB columns, and removes staged file. `admin` / `super_admin` only (`403` for `editor`).
  - **Delete (`POST` or `DELETE application/json`):** `{ action: "delete", entityType, entityId, slot }`. Clears DB slot and removes stored object; returns `409` (`PUBLISHED_MEDIA_PROTECTED`) if target record is currently `published`. `admin` / `super_admin` only.

---

## 8. Media Upload Workflow (`frontend/src/services/dataraMediaApi.js`)

Exported constants and service functions:
- `DATARA_MEDIA_MAX_BYTES` (`52428800` bytes / 50 MiB)
- `ALLOWED_DATARA_MEDIA_MIME_TYPES` (`image/jpeg`, `image/png`, `image/webp`, `video/mp4`, `video/webm`, `application/pdf`)
- `uploadDataraMedia({ file, entityType, entityId, slot })`
- `promoteStagingMedia({ entityType, entityId, slot })`
- `deleteDataraMedia({ entityType, entityId, slot })`

Workflow:
1. Create/save the content record as `draft` first so it has an `entityId` UUID. (For `gallery`, satisfy `chk_datara_gallery_media_source` on initial creation with an `external_media_url` if no stored file is linked yet.)
2. Upload the file using `uploadDataraMedia({ file, entityType, entityId, slot })` — stored strictly in private `datara-private-staging`.
3. Preview staged assets only inside the authenticated admin UI via short-lived `supabase.storage.from('datara-private-staging').createSignedUrl(...)`.
4. An `admin` or `super_admin` promotes the asset with `promoteStagingMedia({ entityType, entityId, slot })` into `datara-public-media`.
5. Publish the content record (`chk_datara_*_no_staging_when_published` rejects publishing while any slot remains in staging).
6. To clear an attached slot on an unpublished/draft item, call `deleteDataraMedia({ entityType, entityId, slot })` (published records return `409` `PUBLISHED_MEDIA_PROTECTED`).

---

## 9. Required Environment Variable Names

Never commit `.env*` files or expose secret values in frontend code.

- **Frontend (`frontend/.env.local` for local dev):**
  - `REACT_APP_SUPABASE_URL`
  - `REACT_APP_SUPABASE_ANON_KEY`
- **Supabase Edge Functions (`supabase/functions/.env` locally / Supabase Edge Function secrets on deploy):**
  - `SUPABASE_URL` *(auto-injected on hosted Supabase)*
  - `SUPABASE_SERVICE_ROLE_KEY` *(or `SUPABASE_SECRET_KEY` / `SUPABASE_SECRET_KEYS` / `SUPABASE_INTERNAL_SECRET_KEY`; auto-injected on hosted Supabase)*
  - `DATARA_ENQUIRY_HMAC_SECRET` (minimum 32 characters; server-side HMAC-SHA256 secret required by `submit-datara-enquiry` for IP/email rate-limit hashes)
  - `DATARA_ALLOWED_ORIGINS` (strict comma-separated CORS origin allowlist enforced by `submit-datara-enquiry` and `manage-datara-media`; initial development value: `http://localhost:3000`; production origin update `[PENDING]` until website host/URL is decided)
  - `DATARA_PUBLIC_SUPABASE_URL` (optional override used by `manage-datara-media` when constructing `publicUrl`; only needed if overriding the default API URL)
  - `DATARA_TRUST_CF_HEADER` (optional `"true"` in `submit-datara-enquiry` only behind an authenticated Cloudflare proxy)

---

## 10. Local Supabase Setup, Seed Fixtures & Verification

See [supabase/README.md](../supabase/README.md) for the full, copy-paste PowerShell (+ Bash equivalent) local bootstrap guide using `supabase/config.jsonc` (Supabase CLI `3.6.0`). Summary:

1. Start local Supabase containers from repo root (`supabase/config.jsonc` is validated natively via `npx.cmd supabase config validate`):
   ```powershell
   npx.cmd supabase start
   ```
2. Verify status and confirm all 7 DATARA migrations (`20261211155930` through `20261215233500`) are applied:
   ```powershell
   npx.cmd supabase migration up
   npx.cmd supabase migration list
   ```
3. Configure local Edge Function env variables in untracked `supabase/functions/.env` (variable names only in docs; never commit secret values) and serve both functions (`submit-datara-enquiry` & `manage-datara-media`):
   ```powershell
   npx.cmd supabase functions serve --env-file supabase/functions/.env
   ```
4. **Seed & Cleanup Fixtures (Idempotent, Collision-Guarded):**
   - Load deterministic DATARA seed data (`supabase/seed_datara.sql`, UTF-8 safe redirection on Windows PowerShell 5.1):
     ```powershell
     cmd /c "docker exec -i supabase_db_deltacce-pre-events psql -U postgres -d postgres -v ON_ERROR_STOP=1 < supabase\seed_datara.sql"
     ```
   - Upload the `64x64` PNG gallery fixture (`supabase/seed-assets/datara-seed-fixture.png`) to local `datara-public-media`:
     ```powershell
     npx.cmd supabase storage --experimental cp supabase/seed-assets/datara-seed-fixture.png ss:///datara-public-media/seed/datara-seed-fixture.png --content-type image/png
     ```
   - Clean up ONLY deterministic seed records, trigger logs, and the uploaded fixture without touching real content or baseline audit logs:
     ```powershell
     npx.cmd supabase storage --experimental rm ss:///datara-public-media/seed/datara-seed-fixture.png --yes
     cmd /c "docker exec -i supabase_db_deltacce-pre-events psql -U postgres -d postgres -v ON_ERROR_STOP=1 < supabase\seed_datara_cleanup.sql"
     ```
5. **Query Public Views & Test Enquiries Locally (Using Only `ANON_KEY` for Public Flows):**
   - Extract `ANON_KEY` via `(npx.cmd supabase status -o json | ConvertFrom-Json).ANON_KEY` (never expose `SERVICE_ROLE_KEY` or HMAC secrets).
   - Query any `datara_public_*` view (for example `GET http://127.0.0.1:54321/rest/v1/datara_public_events?select=slug,title,status,start_at,end_at&order=display_order.asc` with `apikey` and `Authorization: Bearer <ANON_KEY>` headers).
   - Submit test `contact` (`enquiry_type`, `name`, `email`, `subject`, `message`, `source_page`) or `sponsorship` (`enquiry_type`, `name`, `organisation`, `email`, `phone`, `sponsorship_interest`, `message`, `source_page`) JSON payloads to `POST http://127.0.0.1:54321/functions/v1/submit-datara-enquiry`.
   - Confirm `anon` is denied (`HTTP 401`, Postgres `42501`) on `GET /rest/v1/datara_enquiries`, whereas signing in as a local `super_admin` or `admin` returns `HTTP 200` with the submitted rows.
6. **First Super-Admin Bootstrap (one-time via trusted DB connection):**
   - Create the target user in local Supabase Auth (`/auth/v1/signup` or Studio — interactive password prompt recommended; never store credentials in Git) and note their UUID.
   - Insert directly via trusted `postgres` connection (`psql` / Studio SQL Editor):
     ```sql
     INSERT INTO public.datara_admins (user_id, email, full_name, role, is_active)
     VALUES ('<EXISTING_AUTH_USER_UUID>', '<EMAIL>', '<FULL_NAME>', 'super_admin', TRUE);
     ```
7. Print `REACT_APP_SUPABASE_URL` and `REACT_APP_SUPABASE_ANON_KEY` cleanly for untracked `frontend/.env.local`, start `cd frontend; npm.cmd start`, and visit `/datara/admin/login`.

---

## 10B. Hosted Supabase Deployment Sequence `[PENDING — Not Executed]`

Target: the existing hosted Supabase project used by DELTA (`<HOSTED_PROJECT_REF>` placeholder). The React website hosting provider and final production website URL are not yet decided. See [supabase/README.md](../supabase/README.md#hosted-supabase-deployment-sequence-pending--not-executed) for full context. Do **not** push local seed data to production.

1. **Authenticate (`[PENDING]`):**
   ```powershell
   npx.cmd supabase login
   ```
2. **Link existing hosted DELTA project (`[PENDING]`):**
   ```powershell
   npx.cmd supabase link --project-ref <HOSTED_PROJECT_REF>
   ```
3. **Review migration state and pending migrations (`[PENDING]`):**
   ```powershell
   npx.cmd supabase migration list --remote
   npx.cmd supabase db push --dry-run --remote
   ```
4. **Apply migrations (`[PENDING]`):**
   ```powershell
   npx.cmd supabase db push --remote
   npx.cmd supabase migration list --remote
   ```
5. **Generate HMAC secret & set hosted secrets (`[PENDING]` — never store values in Git):**
   - `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` are auto-provided by the hosted Supabase runtime.
   - Generate `DATARA_ENQUIRY_HMAC_SECRET` (>= 32 chars) in the operator terminal and set initial `DATARA_ALLOWED_ORIGINS` to `http://localhost:3000`:
     ```powershell
     $hmacBytes = New-Object byte[] 32
     [System.Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($hmacBytes)
     $DATARA_HMAC_SECRET = ($hmacBytes | ForEach-Object { $_.ToString('x2') }) -join ''

     npx.cmd supabase secrets set `
       "DATARA_ENQUIRY_HMAC_SECRET=$DATARA_HMAC_SECRET" `
       "DATARA_ALLOWED_ORIGINS=http://localhost:3000"

     $DATARA_HMAC_SECRET = $null
     ```
   - **Eventual production origin update (`[PENDING]` until website host/URL is decided):**
     ```powershell
     npx.cmd supabase secrets set "DATARA_ALLOWED_ORIGINS=http://localhost:3000,https://<PRODUCTION_FRONTEND_DOMAIN>"
     ```
6. **Deploy both Edge Functions (`[PENDING]`):**
   ```powershell
   npx.cmd supabase functions deploy submit-datara-enquiry --no-verify-jwt
   npx.cmd supabase functions deploy manage-datara-media
   ```
7. **Verify deployed functions & secret configuration (`[PENDING]`):**
   ```powershell
   npx.cmd supabase functions list
   npx.cmd supabase secrets list
   ```
8. **Run hosted enquiry tests & bootstrap first hosted `super_admin` (`[PENDING]`):**
   - Create the hosted admin (`auth.users` + `public.datara_admins`) via trusted hosted SQL Editor.
   - Test `POST https://<HOSTED_PROJECT_REF>.supabase.co/functions/v1/submit-datara-enquiry` with both `contact` and `sponsorship` payloads and `-H "Origin: http://localhost:3000"` (or `https://<PRODUCTION_FRONTEND_DOMAIN>` once selected).
   - Confirm `anon` is denied on `/rest/v1/datara_enquiries` (`HTTP 401`) and authorised admin JWT reads return `HTTP 200`, then remove test enquiry rows.

---

## 11. Testing Instructions

- **DATARA Unit & Admin Dashboard Jest/RTL Suites (13 passing tests across 2 suites):**
  - `src/datara/admin/__tests__/DataraAdminDashboard.test.jsx` — **11 tests** covering role guards, login validation, editor/admin/super_admin permissions, enquiries PII redaction, media flow UI checks, theme persistence, and padded search inputs. *(Preserves the temporary `react-router/dom` virtual mock cleanly inside the file until PR merge.)*
  - `src/services/__tests__/dataraApi.test.js` — **2 tests** verifying `getPublicEvents` and `getPublicEventBySlug` preserve raw `startAt`, `endAt` (`null` on `pre-events`), `publishStatus`, and `Asia/Kolkata` formatting without computing a false `Upcoming` status label.
  ```powershell
  cd frontend
  $env:CI='true'
  npx.cmd react-scripts test src/datara/admin/__tests__/DataraAdminDashboard.test.jsx src/services/__tests__/dataraApi.test.js --runInBand --watchAll=false --verbose
  ```
- **Frontend ESLint (Zero Warnings/Errors Policy):**
  ```powershell
  cd frontend
  npx.cmd eslint src --ext .js,.jsx --max-warnings 0
  ```
- **Database Schema Lint:**
  ```powershell
  npx.cmd supabase db lint --local
  ```
- **Production Frontend Build (Code-Split Admin Chunks):**
  ```powershell
  cd frontend
  npm.cmd run build
  ```
- **Windows PowerShell HTTP Probing Note:** On Windows PowerShell 5.1, use `curl.exe` explicitly (since `curl` aliases `Invoke-WebRequest`) or `Invoke-WebRequest -UseBasicParsing` / Node `fetch(..., { signal: AbortSignal.timeout(3000) })`.

---

## 12. Known Limitations

1. **CRA 5 / Jest 27 + React Router v7 Subpath Exports:** Stock `react-scripts test` fails on modules importing `react-router-dom@^7.18.1` (such as pre-existing `frontend/src/App.test.js`) with `Cannot find module 'react-router/dom'` unless mapped inside a test setup (preserved cleanly in `DataraAdminDashboard.test.jsx` until `Integration-(Aibel-Bejoy)` merges).
2. **Cold-Start Local Setup & Bash Commands Remain Unverified From Scratch:** While individual migrations, seed/cleanup scripts, `supabase functions serve`, public view REST checks, and `submit-datara-enquiry` submissions passed against an already-running Windows local stack, a cold clean-machine `npx.cmd supabase start` from zero containers/volumes and native macOS/Linux Bash runs have not yet been executed.
3. **Authenticated `manage-datara-media` Upload/Promotion Verification:** Live authenticated multipart file upload and promotion through `manage-datara-media` remain unverified in the latest Batch 1/2 verification runs (runtime binding and unauthenticated `401` JWT rejection were verified, alongside Jest service mock coverage in `DataraAdminDashboard.test.jsx`).
4. **Scheduled Media Publication Limitation:** Scheduled media publication is not supported at launch; admins must publish media manually when it is ready to go live. *(Due `scheduled` events and announcements with `published_at <= now()` whose media slots are empty or already promoted to `datara-public-media` are published cleanly by `datara_public_events` and `datara_public_announcements`; only automated cron-based promotion of unpublished media from `datara-private-staging` via `datara_claim_due_scheduled_events` / `datara_claim_due_scheduled_announcements` is not active at launch.)*
5. **Hosted Deployment & End-to-End Tests Pending:** Cloud/hosted Supabase project linking, `db push --remote`, Edge Function deployments, `DATARA_ALLOWED_ORIGINS` production URL update, hosted secrets setup, and hosted enquiry tests remain **`[PENDING]`** until deployment is approved and the final React website URL exists.

---

## 13. Frontend Integration Architecture (`Integration-(Aibel-Bejoy)`)

Frontend integration on `Integration-(Aibel-Bejoy)` happens through **Bejoy's adapter layer built on top of `frontend/src/services/dataraApi.js`**, preserving all database views, RLS boundaries, and admin route separation:

1. **Adapter Contract on Top of `dataraApi.js`:**
   - Every public read/enquiry function in `dataraApi.js` returns `{ data, error }` and reads strictly from the nine `datara_public_*` PostgreSQL views (`datara_public_events`, `datara_public_schedules`, `datara_public_announcements`, `datara_public_partners`, `datara_public_gallery`, `datara_public_award_categories`, `datara_public_awardees`, `datara_public_artists`, `datara_public_site_settings`), never base tables or `datara-private-staging`.
   - Event timing status (`Upcoming`, `Live`, `Completed`, or ongoing/`From ...` when `endAt` is `null`, as with `pre-events`) is calculated by **Bejoy's adapter** using the raw `startAt`, `endAt`, `date`, `time`, and `timezone` (`Asia/Kolkata`) returned by `getPublicEvents` / `getPublicEventBySlug`. Missing end timestamps remain `null` and are never guessed by `dataraApi.js`.
2. **Enquiry Submissions & Anti-Spam Handling:**
   - Wire contact and sponsorship submissions to `submitContactEnquiry(...)` and `submitSponsorshipEnquiry(...)` (which invoke `submit-datara-enquiry`), display server `error.fieldErrors` and `429` `RATE_LIMITED` feedback cleanly, and keep the hidden `website` honeypot field intact.
3. **Public Media URLs & Assets:**
   - Use normalized URL fields returned by `dataraApi.js` (`poster`, `logoUrl`, `url`, `thumbnailUrl`, `photoUrl`, `bannerUrl`, `badgeUrl`) or `resolvePublicMediaUrl(...)`; never expose `datara-private-staging` URLs on public pages.
4. **Local Verification Workflow:**
   - Use `supabase/seed_datara.sql` and `supabase/seed-assets/datara-seed-fixture.png` per [supabase/README.md](../supabase/README.md) to populate deterministic `published`, `scheduled`, `draft`, `unpublished`, `archived`, and `permission_confirmed` states locally when testing the adapter end-to-end.
5. **UI States & Lazy Admin Separation:**
   - Public pages continue using existing loading/empty/error states without downloading the `/datara/admin/*` code-split bundles loaded on demand by `DataraRoutes.jsx`.
