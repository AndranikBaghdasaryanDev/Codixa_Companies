# Codixa Companies

Company intelligence, job discovery, CV management and application tracking for
the Armenian tech market.

```
backend/    Express + TypeScript + MongoDB Atlas   → http://localhost:4000
frontend/   Next.js 15 + React 19 + Tailwind v4    → http://localhost:3000
docs/       ARCHITECTURE_AUDIT.md · ARCHITECTURE.md
```

---

## Getting started

```bash
# 1. Backend
cd backend
cp .env.example .env          # fill in MONGODB_URI and the JWT secrets
npm install
npm run import:companies      # dry run — parses the dataset, prints a report
npm run import:companies -- --write   # writes 1544 companies to MongoDB
npm run seed                  # roles, permissions, SuperAdmin
npm run dev

# 2. Frontend
cd ../frontend
npm install
npm run dev
```

---

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Dev server with reload |
| `npm run build` / `npm start` | Production build and run |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run import:companies` | Parse `ARMENIA_IT_COMPANIES.md`, print a full report (dry run) |
| `npm run import:companies -- --write` | Same, then upsert into MongoDB (idempotent) |
| `npm run import:companies -- --verbose --json report.json` | Full breakdown + machine-readable plan |
| `npm run seed` | Upsert the 5 system roles and create the SuperAdmin |
| `npm run logos -- --write` | Discover company logos and upload them to Cloudinary |
| `npm run websites -- --write` | Find missing company websites by search, verified by name match |

---

## Current status

| Milestone | Spec phases | State |
|---|---|---|
| M0 Audit + architecture | 1–2 | ✅ `docs/` |
| M1 Models + indexes | 4 | ✅ Company, Category, User, Role, AuditLog |
| M2 Company import | 7 | ✅ 1544 companies in MongoDB Atlas |
| M3 Auth + RBAC | 5–6 | ✅ JWT + refresh rotation, 5 roles, 33 permissions |
| M4 Companies API | 8 | ✅ list/search/filter/paginate/CRUD/soft-delete/restore |
| M5 Design system + shell | 3 | ✅ tokens, sidebar, companies list + detail, login, dashboard |
| M6 Users, Roles, permission matrix, first-login modal | 9–10 | ✅ |
| M7 CVs + StorageProvider + favorites | 11–12 | ✅ |
| M8 Jobs + JobProvider + StaffAmProvider + applications | 13–15 | ✅ |
| M9 Notifications + leaderboard | 17–18 | ✅ |
| M10 Gemini AI job discovery + tool registry + search history | 19–21 | ✅ |
| M11 Dashboard, categories, audit log UI | 22–23 | ✅ |
| Cloudinary storage adapter | 53 | ✅ private (`authenticated`) uploads |
| Email provider (§16) | 16 | ⏳ needs SMTP credentials |
| M12 Automated tests, deployment config | 26–28 | ⏳ |

---

## API

Base URL `/api/v1`. Every response uses the same envelope:

```jsonc
{ "success": true, "data": …, "message": "OK", "meta": { "page":1, "limit":20, "total":1515, "totalPages":76 } }
{ "success": false, "error": { "code": "FORBIDDEN", "message": "…", "details": … } }
```

### Auth

| Method | Route | Auth | Notes |
|---|---|---|---|
| POST | `/auth/register` | — | Rate limited, 10/15min |
| POST | `/auth/login` | — | Sets the httpOnly refresh cookie |
| POST | `/auth/refresh` | cookie | Rotates the access token |
| POST | `/auth/logout` | token | Bumps `tokenVersion`, revoking every session |
| GET | `/auth/me` | token | |
| POST | `/auth/change-password` | token | Revokes all sessions |

### Companies

| Method | Route | Permission |
|---|---|---|
| GET | `/companies` | public |
| GET | `/companies/filters` | public |
| GET | `/companies/:idOrSlug` | public |
| POST | `/companies` | `companies.create` |
| PATCH | `/companies/:id` | `companies.update` |
| DELETE | `/companies/:id` | `companies.delete` (soft) |
| POST | `/companies/:id/restore` | `companies.update` |

Query parameters: `page` `limit` `search` `category` `city` `status`
`verified` `hasWebsite` `hasEmail` `minEmployees` `maxEmployees` `minRating`
`sort` `includeCandidates` `includeDeleted`.

`includeCandidates` and `includeDeleted` are honoured only for callers holding
`companies.update` — the flag alone does not grant visibility.

### Jobs, CVs, applications, AI

| Method | Route | Permission | Notes |
|---|---|---|---|
| GET | `/jobs` | public | filters: search, company, city, employmentType, source, remote, verifiedOnly |
| POST | `/jobs/sync/:id` | `jobs.create` | runs every JobProvider for one company |
| GET/POST | `/cvs` | `cv.read` / `cv.create` | multipart upload, PDF magic-byte checked |
| GET | `/cvs/:id/file` | owner only | streams through an authorised endpoint, no public URL |
| GET/POST/DELETE | `/favorites[/:companyId]` | `favorites.*` | unique on `(user, company)` |
| GET/POST | `/applications` | authenticated | created as `draft`; `sent` requires a real transition |
| GET | `/applications/requested-companies` | authenticated | §22, grouped with attempt counts |
| GET | `/leaderboard[/:key]` | public | 8 boards, each labelled internal or public |
| POST | `/ai/companies/:id/search-jobs` | `ai.use` | rate limited 30/h, 6-hour result cache |
| GET | `/ai/searches` | `ai.use` | own history; `all=true` needs `ai.manage` |
| GET | `/audit` | `audit.read` | |

### Users, Roles, Categories

`/users`, `/roles`, `/categories` with `users.*`, `roles.*`,
`categories.manage` respectively. `GET /roles/permissions` returns the
permission matrix that drives the role editor.

---

## Data integrity rules

These are enforced in code, not just documented:

1. **`ARMENIA_IT_COMPANIES.md` is read-only.** The importer opens it, never
   writes it.
2. **Nothing is invented.** `rating`, `reviewCount` and `employeeCount` stay
   `null` because the dataset has no source for them. The leaderboard therefore
   ranks on `metrics.*`, which are internal Codixa measurements and labelled as
   such in the UI.
3. **Unverified organisations are flagged, not promoted.** The candidate lists
   (banks, telecom, retail) import with `status: "candidate"`,
   `verified: false`, `visibility: "hidden"` and a note recording that their
   in-house IT team was never confirmed.
4. **Companies the dataset records as "not found" are never created** —
   ForgeCAD, SourceCode, CodeAlliance, StaSoft are on an explicit blocklist.
5. **The import is idempotent.** Re-running produces `Created 0 / Updated 1544 /
   Failed 0`.
6. **A discovered website must prove it belongs to the company.** Search results
   are candidates; a domain is only saved when the page states the company name
   or the domain is built from it. Attaching the wrong site — and therefore the
   wrong logo — is worse than an empty field.
7. **Logos come from a real source or not at all.** A staff.am profile that
   serves the site's placeholder image is rejected; those companies fall back to
   a generated monogram.

---

## AI quota

The Gemini free tier caps requests **per day, per model** (20 at the time of
writing), and one tool-calling search costs several requests. `GEMINI_MODEL`
therefore takes a comma-separated fallback chain:

```
GEMINI_MODEL=gemini-3.5-flash,gemini-3.5-flash-lite,gemini-3-flash-preview
```

When a model returns a daily-quota error the provider marks it spent until
midnight Pacific and moves to the next one immediately — waiting cannot help
when the window is 24 hours. Six models turn 20 requests/day into 120. When
every model is exhausted the API returns `503 AI_UPSTREAM_ERROR` saying exactly
that, rather than a generic failure.
# Codixa_Companies
