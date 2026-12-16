# DATARA '27 — Local Supabase Setup & Verification Guide

This directory contains the local Supabase configuration, database migrations, Edge Functions, idempotent DATARA seed/cleanup SQL scripts, and deterministic gallery image fixture for the DATARA '27 module inside the DELTA repository.

- **Configuration File:** `supabase/config.jsonc` (natively validated and loaded by Supabase CLI `3.6.0`; no separate `config.toml` is needed).
- **Security Note:** Never commit `.env`, `.env.local`, `supabase/functions/.env`, passwords, service-role keys, or HMAC secrets to Git. Existing DELTA tables, policies, and buckets are preserved separately from DATARA.

---

## 1. Required Tools & Verified Versions

Verify these prerequisites on Windows (PowerShell 5.1+ or 7+) before starting:

| Tool | Command | Verified Version |
|---|---|---|
| Docker Desktop | `docker --version` | `29.10.1` (must be running) |
| Node.js | `node --version` | `v22.23.2` |
| npm | `npm.cmd --version` | `10.9.8` |
| Supabase CLI | `npx.cmd supabase --version` | `3.6.0` |
| cURL (Windows native) | `curl.exe --version` | `8.22.0` |

> **PowerShell Note:** In Windows PowerShell 5.1, `curl` is an alias for `Invoke-WebRequest`. Always use `curl.exe` explicitly when running curl commands.

Verify `supabase/config.jsonc` is valid:

```powershell
npx.cmd supabase config validate
```

---

## 2. Start the Local Supabase Stack

Ensure Docker Desktop is running, then start the local stack from the repository root:

```powershell
npx.cmd supabase start
```

> **macOS / Linux:** Omit `.cmd` (`npx supabase start`).

### Prepare Untracked Local Edge Function Env (`supabase/functions/.env`)

Before serving Edge Functions in Step 7, create `supabase/functions/.env` locally (do not commit it) with the variables read by `submit-datara-enquiry` and `manage-datara-media`:

- `SUPABASE_URL` — `http://127.0.0.1:54321` (used by both Edge Functions)
- `SUPABASE_SERVICE_ROLE_KEY` — read from local stack status in memory (or use `SUPABASE_SECRET_KEY` / `SUPABASE_SECRET_KEYS`); used by both Edge Functions—keep local only and never print, share, or commit it
- `DATARA_ENQUIRY_HMAC_SECRET` — locally generated random secret (>= 32 characters) required by `submit-datara-enquiry` for keyed IP/email HMAC hashing
- `DATARA_ALLOWED_ORIGINS` — `http://localhost:3000,http://127.0.0.1:3000` (CORS allowlist for both Edge Functions)
- `DATARA_PUBLIC_SUPABASE_URL` — `http://127.0.0.1:54321` (used by `manage-datara-media` to build public media URLs)
- `DATARA_TRUST_CF_HEADER` — omit locally (optional `"true"` only behind a verified Cloudflare proxy)

To generate `supabase/functions/.env` directly in PowerShell without printing `SERVICE_ROLE_KEY` or HMAC secrets to the terminal:

```powershell
$st = npx.cmd supabase status -o json | ConvertFrom-Json
$hmacBytes = New-Object byte[] 32
[System.Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($hmacBytes)
$hmacSecret = ($hmacBytes | ForEach-Object { $_.ToString('x2') }) -join ''
$envLines = @(
  "SUPABASE_URL=$($st.API_URL)"
  "SUPABASE_SERVICE_ROLE_KEY=$($st.SERVICE_ROLE_KEY)"
  "DATARA_ENQUIRY_HMAC_SECRET=$hmacSecret"
  "DATARA_ALLOWED_ORIGINS=http://localhost:3000,http://127.0.0.1:3000"
  "DATARA_PUBLIC_SUPABASE_URL=$($st.API_URL)"
) -join "`n"
[System.IO.File]::WriteAllText(
  "$PWD\supabase\functions\.env",
  "$envLines`n",
  [System.Text.UTF8Encoding]::new($false)
)
$hmacSecret = $null; $st = $null
"Wrote untracked supabase/functions/.env"
```

---

## 3. Apply All Migrations

`npx.cmd supabase start` runs local migrations automatically on first boot. Run `migration up` and `migration list` to confirm both DATARA migrations (`20261211155930` and `20261212063245`) are applied:

```powershell
npx.cmd supabase migration up
npx.cmd supabase migration list
```

---

## 4. Run the Seed Script

Load the deterministic DATARA seed fixtures (`supabase/seed_datara.sql`). Run via `cmd /c` redirection on Windows PowerShell 5.1 so UTF-8 characters (`—`, `–`, `’`, `₹`, `·`) are piped without Windows-1252 transcoding:

```powershell
cmd /c "docker exec -i supabase_db_deltacce-pre-events psql -U postgres -d postgres -v ON_ERROR_STOP=1 < supabase\seed_datara.sql"
```

> **macOS / Linux (Bash):**
> ```bash
> docker exec -i supabase_db_deltacce-pre-events psql -U postgres -d postgres -v ON_ERROR_STOP=1 < supabase/seed_datara.sql
> ```

Re-running `supabase/seed_datara.sql` is idempotent and updates only the deterministic seed UUIDs (`00000000-0000-4027-8000-000000000xxx`) without duplicating records or overwriting non-seed data.

### Optional: Event Builder Test Showcase (Local Draft Only)

To seed one non-public `draft` General Event (`DATARA General Event Showcase`, slug `datara-general-event-showcase`) covering all 26 Event Builder section types, all 4 card layouts, all 5 card actions, a 10-section individual card detail page, and 37 staged fixtures in `datara-private-staging` only:

```powershell
node supabase/seed_datara_showcase_event.js
```

Remove the showcase fixture cleanly when finished testing:

```powershell
node supabase/seed_datara_showcase_event.js --cleanup
```

---

## 5. Upload the Gallery Fixture to Local `datara-public-media`

Upload the small PNG seed fixture (`supabase/seed-assets/datara-seed-fixture.png`, `64x64`, `420` bytes) to `datara-public-media` at `seed/datara-seed-fixture.png`:

```powershell
npx.cmd supabase storage --experimental cp supabase/seed-assets/datara-seed-fixture.png ss:///datara-public-media/seed/datara-seed-fixture.png --content-type image/png
```

Confirm the uploaded public image resolves (`HTTP 200`):

```powershell
curl.exe -s -o NUL -w "HTTP_CODE:%{http_code} SIZE:%{size_download}`n" "http://127.0.0.1:54321/storage/v1/object/public/datara-public-media/seed/datara-seed-fixture.png"
```

---

## 6. Create One Local Test Auth Admin & Assign DATARA Role

Run the interactive block below in PowerShell. It uses only the local public `ANON_KEY` against `/auth/v1/signup` (auto-confirmed locally in `config.jsonc`) and inserts the `super_admin` record through the trusted local `postgres` container—never hardcoding passwords or exposing `SERVICE_ROLE_KEY`:

```powershell
$ANON_KEY = (npx.cmd supabase status -o json | ConvertFrom-Json).ANON_KEY
$adminEmail = Read-Host "Enter local test admin email (e.g. dev-admin@datara.local)"
$adminName  = Read-Host "Enter display name (e.g. Local Dev Super Admin)"
$secPass    = Read-Host -AsSecureString "Enter a strong local password"
$bstr       = [System.Runtime.InteropServices.Marshal]::SecureStringToBSTR($secPass)
try {
  $plainPass = [System.Runtime.InteropServices.Marshal]::PtrToStringAuto($bstr)
  $signupBody = @{ email = $adminEmail; password = $plainPass } | ConvertTo-Json
  $signupResp = Invoke-RestMethod -Method Post `
    -Uri "http://127.0.0.1:54321/auth/v1/signup" `
    -Headers @{ apikey = $ANON_KEY; "Content-Type" = "application/json" } `
    -Body $signupBody
  $userId = if ($signupResp.user.id) { $signupResp.user.id } else { $signupResp.id }
} finally {
  [System.Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr)
  $plainPass = $null
}

$parsedUid = [guid]::Empty
if (-not [guid]::TryParse($userId, [ref]$parsedUid)) {
  throw "Unexpected signup response: invalid user UUID."
}
$safeEmail = $adminEmail.Trim().ToLower() -replace "'", "''"
$safeName  = $adminName.Trim() -replace "'", "''"
$sql = "INSERT INTO public.datara_admins (user_id, email, full_name, role, is_active) VALUES ('$userId', '$safeEmail', '$safeName', 'super_admin', TRUE) ON CONFLICT (user_id) DO UPDATE SET role = 'super_admin', is_active = TRUE;"
$sql | docker exec -i supabase_db_deltacce-pre-events psql -U postgres -d postgres -v ON_ERROR_STOP=1
"Assigned super_admin to Auth UUID: $userId"
```

---

## 7. Serve Both Edge Functions Locally

In a dedicated terminal at the repository root, start the Supabase Edge Runtime for `submit-datara-enquiry` and `manage-datara-media` using your untracked `supabase/functions/.env`:

```powershell
npx.cmd supabase functions serve --env-file supabase/functions/.env
```

This exposes:
- `http://127.0.0.1:54321/functions/v1/submit-datara-enquiry` (`verify_jwt: false`)
- `http://127.0.0.1:54321/functions/v1/manage-datara-media` (`verify_jwt: true`)

Keep this terminal open while testing Edge Functions or uploading media through the admin dashboard.

---

## 8. Print Frontend Configuration Values

Print only the two public frontend environment variables (this omits all private/service credentials):

```powershell
$st = npx.cmd supabase status -o json | ConvertFrom-Json
"REACT_APP_SUPABASE_URL=$($st.API_URL)"
"REACT_APP_SUPABASE_ANON_KEY=$($st.ANON_KEY)"
```

To configure the frontend locally without committing secrets, write those two lines into untracked `frontend/.env.local` (PowerShell):

```powershell
$st = npx.cmd supabase status -o json | ConvertFrom-Json
[System.IO.File]::WriteAllText(
  "$PWD\frontend\.env.local",
  "REACT_APP_SUPABASE_URL=$($st.API_URL)`nREACT_APP_SUPABASE_ANON_KEY=$($st.ANON_KEY)`n",
  [System.Text.UTF8Encoding]::new($false)
)
```

---

## 9. Start the Frontend Locally

From a new terminal:

```powershell
cd frontend
npm.cmd install
npm.cmd start
```

- Public DATARA site: `http://localhost:3000/datara`
- DATARA Admin Login: `http://localhost:3000/datara/admin/login` (sign in with the test admin from Step 6)

---

## 10. Test Public Events Endpoint Using `curl.exe`

Query `datara_public_events` using only the local `ANON_KEY` (returns the 5 published events + 1 due-scheduled fixture = 6 rows, hiding draft/unpublished/archived/future-scheduled rows):

```powershell
$ANON_KEY = (npx.cmd supabase status -o json | ConvertFrom-Json).ANON_KEY
curl.exe -s "http://127.0.0.1:54321/rest/v1/datara_public_events?select=slug,title,status,start_at,end_at&order=display_order.asc" `
  -H "apikey: $ANON_KEY" `
  -H "Authorization: Bearer $ANON_KEY"
```

> **macOS / Linux (Bash):**
> ```bash
> ANON_KEY="$(npx supabase status -o json | node -e "let d='';process.stdin.on('data',c=>d+=c).on('end',()=>console.log(JSON.parse(d).ANON_KEY))")"
> curl -s "http://127.0.0.1:54321/rest/v1/datara_public_events?select=slug,title,status,start_at,end_at&order=display_order.asc" \
>   -H "apikey: $ANON_KEY" \
>   -H "Authorization: Bearer $ANON_KEY"
> ```

---

## 11. Send Test Contact & Sponsorship Enquiries via `submit-datara-enquiry`

Piping a PowerShell single-quoted here-string into `curl.exe -d "@-"` avoids Windows shell quote-escaping issues and matches the `submit-datara-enquiry` contract (`enquiry_type`, `name`, `email`, `message`, optional `subject`, required `organisation` or `organization_name` for sponsorship, optional `phone`, optional `sponsorship_interest`, optional `source_page`).

### Test Contact Enquiry

```powershell
@'
{
  "enquiry_type": "contact",
  "name": "Local Test Contact",
  "email": "contact-verify@example.edu",
  "subject": "Schedule Verification",
  "message": "Confirming local contact enquiry intake via Edge Function.",
  "source_page": "/datara/contact"
}
'@ | curl.exe -s -w "`nHTTP_CODE:%{http_code}`n" `
  -X POST "http://127.0.0.1:54321/functions/v1/submit-datara-enquiry" `
  -H "Content-Type: application/json" `
  --data-binary "@-"
```

### Test Sponsorship Enquiry

```powershell
@'
{
  "enquiry_type": "sponsorship",
  "name": "Local Test Sponsor",
  "organisation": "Seed Test Organisation",
  "email": "sponsor-verify@example.org",
  "phone": "+919876501234",
  "sponsorship_interest": "Event Partner",
  "message": "Confirming local sponsorship enquiry intake via Edge Function.",
  "source_page": "/datara/partners"
}
'@ | curl.exe -s -w "`nHTTP_CODE:%{http_code}`n" `
  -X POST "http://127.0.0.1:54321/functions/v1/submit-datara-enquiry" `
  -H "Content-Type: application/json" `
  --data-binary "@-"
```

Both commands return `HTTP_CODE:200` with `{"accepted":true,"message":"Thank you. Your enquiry has been received."}` (`rate limits: 5 / 15 min per IP, 3 / 60 min per email`).

---

## 12. Verify Admin-Only Enquiry Access (Denied to `anon`)

1. Confirm `anon` is denied direct access to `datara_enquiries` (expects `HTTP_CODE:401`, Postgres code `42501`):

   ```powershell
   $ANON_KEY = (npx.cmd supabase status -o json | ConvertFrom-Json).ANON_KEY
   curl.exe -s -w "`nHTTP_CODE:%{http_code}`n" `
     "http://127.0.0.1:54321/rest/v1/datara_enquiries?select=id,enquiry_type,status" `
     -H "apikey: $ANON_KEY" `
     -H "Authorization: Bearer $ANON_KEY"
   ```

2. Sign in interactively as the local test admin created in Step 6 and query `datara_enquiries` (expects `HTTP_CODE:200` with both submitted rows):

   ```powershell
   $ANON_KEY   = (npx.cmd supabase status -o json | ConvertFrom-Json).ANON_KEY
   $adminEmail = Read-Host "Enter local test admin email"
   $secPass    = Read-Host -AsSecureString "Enter local test admin password"
   $bstr       = [System.Runtime.InteropServices.Marshal]::SecureStringToBSTR($secPass)
   try {
     $plainPass = [System.Runtime.InteropServices.Marshal]::PtrToStringAuto($bstr)
     $loginBody = @{ email = $adminEmail; password = $plainPass } | ConvertTo-Json
     $adminJwt  = (Invoke-RestMethod -Method Post `
       -Uri "http://127.0.0.1:54321/auth/v1/token?grant_type=password" `
       -Headers @{ apikey = $ANON_KEY; "Content-Type" = "application/json" } `
       -Body $loginBody).access_token
   } finally {
     [System.Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr)
     $plainPass = $null
   }

   curl.exe -s -w "`nHTTP_CODE:%{http_code}`n" `
     "http://127.0.0.1:54321/rest/v1/datara_enquiries?select=enquiry_type,name,email,organization_name,subject,sponsorship_interest,status,created_at&order=created_at.desc" `
     -H "apikey: $ANON_KEY" `
     -H "Authorization: Bearer $adminJwt"
   ```

---

## Cleanup of Seed Data & Preview Artifacts

To remove only the deterministic seed records (`00000000-0000-4027-8000-000000000xxx`) and the uploaded seed PNG fixture without affecting real content:

```powershell
npx.cmd supabase storage --experimental rm ss:///datara-public-media/seed/datara-seed-fixture.png --yes
cmd /c "docker exec -i supabase_db_deltacce-pre-events psql -U postgres -d postgres -v ON_ERROR_STOP=1 < supabase\seed_datara_cleanup.sql"
```

---

## Hosted Supabase Deployment Sequence `[PENDING — Not Executed]`

All steps below target the existing hosted Supabase project used by DELTA (`<HOSTED_PROJECT_REF>`). Do **not** run seed scripts or `--include-seed` against the hosted production database. Because the React website hosting provider and final production website URL have not been selected yet, **hosted deployment, secret setup, production CORS origin updates, and hosted enquiry tests remain `[PENDING]`**.

### 1. Authenticate with Supabase CLI (`[PENDING]`)

```powershell
npx.cmd supabase login
```

*(For headless terminals or CI: `npx.cmd supabase login --no-browser` or `--token <ACCESS_TOKEN>`.)*

### 2. Link the Existing Hosted DELTA Supabase Project (`[PENDING]`)

```powershell
npx.cmd supabase link --project-ref <HOSTED_PROJECT_REF>
```

### 3. Review Remote Migration List & Pending Migrations (`[PENDING]`)

```powershell
npx.cmd supabase migration list --remote
npx.cmd supabase db push --dry-run --remote
```

Verify only the intended DATARA migrations are pending and no DELTA tables or policies are modified:

- `20261211155930_datara_initial_schema.sql` (12 core tables, 9 public views, RLS, storage buckets)
- `20261212063245_datara_submit_enquiry_rpc.sql` (atomic rate-limited `datara_submit_enquiry` RPC)
- `20261213120500_datara_proshow_event_banners_and_details.sql` (event banner columns & details)
- `20261213194500_datara_technical_pre_events.sql` (`datara_technical_pre_events` & `datara_public_technical_pre_events`)
- `20261214213500_datara_event_builder.sql` (`datara_event_pages`, revisions, sections, items, item sections, `datara_public_event_pages`)
- `20261214233000_datara_builder_custom_media.sql` (`datara_builder_custom_media` & snapshot hydration)
- `20261215233500_datara_scope_builder_dirty_triggers.sql` (metadata-safe Builder dirty trigger scoping)

### 4. Apply Hosted Database Migrations (`[PENDING]`)

```powershell
npx.cmd supabase db push --remote
npx.cmd supabase migration list --remote
```

### 5. Configure Hosted Edge Function Secrets (`[PENDING]`)

On hosted Supabase, `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` are injected automatically by the Edge Runtime (do not set `SUPABASE_*` manually via `secrets set`). Both `submit-datara-enquiry` and `manage-datara-media` enforce CORS via `DATARA_ALLOWED_ORIGINS`, while `submit-datara-enquiry` requires `DATARA_ENQUIRY_HMAC_SECRET` (>= 32 characters). Optional variables in code are `DATARA_PUBLIC_SUPABASE_URL` (override in `manage-datara-media` only if using a custom Supabase domain) and `DATARA_TRUST_CF_HEADER` (`"true"` only behind an authenticated Cloudflare proxy).

Generate a cryptographically random 64-hex-character (256-bit) HMAC secret directly in your terminal and set initial secrets with `DATARA_ALLOWED_ORIGINS` set strictly to `http://localhost:3000` (never store real secrets in Git or `.env*` files):

```powershell
$hmacBytes = New-Object byte[] 32
[System.Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($hmacBytes)
$DATARA_HMAC_SECRET = ($hmacBytes | ForEach-Object { $_.ToString('x2') }) -join ''

npx.cmd supabase secrets set `
  "DATARA_ENQUIRY_HMAC_SECRET=$DATARA_HMAC_SECRET" `
  "DATARA_ALLOWED_ORIGINS=http://localhost:3000"

$DATARA_HMAC_SECRET = $null
```

> **macOS / Linux (Bash):** `DATARA_HMAC_SECRET="$(openssl rand -hex 32)"`

- **Pending Production Origin Update (`[PENDING]` until website host/URL exists):** Once the React hosting provider and production domain are decided, update `DATARA_ALLOWED_ORIGINS` to include the final production origin:
  ```powershell
  npx.cmd supabase secrets set "DATARA_ALLOWED_ORIGINS=http://localhost:3000,https://<PRODUCTION_FRONTEND_DOMAIN>"
  ```
  *(Remove `http://localhost:3000` once local development requests against hosted functions are no longer needed.)*

### 6. Deploy Both Edge Functions (`[PENDING]`)

```powershell
npx.cmd supabase functions deploy submit-datara-enquiry --no-verify-jwt
npx.cmd supabase functions deploy manage-datara-media
```

`--no-verify-jwt` keeps `submit-datara-enquiry` accessible for anonymous public enquiry submissions (matching `supabase/config.jsonc`), while `manage-datara-media` enforces Bearer JWT authentication.

### 7. Verify Deployed Functions & Secrets (`[PENDING]`)

```powershell
npx.cmd supabase functions list
npx.cmd supabase secrets list
```

Confirm both `submit-datara-enquiry` (`verify_jwt` disabled) and `manage-datara-media` (`verify_jwt` enabled) appear active, and confirm `DATARA_ENQUIRY_HMAC_SECRET` and `DATARA_ALLOWED_ORIGINS` are listed by name/digest.

### 8. Hosted Enquiry & RLS Verification (`[PENDING]`)

Only after steps 1–7 complete and the website URL/origin is confirmed:

1. Bootstrap the first hosted `super_admin` (`auth.users` + `public.datara_admins`) using the trusted hosted PostgreSQL SQL Editor.
2. Submit one test `contact` payload and one test `sponsorship` payload via `POST https://<HOSTED_PROJECT_REF>.supabase.co/functions/v1/submit-datara-enquiry` with `-H "Origin: http://localhost:3000"` (or `https://<PRODUCTION_FRONTEND_DOMAIN>` once selected).
3. Confirm `anon` cannot query `/rest/v1/datara_enquiries` (`HTTP 401`, Postgres `42501`), confirm an authorised hosted admin JWT retrieves the test enquiries (`HTTP 200`), and delete the test enquiry rows afterwards.

---

## Known Launch Limitations & Verification Scope

- **Scheduled Media Publication:** Scheduled media publication is not supported at launch; admins must publish media manually when it is ready to go live. *(Due `scheduled` events and announcements with `published_at <= now()` whose media slots are empty or already in `datara-public-media` are published automatically by `datara_public_events` and `datara_public_announcements`; only automated cron promotion from `datara-private-staging` to `datara-public-media` is unimplemented at launch.)*
- **Hosted Status:** Hosted project linking, `supabase db push --remote`, function deployments, hosted secret configuration, production origin updates, and hosted enquiry tests remain **`[PENDING]`** until approved and the website host/URL is decided.

Do not assume a clean-machine bootstrap has passed on another OS or host without running it directly:

- **Commands Tested Against Running Windows Stack (Docker `29.10.1`, Supabase CLI `3.6.0`):**
  - `npx.cmd supabase config validate` (`supabase\config.jsonc` valid)
  - `npx.cmd supabase migration up` & `npx.cmd supabase migration list`
  - UTF-8 seed execution (`cmd /c "docker exec -i ... < supabase\seed_datara.sql"`) including idempotent reruns and UUID/slug collision protection
  - Gallery fixture upload (`npx.cmd supabase storage --experimental cp ...`), targeted fixture removal (`... rm ... --yes`), and public HTTP retrieval (`HTTP 200`, `420` bytes)
  - `npx.cmd supabase functions serve --env-file supabase/functions/.env` runtime binding
  - Interactive Auth admin signup (`/auth/v1/signup`), `datara_admins` `super_admin` bootstrap, and password token login (`/auth/v1/token?grant_type=password`)
  - Public `datara_public_*` REST queries (`anon`), `submit-datara-enquiry` contact & sponsorship `curl.exe` submissions (`HTTP 200`), `anon` denial on `datara_enquiries` (`HTTP 401`), and admin JWT read on `datara_enquiries` (`HTTP 200`)
- **Documented but Not Executed From a Fresh Empty Environment:**
  - Cold-booting `npx.cmd supabase start` from zero existing containers/volumes on an uninitialized machine (local stack was already running when steps were tested)
  - Running the Step 2 PowerShell script to generate `supabase/functions/.env` on a fresh machine (the existing untracked `supabase/functions/.env` was preserved)
  - Running Step 8 (`frontend/.env.local` write) + Step 9 (`npm.cmd install` and `npm.cmd start`) directly after this sequence
  - Executing the macOS/Linux Bash variants natively on non-Windows hosts
  - Any hosted `login` / `link` / `db push` / `secrets set` / `functions deploy` / hosted enquiry steps (`[PENDING]`)
- **Optional / Unverified Media Upload Tests in This Sequence:**
  - Authenticated multipart file upload, staging preview, staging-to-public promotion, and deletion through `POST | DELETE /functions/v1/manage-datara-media` (only runtime serving and `401 UNAUTHORIZED_NO_AUTH_HEADER` rejection without a JWT were tested in this sequence)
