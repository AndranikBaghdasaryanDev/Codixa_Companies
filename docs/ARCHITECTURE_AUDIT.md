# PHASE 1 — Repository Audit

Date: 2026-08-12
Product: **Codixa Companies**

---

## 1. What exists today

The repository root contains exactly two files and nothing else:

| File | Size | Purpose |
|---|---|---|
| `Full-Project-Architecture.md` | 51 KB | The master specification (103 sections + 28 phases) |
| `ARMENIA_IT_COMPANIES.md` | 126 KB | The source company dataset (1593 records) |

There is:

* **no** `package.json`
* **no** frontend
* **no** backend
* **no** database connection
* **no** authentication
* **no** components, styles, routes, models
* **no** `.env`, no `.gitignore`
* **not** a git repository

Toolchain available on the machine: Node **v24.14.0**, npm **11.9.0**, git **2.53.0**.

### Conclusion

Nothing can be reused, nothing must be refactored, nothing must be preserved.
This is a **greenfield build**. Section 5 of the spec ("do not destroy working
functionality", "do not rewrite the repository blindly") is satisfied trivially —
there is no working functionality to protect.

---

## 2. Source dataset analysis — `ARMENIA_IT_COMPANIES.md`

This is the single most important input, because Phase 7 requires every valid
company to end up as a real MongoDB document. The file is **not** one uniform
table. It has five structurally different regions:

### Region A — header / metadata (lines 1–9)

```
# Հայաստանի IT ընկերություններ — ամբողջական ցանկ
Ամսաթիվ՝ 2026-08-11 · 502 ընկերություն · Միայն հրապարակային տվյալներ
**Աղբյուրներ՝** E = EIF · A = Armtal · T = itis.am · G = GTC · S = Spyur · D = ուրիշ · W = կայք
```

Note: the header says 502, the summary section says 1593. **1593 is the true
count** — the header was written in an earlier round and never updated. The
parser must count rows, never trust the header.

### Region B — main company table (lines 12 – 1591) → 1591 rows

7 columns:

```
| # | Ընկերություն | Ոլորտ | Քաղաք | Հեռախոս | Email | Կայք |
```

| Column | Meaning | Notes |
|---|---|---|
| `#` | 1..1591 | stable external id within this dataset |
| Ընկերություն | company name | Armenian *and* Latin names present (`ԱՅԹԻ365`, `Picsart`) |
| Ոլորտ | sector | `—` for 924 rows (the staff.am block); free text otherwise |
| Քաղաք | city | Armenian script; may be multi-value: `Երևան, Գյումրի` |
| Հեռախոս | phone | may be multi-value separated by `·` |
| Email | email | may be multi-value separated by `·`; may contain a URL, not an email |
| Կայք | website | bare domain (`volo.global`), no scheme; sometimes a `staff.am/company/...` path |

This block itself splits into two sub-regions:

* **rows 1–667** — curated, sector filled, ~48 phones, ~25 emails, ~210 websites
* **rows 668–1591** — 924 rows harvested from the staff.am "Information
  Technologies" filter. Sector is always `—`, website is always a
  `staff.am/company/<slug>` profile link. These carry a real, extractable
  **external id** (the staff.am slug), which is gold for the Job Provider layer
  in Phase 14.

### Region C — free-text company notes (lines ~1595–1609)

```
**Arnology** — 7+ տարի շուկայում, գրասենյակներ Երևանում, Los Angeles-ում…
**VXSoft** — e-Governance ուղղություն․ Mulberry Groupware…
```

These are `**Name** — description` paragraphs that **enrich rows already present
in Region B**. Spec §6.10 says "do not silently delete information", so the
importer must match them by normalized name and write them into
`company.about`. A `>` blockquote at the end lists 4 companies that were
*searched for and not found* (`ForgeCAD`, `SourceCode`, `CodeAlliance`,
`StaSoft`) — these must **not** be imported. Importing them would violate
Rule 5 (do not fabricate data).

### Region D — second table (lines ~1620–1626) → 2 rows, ids 1592–1593

A **different 6-column shape** — the `Քաղաք` column is dropped:

```
| # | Կազմակերպություն | Ոլորտ | Հեռախոս | Email / CV | Կայք |
| 1592 | Ucom | Telecom | | career@ucom.am | ucom.am |
| 1593 | Ameriabank | Բանկ | +374 10 56 11 11 | info@… · recruitment.…/job-list | ameriabank.am |
```

A naive `split('|')` parser aligned on column index will silently corrupt these
two rows (phone → city, email → phone). The parser must detect the header of
each table and map by header name, not by position.

Also note row 1592 `Ucom` duplicates row 51 `Ucom` from Region B — this is the
first real duplicate case and proves the deduplication requirement of §67 is not
theoretical.

### Region E — unverified candidate lists (lines ~1628–1642)

Plain prose, `·`-separated names, grouped under **Բանկեր**, **Telecom**,
**Վճարային համակարգեր / ֆինտեխ**, **Պետական**, **Retail**. The document is
explicit:

> Ես չեմ կարողացել ստուգել, թե որն ունի իրական in-house development թիմ …
> սա թեկնածուների ցանկ է, ոչ թե հաստատված փաստ։

**Decision:** these ~35 names are imported, but **never** mixed with verified
data. They get `status: "candidate"`, `verified: false`, `source: "manual-list"`
and are hidden from the default public company list. Dropping them loses
information (§6.10); promoting them to normal companies fabricates verification
(Rule 5). Flagging them is the only correct option.

### Region F — statistics / commentary (lines 1645–1673)

Prose only. Not imported, but its numbers are the **acceptance oracle** for the
importer:

```
1593 գրառում · 48 հեռախոսով · 25 email-ով · ~210 կայքով · 924 staff.am հղումով
Երևան՝ 528 · Գյումրի՝ 18 · Վանաձոր՝ 2 · Աշտարակ՝ 1 · Արարատ՝ 1 · Սևան՝ 1 · Կոտայք՝ 1
```

If the import summary does not reproduce these numbers, the parser is wrong.

---

## 3. Data hazards the importer must handle

| # | Hazard | Example | Handling |
|---|---|---|---|
| 1 | Two tables with different columns | rows 1592–1593 | header-driven column mapping |
| 2 | Sector placeholder `—` | 924 rows | → `null`, not the literal string |
| 3 | Multi-value city | `Երևան, Գյումրի` | `locations: string[]`, primary = first |
| 4 | Multi-value phone/email | `… · …` | split on `·`, array field |
| 5 | Non-email in Email column | `recruitment.ameriabank.am/job-list` | route to `careersUrl`, not `email` |
| 6 | Website without scheme | `volo.global` | normalize → `https://volo.global` |
| 7 | Website that is a staff.am profile | `staff.am/company/zangi` | → `externalIds.staffAm = "zangi"`, `website = null` |
| 8 | Armenian city names | `Երևան` | canonical map to `Yerevan` + keep original |
| 9 | Armenian company names | `ԱՅԹԻ365` | slug must transliterate, never produce empty slug |
| 10 | Name collisions | `Ucom` ×2, `Yandex` / `Yandex Armenia` | normalized-name dedupe, merge not overwrite |
| 11 | Empty website *and* empty everything | `Alpha IT Company` (row 576) | still valid — name + city + sector is enough |
| 12 | Known-nonexistent companies | ForgeCAD, SourceCode… | explicit blocklist, never imported |
| 13 | Free-text sectors, ~90 distinct | `AI/ML, Fintech` | split on `,` and `/`, map to canonical categories |
| 14 | Duplicate rows inside staff.am block | doc says dupes were removed, verify anyway | dedupe by staff.am slug |
| 15 | **Malformed rows with an extra cell** | line 1087 `InConcept Labs`, line 1395 `SCD Company` — 8 cells instead of 7 | detected at parse time; the surplus empty cell is dropped and the row realigned, otherwise the city lands in the phone column and the staff.am link is lost |
| 16 | **Cross-block duplicates** | row 39 `Adobe Armenia` vs row 690 `Adobe (Workfront)`; row 441 vs 1383 `SCD Company` | dedupe consults both the staff.am key *and* the normalized-name key; 78 such pairs exist |

### Sector → category mapping

The spec (§8) says categories must be *derived from the dataset*, not invented.
Raw sector strings observed include: `Outsourcing`, `Software Dev`, `Web Dev`,
`Digital Agency`, `Hardware/EDA`, `AI/ML`, `AI/Computer Vision`, `Game Dev`,
`iGaming`, `SaaS`, `Fintech`, `Cybersecurity`, `Cybersecurity/Web3`, `Telecom`,
`HealthTech`, `Edtech`, `HR Tech`, `E-commerce`, `Cloud/DevOps`, `AR/VR`,
`IoT/Smart Home`, `Automation`, `Enterprise SW`, `IT Consulting`, `Adtech`,
`Data Science`, `Developer Tools`, `Networking`, `E-government`, `Product`,
`Tech Park`, `Banking/ERP Software`, `Marketing Tech`, `Web Dev/UI-UX`, …

These collapse into ~25 canonical categories (see `docs/ARCHITECTURE.md` §Category
seed). Compound values (`AI/ML, Fintech`) produce **two** categories — the
Company model therefore needs `categories: ObjectId[]`, not a single `category`.

---

## 4. Spec requirements that are hard constraints on the architecture

Read from `Full-Project-Architecture.md`, these are the ones that shape code,
not just polish:

1. **§34 — Gemini must never touch MongoDB.** Forces an AI tool-registry layer
   with backend-validated arguments.
2. **§39 / §102 — provider abstraction** for jobs, email, storage, AI. Four
   separate provider interfaces, no vendor imported outside its adapter.
3. **§18 / §79 — real RBAC**, data-driven, backend-authoritative. No role string
   checks in components.
4. **§68 — the importer is a reusable program**, not a one-off script, and must
   print a summary report.
5. **§57 — versioned API** `/api/v1/*` with a uniform envelope
   `{ success, data, message }`.
6. **§53 — files never stored in MongoDB**; storage behind `StorageProvider`.
7. **Rule 4 / Rule 5 — no fake functionality, no fabricated data.** This is why
   Region E gets a `candidate` status instead of being silently upgraded, and
   why `verified` exists on both Company and Job.
8. **§3 — exactly 4 colors**: `#EFFFFB #50D890 #4F98CA #272727`.

---

## 5. Blockers requiring your input

| # | Blocker | Needed | Impact if missing |
|---|---|---|---|
| 1 | `MONGODB_URI` | MongoDB Atlas connection string | Phase 4/7 cannot run against a real DB |
| 2 | `GEMINI_API_KEY` | Google AI Studio key | Phase 19–21 (AI job discovery) blocked |
| 3 | Storage provider | Cloudinary / S3 / R2 credentials | Phase 11 (CV upload) falls back to local disk adapter |
| 4 | SMTP or Gmail OAuth | email credentials | Phase 16 (sending applications) blocked |

Everything up to and including the full company import can be written and
unit-tested without any of these; only the final `--write` step of the import
needs #1.

---

## 6. Implementation plan

Following the spec's own phase order, grouped into deliverable milestones:

| Milestone | Spec phases | Contents |
|---|---|---|
| **M0** | 1–2 | This audit + `ARCHITECTURE.md` |
| **M1** | 4 | Backend skeleton, Mongo connection, all 12 models, indexes |
| **M2** | 7 | Markdown parser + importer + import report (**dataset in Mongo**) |
| **M3** | 5–6 | Auth (JWT + refresh), RBAC, seed SuperAdmin/roles/categories |
| **M4** | 8 | Companies API: list, search, filter, paginate, CRUD, soft delete |
| **M5** | 3 | Next.js app, design tokens, layout, sidebar, component library |
| **M6** | 9–10 | Users, Roles, permission matrix, profile, first-login modal |
| **M7** | 11–12 | CVs, storage provider, favorites |
| **M8** | 13–15 | Jobs, JobProvider + StaffAmProvider, applications |
| **M9** | 16–18 | Email provider, notifications, leaderboard |
| **M10** | 19–21 | Gemini AI service, tool registry, AI job discovery, AI UI |
| **M11** | 22–23 | Dashboard analytics, admin UX, command palette |
| **M12** | 24–28 | Security audit, performance audit, tests, polish, deployment |

Order rationale: the dataset is the product's reason to exist, so M1–M2 come
before anything user-facing. Auth/RBAC lands before the first write endpoint so
no route is ever born unprotected (Rule 7).

---

## 7. Decisions taken in this audit

1. **Monorepo**, two independent apps: `backend/` (Express) and `frontend/`
   (Next.js). The spec demands the backend be independent from Next.js (§1).
2. **The Markdown file is read-only forever.** Per your instruction it is never
   edited. The importer only ever reads it.
3. **Idempotent import.** Re-running the importer updates rather than
   duplicates, keyed on `externalIds.datasetRow` and `normalizedName`.
4. **`--dry-run` by default.** The importer prints its full report without a
   database, so parsing correctness is verifiable before any credentials exist.
