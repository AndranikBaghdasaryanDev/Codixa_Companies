# PHASE 2 — Codixa Companies Architecture

Companion to `ARCHITECTURE_AUDIT.md`. This document is the contract the code
follows.

---

## 1. System topology

```
                 ┌──────────────────────────┐
  Browser  ────► │ frontend/  Next.js + TS  │  Vercel
                 │ Tailwind · design tokens │
                 └────────────┬─────────────┘
                              │ HTTPS, /api/v1/*, JWT
                 ┌────────────▼─────────────┐
                 │ backend/  Express + TS   │  Node host
                 │  routes → controllers    │
                 │        → services        │
                 │        → repositories    │
                 └────────────┬─────────────┘
        ┌─────────────┬───────┴───────┬──────────────┐
        ▼             ▼               ▼              ▼
   MongoDB Atlas  AI Provider    Job Provider   Email Provider
                  └ Gemini       ├ StaffAm      ├ SMTP
                                 ├ CompanySite  ├ Gmail
                                 └ Manual       └ Outlook
                                        Storage Provider
                                        ├ Local (dev)
                                        ├ Cloudinary
                                        └ S3 / R2
```

Rule: no vendor SDK is imported anywhere except inside its own adapter file
under `src/integrations/`. Services depend on the interface only.

---

## 2. Backend layering

```
backend/src/
  config/          env loading + validation, db connection, constants
  models/          mongoose schemas (persistence shape only)
  repositories/    ALL mongoose queries live here — nothing else touches models
  services/        business logic, transactions, events
  controllers/     thin: parse req → call service → send envelope
  routes/          wiring + middleware only, zero logic
  middleware/      auth, rbac, validate, rateLimit, error, notFound, audit
  validators/      zod schemas for body/query/params
  integrations/
    ai/            AiProvider interface + GeminiProvider + tool registry
    jobs/          JobProvider interface + StaffAmProvider + …
    email/         EmailProvider interface + SmtpProvider + …
    storage/       StorageProvider interface + LocalProvider + …
    import/        markdown parser + normalizers (pure, testable)
  scripts/         importCompanies.ts, seed.ts
  utils/           slug, logger, errors, pagination, envelope
  types/
  app.ts  server.ts
```

**Enforced direction:** `route → controller → service → repository → model`.
A controller never imports a model. A service never imports `express`.
This is what makes §96 ("every feature is a complete flow") mechanical rather
than aspirational.

### Response envelope (§57)

```jsonc
// success
{ "success": true, "data": {...}, "message": "OK", "meta": { "page":1, "limit":20, "total":1593, "totalPages":80 } }
// error
{ "success": false, "error": { "code": "VALIDATION_ERROR", "message": "...", "details": [...] } }
```

Stack traces are never serialized outside `NODE_ENV=development`.

---

## 3. Data model

Twelve collections (spec Phase 4). Key schemas:

### Company

```ts
{
  name, normalizedName (unique-ish, indexed), slug (unique),
  aliases: string[],                    // "Yandex" vs "Yandex Armenia"
  logo, images: [],
  website, careersUrl,
  description, about,                   // about ← Region C notes
  rawSector: string|null,               // exactly as in the Markdown
  categories: [ObjectId → Category],
  industry,
  city, cities: string[], country: 'AM', address,
  emails: string[], phones: string[],
  socialLinks: { linkedin, facebook, instagram, x, other },
  employeeCount, companySize,           // null until a real source provides it
  rating, reviewCount,                  // null — never invented (Rule 5)
  metrics: { views, favorites, applications, jobsCount, popularity },
  visibility: 'public'|'hidden',
  status: 'active'|'candidate'|'archived',
  verified: boolean,
  source: 'markdown-dataset'|'manual'|'staff.am'|'ai-discovery',
  sourceRefs: [{ source, url, note }],
  externalIds: { datasetRow: number, staffAm: string|null },
  deletedAt: Date|null,                 // soft delete (§14)
  createdAt, updatedAt
}
```

`rating`, `reviewCount`, `employeeCount` stay `null` for every imported company.
The dataset does not contain them and inventing them is forbidden. The
leaderboard (§31) therefore ranks on **internal Codixa metrics only**, each
labelled as such in the UI.

`status: 'candidate'` marks Region E entries (banks, telecom, retail) whose IT
department is unconfirmed. Default list queries filter them out.

### Category

`{ name, slug, description, parent, companyCount, order, isSystem }` — seeded
from the dataset's own sectors, then admin-manageable (§8).

### Other collections

| Model | Purpose | Key indexes |
|---|---|---|
| `User` | account + profile + preferences, `profileCompleted` | `email` unique |
| `Role` | `{ name, description, permissions: string[], isSystem }` | `name` unique |
| `Job` | normalized vacancy (§66) | `{ source, externalId }` unique |
| `Application` | lifecycle + embedded `history[]` (§23) | `{ user, company }` |
| `Cv` | multi-version, `isDefault`, storage key | `{ user }` |
| `Favorite` | `{ user, company }` **unique compound** (§67) | compound unique |
| `Notification` | typed, read/unread, `relatedEntity` | `{ user, read }` |
| `AiSearch` | query, sources, results, duration, status (§37) | `{ user, company }` |
| `AuditLog` | actor, action, entity, ip, metadata (§55) | `{ createdAt }` |
| `EmailMessage` | sent applications + provider message id (§43) | `{ user }` |
| `SavedSearch` | §100 saved company/job searches | `{ user }` |

Indexes are declared in the schemas, plus a text index on
`Company{name, aliases, rawSector, city}` to back §10 search without pulling the
collection into the browser.

---

## 4. Permissions

Permission strings are `<resource>.<action>`; roles hold a flat array. `*` and
`companies.*` wildcards are supported by the checker.

```
companies.read|create|update|delete      users.read|create|update|delete
roles.read|create|update|delete          applications.read|update
cv.read|delete                           jobs.read|create|update|delete
categories.manage  notifications.read  settings.update  audit.read  ai.use
```

Seeded roles: **SuperAdmin** (`*`), **Admin**, **Recruiter**, **Viewer**,
**User**. Custom roles are ordinary documents — no code change needed (§18).

The frontend receives the effective permission list at login and uses it purely
for UX (hiding nav items). Every route re-checks server-side; the frontend guard
is never the security boundary (§80).

---

## 5. The company importer (§68, Phase 7)

```
ARMENIA_IT_COMPANIES.md
   │  read (never written)
   ▼
parseMarkdown()      → detects each table by its header row, maps by column NAME
   ▼
normalizeCompany()   → website scheme, staff.am slug extraction, phone/email
   │                   splitting, city canonicalization, slug transliteration
   ▼
attachNotes()        → Region C `**Name** — text` merged into `about`
   ▼
mapCategories()      → raw sector → canonical categories
   ▼
dedupe()             → by staffAm slug, then normalizedName+website, merge-not-drop
   ▼
validate()           → zod; invalid rows are reported, never silently skipped
   ▼
upsert()             → keyed on externalIds.datasetRow → idempotent
   ▼
report()             → discovered / imported / updated / merged / candidates / failed
```

Run modes:

```bash
npm run import:companies              # dry run, prints the full report, no DB
npm run import:companies -- --write   # writes to MongoDB Atlas
```

Blocklist: `ForgeCAD`, `SourceCode`, `CodeAlliance`, `StaSoft` — the document
records these as not found in any source, so they are never created.

---

## 6. AI architecture (§33–38)

```
POST /api/v1/ai/companies/:id/search-jobs
   → AiSearchService: rate limit, cache check, create AiSearch{status:'running'}
   → AiProvider.run(systemPrompt, tools)          (GeminiProvider)
   → Gemini requests a tool call
   → ToolRegistry validates arguments with zod, THEN executes
        getCompany · searchWeb · searchJobs · getCompanyJobs · saveDiscoveredJobs
   → results normalized to the Job schema, verified=false unless a source URL resolves
   → SSE stream reports progress to the UI (§76)
```

Gemini receives only what a tool returns. It never gets a connection string, a
query, or raw documents it did not ask for. Jobs the model cannot back with a
reachable source URL are stored `verified: false` and rendered as unverified —
they are never presented as confirmed vacancies (§36, Rule 5).

Cost control: per-user rate limit, per-company cooldown, cached results reused
within a TTL, and every call logged to `AiSearch` with duration and error.

---

## 7. Frontend

Feature-oriented, exactly as §59. Server components for data-heavy pages,
client components for interactivity. TanStack Query for server state, Zustand
only for genuine UI state — API responses never go into a global store (§61).
One `apiClient` with interceptors; per-feature services (`companyService`, …) —
no bare `fetch` in components (§60).

### Design tokens (§3)

```
#EFFFFB  background / surface-subtle
#50D890  primary (actions, success)
#4F98CA  secondary / info / links
#272727  text / surface-inverse
```

Derived tokens (borders, muted text, warning, error) are tints and shades of
these four plus a neutral ramp — no new hues are introduced. Tokens live in one
CSS variable block consumed by Tailwind's theme; components never hardcode a hex.

---

## 8. Environment

```
NODE_ENV  PORT  CORS_ORIGIN
MONGODB_URI
JWT_SECRET  JWT_REFRESH_SECRET  JWT_EXPIRES_IN  JWT_REFRESH_EXPIRES_IN
GEMINI_API_KEY  AI_ENABLED
STORAGE_PROVIDER  STORAGE_BUCKET  STORAGE_ACCESS_KEY  STORAGE_SECRET_KEY
EMAIL_PROVIDER  EMAIL_HOST  EMAIL_PORT  EMAIL_USER  EMAIL_PASSWORD
SEED_SUPERADMIN_EMAIL  SEED_SUPERADMIN_PASSWORD
```

`config/env.ts` validates these with zod at boot and refuses to start on a
missing required value — no silent `undefined` reaching a driver. Optional
integrations degrade explicitly: if `GEMINI_API_KEY` is absent the AI endpoints
return `503 AI_NOT_CONFIGURED` rather than pretending to search (Rule 4).
