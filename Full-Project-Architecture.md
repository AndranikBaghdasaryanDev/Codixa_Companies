# Codixa Companies — Full Product Architecture & Implementation Specification

## 0. MASTER INSTRUCTION

You are acting as a **Senior Full-Stack Architect, Product Engineer, UI/UX Engineer, Database Architect, Security Engineer, and AI Integration Engineer**.

Your task is to build a production-quality web application called:

# Codixa Companies

This is not a simple CRUD dashboard.

It is a complete **Company Intelligence, Job Discovery, Applicant Tracking, CV Management, AI Job Search, and Administration Platform** focused initially on Armenian companies and vacancies.

You must implement the system **phase by phase**.

Do NOT jump directly into coding the entire application.

First inspect the repository, understand the existing codebase, identify what already exists, and then follow the phases below in order.

---

# 1. NON-NEGOTIABLE TECHNOLOGY STACK

## Frontend

Use:

* Next.js
* React
* TypeScript
* Tailwind CSS
* modern component architecture
* responsive design
* accessible UI
* reusable components
* client/server separation where appropriate

The frontend must be a modern Next.js application.

---

## Backend

Use:

* Node.js
* Express.js
* TypeScript
* REST API architecture
* layered architecture
* controllers
* services
* repositories/data-access layer
* middleware
* validation
* authentication
* authorization

The backend must be independent from the Next.js frontend.

---

## Database

Use:

* MongoDB
* MongoDB Atlas

The production database must be hosted through MongoDB Atlas so that the application can be deployed and accessed remotely.

Do not use JSON files as the final database.

Do not use mock company data as the production source of truth.

---

## Authentication

Use secure authentication.

Preferred architecture:

* JWT access token
* refresh token strategy
* secure HTTP-only cookies where appropriate
* password hashing using bcrypt/argon2
* protected routes
* authentication middleware
* authorization middleware

Never expose passwords.

Never store plain-text passwords.

---

## Deployment

The architecture must be deployment-friendly.

Frontend should be deployable to:

* Vercel

Backend should be deployable to a Node-compatible hosting environment.

MongoDB should be:

* MongoDB Atlas

Environment variables must be used for:

* MongoDB URI
* JWT secrets
* Gemini API key
* email credentials
* external API credentials
* other sensitive configuration

Never hardcode secrets.

---

# 2. BRANDING

The official product name is:

# Codixa Companies

Do not call the product:

* Companies
* Company Manager
* Admin Companies
* Codixa Admin

The UI should consistently display:

**Codixa Companies**

Use the brand name naturally in:

* login screen
* sidebar
* browser title
* dashboard
* navigation
* empty states
* notifications
* emails where appropriate

---

# 3. DESIGN SYSTEM

The entire website must use this color palette:

```text
#EFFFFB
#50D890
#4F98CA
#272727
```

Do not randomly introduce unrelated colors.

Create centralized design tokens.

Example conceptual structure:

```text
primary
secondary
accent
background
surface
text
muted
border
success
warning
error
info
```

Map the provided colors intelligently to the design system.

The UI must be:

* modern
* clean
* minimal
* professional
* symmetrical
* balanced
* calm
* highly readable
* user friendly
* consistent
* responsive
* accessible

Avoid:

* excessive gradients
* excessive shadows
* excessive animations
* giant rounded cards everywhere
* unnecessary visual noise
* inconsistent spacing
* random colors
* overly complex navigation

The product should feel like a serious professional SaaS administration platform.

---

# 4. DESIGN PRINCIPLES

Every page must follow the same visual system.

Use consistent:

* spacing
* typography
* border radius
* shadows
* buttons
* inputs
* tables
* dropdowns
* modals
* drawers
* badges
* tabs
* pagination
* cards
* loading states
* empty states
* error states

Use a centralized component system.

Do not create five different button styles for five pages.

Do not duplicate UI components unnecessarily.

---

# 5. IMPORTANT DEVELOPMENT RULE

Before implementing anything:

## Phase 0 — Repository Audit

Inspect:

* existing files
* existing package.json
* frontend architecture
* backend architecture
* existing APIs
* existing database models
* existing styles
* existing components
* existing routes
* existing environment variables
* existing authentication
* existing dependencies

Determine:

1. what already exists
2. what can be reused
3. what must be refactored
4. what is missing
5. what should NOT be rewritten

Do not destroy working functionality unnecessarily.

Do not rewrite the entire repository blindly.

Create an implementation plan before making large changes.

---

# 6. SOURCE COMPANY DATABASE

A major requirement is importing the existing company dataset.

A Markdown file containing company information will be provided separately.

The company Markdown file is the source dataset for the initial company database.

You must:

1. Read the Markdown file.
2. Understand its structure.
3. Parse all companies.
4. Identify company fields.
5. Normalize inconsistent fields.
6. Detect duplicates.
7. Map categories.
8. Import all valid companies into MongoDB.
9. Preserve the available information.
10. Do not silently delete information.

Important:

The imported company dataset must NOT remain only in Markdown.

It must become real MongoDB documents.

---

# 7. COMPANY DATA MODEL

Design a robust Company schema.

Potential fields include:

```text
name
slug
logo
images
website
description
about
category
categories
industry
location
address
email
phone
socialLinks
employeeCount
companySize
foundedYear
rating
reviewCount
popularity
visibility
status
source
sourceUrl
jobs
createdAt
updatedAt
```

Do not blindly use every field above.

Analyze the actual dataset and design the schema properly.

The schema must support future expansion.

---

# 8. COMPANY CATEGORY SYSTEM

Every company must have one or more categories.

Examples:

```text
Web Development
Software Development
IT Services
IT Support
Digital Agency
Outsourcing
Outstaffing
FinTech
Banking
E-commerce
Marketing
Design
Telecommunications
Cybersecurity
AI
Other
```

The exact initial categories should be derived from the provided company dataset.

Create a proper Category model or category architecture if beneficial.

Administrators must be able to manage categories.

---

# 9. COMPANIES PAGE

Create:

# Companies

This is one of the core pages.

The page must display all companies from MongoDB.

Use a professional data table.

Columns should include appropriate fields such as:

* Company
* Category
* Industry
* Location
* Employees
* Rating
* Popularity
* Status
* Actions

Do not overcrowd the table.

---

# 10. COMPANY SEARCH

Users must be able to search companies.

Search should support:

* company name
* category
* industry
* location
* potentially description

Use debounced search where appropriate.

Search should happen efficiently through backend APIs.

Do not fetch the entire database into the browser just to search.

---

# 11. COMPANY FILTERING

Support filters such as:

* category
* industry
* location
* company size
* employee count
* rating
* popularity
* status

Filters must work together.

Example:

```text
Category = Web Development
Location = Yerevan
Employees > 50
```

The backend must support these filters.

---

# 12. PAGINATION

Companies must use real backend pagination.

Support:

* page
* limit
* total
* total pages

Do not load thousands of companies into the browser unnecessarily.

Use MongoDB indexes where useful.

---

# 13. COMPANY DETAILS PAGE

Clicking a company must open a detailed company page.

Display:

* company logo
* company name
* categories
* website
* location
* description
* About company
* what the company does
* employee count
* company size
* rating
* popularity
* social links
* vacancies
* favorite state
* application/request history where relevant

Design the page as a polished SaaS detail page.

---

# 14. COMPANY CRUD

Authorized administrators must be able to:

* create company
* edit company
* delete company
* soft-delete company
* restore company
* change category
* update company information
* upload/change company logo
* upload company images
* manage company status

Deletion should preferably use soft-delete.

Do not permanently destroy important records unless explicitly required.

---

# 15. ADD COMPANY UX

The Add Company flow must be:

* simple
* clean
* user friendly
* responsive

Use a modal, drawer, or dedicated form depending on the design.

Fields should be logically grouped.

Example:

## Basic Information

* Company Name
* Logo
* Website
* Description

## Classification

* Category
* Industry
* Company Size

## Contact

* Email
* Phone
* Address
* Location

## Social

* LinkedIn
* Facebook
* Instagram
* Other

---

# 16. USER MANAGEMENT

Create:

# Users

Only authorized roles can access this page.

Administrators must be able to:

* create user
* edit user
* disable user
* activate user
* delete/soft-delete user
* reset password
* assign role
* view user details

Creating a user should allow:

```text
Name
Surname
Email
Password
Role
Status
```

---

# 17. ROLE SYSTEM

At minimum support:

## SuperAdmin

Full access.

SuperAdmin can:

* manage companies
* manage users
* manage roles
* manage permissions
* view applicants
* view requests
* view CVs
* manage categories
* manage vacancies
* view activity
* manage notifications
* access system settings
* manage AI settings
* view audit logs

---

# 18. CUSTOM ROLES

Do NOT hardcode every permission directly inside UI components.

Create a real RBAC system.

Example:

```text
Role
  name
  description
  permissions[]
```

Permission examples:

```text
companies.read
companies.create
companies.update
companies.delete

users.read
users.create
users.update
users.delete

roles.read
roles.create
roles.update
roles.delete

applications.read
applications.update

cv.read
cv.delete

jobs.read
jobs.create
jobs.update
jobs.delete

notifications.read
settings.update
audit.read
ai.use
```

Administrators should be able to create custom roles.

Example:

```text
HR Manager
Recruiter
Company Manager
Viewer
Job Manager
```

Each role gets explicit permissions.

---

# 19. ROLES PAGE

Create:

# Roles

Display:

* role name
* description
* number of users
* permissions
* created date
* actions

Role creation/editing must provide a permission matrix.

Example:

```text
                Read   Create   Update   Delete

Companies        ✓       ✓        ✓        ✓
Users            ✓       ✓        ✓        ✓
Applications     ✓       -        ✓        -
CVs              ✓       -        -        ✓
Jobs             ✓       ✓        ✓        ✓
```

The UI must make permission management easy.

---

# 20. USER PROFILE

Every normal user must have a profile.

Required information:

* name
* surname
* profile image
* email
* phone if available
* profession
* position
* interests
* skills
* preferred categories
* preferred companies
* CVs
* favorite companies
* applications
* requested companies
* notifications
* settings

---

# 21. FIRST LOGIN PROFILE MODAL

When a newly created user logs in for the first time:

Show a mandatory profile completion modal.

Require:

* First Name
* Last Name
* Profile Photo
* Profession / Position
* basic profile information

The user should not be able to ignore this permanently.

After completion:

```text
profileCompleted = true
```

The modal should not appear again unless profile completion is reset.

---

# 22. REQUESTED COMPANIES

Create:

# Requested Companies

Every user should have a dedicated page showing companies they interacted with.

For example:

```text
Company
Request Type
CV
Date
Status
Number of Applications
Last Activity
```

A user can request/apply to a company.

---

# 23. APPLICATION TRACKING

Create a proper Application model.

Example lifecycle:

```text
draft
sent
viewed
in_review
interview
accepted
rejected
withdrawn
```

Track:

* user
* company
* vacancy
* CV
* message
* email
* date
* status
* history

Every application should have a history.

---

# 24. APPLICATION HISTORY

For every user/company relationship, show:

```text
Application #1
Date
Vacancy
CV used
Message
Status

Application #2
Date
Vacancy
CV used
Message
Status
```

The user must be able to see how many times they applied.

Administrators must also see this.

---

# 25. SUPERADMIN USER DETAIL

SuperAdmin must be able to open any user.

The user detail page should show:

## Profile

* name
* surname
* photo
* profession
* email
* role
* status

## CVs

All uploaded CVs.

## Applications

All companies applied to.

## Application Count

How many times the user applied to each company.

## Favorites

All favorite companies.

## Activity

Relevant user activity.

## Notifications

Relevant notifications.

## History

Full interaction history where authorized.

---

# 26. CV MANAGEMENT

Create:

# My CVs

Users can upload multiple CVs.

Each CV should have:

```text
title
file
fileType
fileSize
uploadedAt
updatedAt
isDefault
targetPosition
```

Examples:

```text
Frontend Developer CV
React Developer CV
Junior Full Stack CV
```

---

# 27. CV VIEWER

When a user clicks a CV:

Open it in a beautiful document viewer when technically possible.

Support common formats such as:

* PDF

Potentially support:

* DOC
* DOCX

Do not expose private files publicly.

Use secure access.

---

# 28. CV VERSIONING

Do not overwrite CVs unnecessarily.

Allow users to maintain multiple CV versions.

Allow:

```text
Set as default
Rename
Delete
Preview
Download
```

---

# 29. FAVORITES

Create:

# Favorites

Users can favorite companies.

The page should show:

* favorite companies
* company logo
* category
* current vacancies
* rating
* popularity
* latest activity

Allow:

* remove favorite
* open company
* view vacancies

---

# 30. NOTIFICATIONS

Create:

# Notifications

Notifications may include:

```text
New company added
New vacancy found
Application status changed
Company responded
CV request
System notification
AI search completed
```

Each notification can include:

* title
* message
* image/icon
* type
* read/unread
* createdAt
* relatedEntity

---

# 31. REAL-TIME LEADERBOARD

Create:

# Leaderboard

The leaderboard should provide company intelligence.

Possible ranking metrics:

## Popularity

Based on:

* views
* favorites
* applications
* interactions

## Employee Count

Companies ranked by employee count.

## Public Reviews

Where reliable public data is available.

## Rating

Where public rating data exists.

## Visibility

Based on public online presence.

## Growth / Activity

Where measurable data is available.

Do not fabricate data.

Every metric must have a source or clearly indicate that it is an internal Codixa metric.

---

# 32. LEADERBOARD UI

Create tabs/filters:

```text
Most Popular
Most Reviewed
Largest Companies
Highest Rated
Most Active
Most Applied
```

Allow:

* category filter
* date range
* search
* sorting

The leaderboard should feel dynamic.

---

# 33. AI COMPANY JOB SEARCH

This is one of the most important features.

Create an AI feature where a user can select a company and ask:

> Find all current jobs/vacancies from this company across the web.

The system must use:

* Gemini API
* backend tools
* web search integration
* company database

---

# 34. AI ARCHITECTURE

Gemini must NOT directly access MongoDB.

Use tool/function calling.

Architecture:

```text
Next.js
   ↓
Express API
   ↓
AI Service
   ↓
Gemini
   ↓
Tools
   ├── getCompany()
   ├── searchWeb()
   ├── searchJobs()
   ├── getCompanyJobs()
   └── saveDiscoveredJobs()
   ↓
MongoDB
```

Gemini should reason about the task.

Backend tools perform actual operations.

---

# 35. AI JOB SEARCH FLOW

Example:

User selects:

```text
Company = Example Company
```

Then clicks:

```text
Find Jobs with AI
```

The backend sends Gemini:

```text
Find current public vacancies for this company.
Search official company careers pages and relevant public job sources.
Return structured vacancy information.
```

The agent should search:

* official company website
* company careers page
* public job platforms
* public company pages
* other legitimate public sources

Do not use unauthorized scraping.

Respect:

* robots.txt
* website terms
* rate limits
* public API policies
* authentication boundaries

If a source does not allow automated access, do not bypass it.

---

# 36. AI JOB RESULT FORMAT

AI must return structured data.

Example:

```text
title
company
location
employmentType
description
requirements
salary
source
sourceUrl
postedAt
applicationUrl
confidence
```

Do not save hallucinated jobs.

If the AI cannot verify a vacancy:

```text
verified = false
```

If nothing is found:

Display:

```text
No active vacancies found.
```

Do not invent a vacancy.

---

# 37. AI SEARCH HISTORY

Create:

# AI Searches

Track:

* user
* company
* query
* search date
* sources
* results count
* status
* duration
* errors

This helps debugging and prevents unnecessary repeated AI calls.

---

# 38. AI COST CONTROL

Do not allow unlimited AI requests blindly.

Implement:

* rate limiting
* request limits
* caching
* duplicate search detection
* optional cooldown
* logging
* graceful failure

Cache recently discovered vacancies where appropriate.

---

# 39. STAFF.AM INTEGRATION

The platform should have a Job Discovery integration for Staff.am or other legitimate public job data sources.

Important:

Do not build fragile browser automation if an official/public endpoint exists.

First inspect whether the relevant public API or endpoint is accessible.

If a legitimate endpoint is available:

Create an adapter:

```text
StaffAmProvider
```

Architecture:

```text
JobProvider
   ├── StaffAmProvider
   ├── CompanyWebsiteProvider
   └── OtherProvider
```

This prevents the entire application from becoming dependent on one source.

---

# 40. JOB DISCOVERY PAGE

Create:

# Jobs

Display vacancies discovered from connected sources.

Filters:

* category
* company
* location
* position
* employment type
* source
* date
* remote
* salary where available

Search must be fast.

---

# 41. STAFF.AM JOB SEARCH

Users should be able to:

* browse available jobs
* filter jobs
* search positions
* filter by company
* filter by category
* open job details
* save jobs
* apply where supported

If the external source supports an official application endpoint, use it.

Otherwise redirect the user to the legitimate source.

Do not pretend an application was submitted if it was not.

---

# 42. APPLICATION EMAIL SYSTEM

The system may provide assisted application functionality.

User selects:

```text
Company
Vacancy
CV
```

Then the system opens an application composer.

Fields:

```text
Recipient
Subject
Message
CV attachment
```

The system may automatically fill:

* company email
* vacancy title
* user information
* selected CV

But the user should have a chance to review before sending unless an explicit auto-send setting is enabled.

---

# 43. EMAIL HISTORY

Create:

# Sent Applications

Every sent email should be tracked.

Store:

```text
recipient
company
vacancy
subject
message
CV
sentAt
status
providerMessageId
```

The user can open an application and see:

```text
Company
Vacancy
Date
Subject
Message
CV used
Status
```

---

# 44. COMPANY RESPONSE TRACKING

Where technically and legally possible, support email response tracking.

Do not pretend to have access to a user's private mailbox unless they explicitly connect it.

If email integration is implemented:

* OAuth
* explicit user consent
* secure tokens
* minimal permissions
* encrypted credentials where required

Users should see responses associated with applications.

Example:

```text
Example Company
Frontend Developer
Applied: Aug 12

Response:
Company replied

[Open response]
```

---

# 45. EMAIL INTEGRATION ARCHITECTURE

Abstract the email provider.

Example:

```text
EmailProvider
   ├── GmailProvider
   ├── OutlookProvider
   └── SMTPProvider
```

Do not tightly couple the application to one provider.

---

# 46. USER EMAIL SETTINGS

Create:

# Settings → Email

Allow users to configure:

* connected email
* sender email
* email signature
* default subject
* default application message
* automatic response tracking
* notification preferences

Never expose OAuth tokens.

---

# 47. USER SETTINGS

Create:

# Settings

Sections:

## Profile

* name
* surname
* profile image
* profession

## Account

* email
* password
* security

## Job Preferences

* preferred roles
* categories
* locations
* remote preference
* preferred companies

## Notifications

* email notifications
* application notifications
* company notifications
* job notifications

## AI

* AI search preferences
* search limits
* automatic search settings

---

# 48. DASHBOARD

Create:

# Dashboard

SuperAdmin dashboard should provide high-level system information.

Cards:

```text
Total Companies
Total Users
Total Jobs
Total Applications
Total CVs
Total Favorites
```

Charts:

* applications over time
* users over time
* companies by category
* vacancies by category
* most popular companies
* most active companies

Recent activity:

* latest company added
* latest user
* latest application
* latest job
* latest AI search

---

# 49. SIDEBAR

Create a clean professional sidebar.

Potential navigation:

```text
Dashboard

Companies
Jobs
Leaderboard

Users
Roles
Applications
CVs

Notifications

AI Search

Settings
```

Navigation must be role-aware.

Users should only see pages they have permission to access.

---

# 50. RESPONSIVE DESIGN

The application must work on:

* desktop
* laptop
* tablet
* mobile

Tables must have a mobile strategy.

Do not simply allow horizontal scrolling everywhere.

For mobile:

* cards
* drawers
* responsive tables
* bottom sheets where appropriate

---

# 51. UI STATES

Every data-driven page must support:

## Loading

Skeleton loaders.

## Empty

Helpful empty state.

## Error

Clear error message and retry action.

## Success

Toast or inline success feedback.

## Permission denied

Professional access denied state.

Do not leave blank screens.

---

# 52. FORM VALIDATION

Use proper frontend and backend validation.

Validate:

* required fields
* email
* URLs
* password strength
* file types
* file size
* company name
* categories

Never trust frontend validation alone.

Backend must validate everything.

---

# 53. FILE UPLOADS

For:

* company logos
* company images
* profile images
* CVs

Use a proper file storage strategy.

Do not store large files directly inside MongoDB unless there is a strong architectural reason.

Prefer object storage.

The storage layer must be abstracted.

Example:

```text
StorageProvider
```

So it can later support:

* Cloudinary
* S3
* Cloudflare R2
* Vercel Blob
* another object storage provider

---

# 54. SECURITY

Implement:

* authentication
* authorization
* rate limiting
* input validation
* secure headers
* CORS configuration
* password hashing
* secure cookies
* JWT expiration
* refresh token rotation where appropriate
* file validation
* upload restrictions
* MongoDB injection protection
* XSS prevention
* CSRF protection where applicable
* audit logging

Never trust:

* request body
* query params
* uploaded files
* client permissions
* client roles

---

# 55. AUDIT LOGS

Create:

# Audit Logs

Track important administrative actions.

Example:

```text
Admin
Action
Entity
Entity ID
Timestamp
IP where appropriate
Metadata
```

Examples:

```text
SuperAdmin created company
SuperAdmin deleted company
Admin changed user role
Admin changed permissions
User application submitted
User CV uploaded
```

Do not log passwords or secrets.

---

# 56. DATABASE INDEXING

Analyze MongoDB query patterns.

Create appropriate indexes for:

* company name
* slug
* category
* location
* user email
* role
* application user
* application company
* jobs company
* jobs title
* notification user
* favorites user/company

Avoid unnecessary indexes.

---

# 57. API ARCHITECTURE

Use versioned APIs.

Example:

```text
/api/v1/auth
/api/v1/users
/api/v1/roles
/api/v1/companies
/api/v1/categories
/api/v1/jobs
/api/v1/applications
/api/v1/cvs
/api/v1/favorites
/api/v1/notifications
/api/v1/leaderboard
/api/v1/ai
/api/v1/settings
/api/v1/audit
```

Use consistent responses.

Example:

```json
{
  "success": true,
  "data": {},
  "message": "Success"
}
```

Errors should have consistent structure.

---

# 58. BACKEND ARCHITECTURE

Use a structure similar to:

```text
backend/
  src/
    config/
    controllers/
    middleware/
    models/
    routes/
    services/
    repositories/
    validators/
    utils/
    integrations/
      ai/
      jobs/
      email/
      storage/
    providers/
    jobs/
    types/
    app.ts
    server.ts
```

Do not put business logic inside route files.

Do not put database logic inside controllers.

Controllers should remain thin.

---

# 59. FRONTEND ARCHITECTURE

Use a structure similar to:

```text
frontend/
  src/
    app/
    components/
      ui/
      layout/
      tables/
      forms/
      modals/
    features/
      auth/
      companies/
      users/
      roles/
      jobs/
      applications/
      cvs/
      favorites/
      notifications/
      leaderboard/
      ai/
    hooks/
    services/
    lib/
    utils/
    types/
    constants/
    styles/
```

Use feature-oriented architecture.

---

# 60. API CLIENT

Create a centralized API client.

Do not scatter:

```text
fetch(...)
axios(...)
```

randomly throughout components.

Use services such as:

```text
companyService
userService
roleService
jobService
applicationService
cvService
notificationService
aiService
```

---

# 61. STATE MANAGEMENT

Use server-state management appropriately.

Do not put all API data into global state.

Separate:

```text
server state
UI state
authentication state
local form state
```

Use caching and invalidation appropriately.

---

# 62. ERROR HANDLING

Backend:

Central error middleware.

Frontend:

Global API error handling.

Errors should provide useful information without exposing sensitive internals.

Never return stack traces in production.

---

# 63. LOGGING

Implement structured server logging.

Log:

* request errors
* important operations
* AI requests
* external API failures
* database errors
* email failures

Do not log:

* passwords
* API keys
* JWT secrets
* OAuth tokens
* CV contents
* private email contents unnecessarily

---

# 64. AI TOOL DESIGN

The AI tool layer should be modular.

Potential tools:

```text
getCompanies
getCompany
searchCompanies
searchWeb
searchJobs
getCompanyJobs
getUserPreferences
getUserCVs
saveJob
saveDiscoveredJobs
```

The Gemini model should decide when to call tools.

Backend validates tool arguments before executing them.

---

# 65. AI PROMPT DESIGN

Create a dedicated system prompt for the AI agent.

The AI must:

1. Never invent vacancies.
2. Clearly distinguish verified and unverified information.
3. Prefer official company sources.
4. Prefer current information.
5. Return structured results.
6. Cite sources.
7. Explain when nothing is found.
8. Never fabricate emails.
9. Never fabricate application URLs.
10. Never claim an application was submitted unless the backend confirms it.

---

# 66. JOB NORMALIZATION

Different sources may return different structures.

Normalize everything into one Job schema.

Example:

```text
title
companyId
companyName
description
requirements
location
employmentType
salary
source
sourceUrl
applicationUrl
postedAt
expiresAt
verified
confidence
externalId
```

Use `externalId + source` for duplicate detection.

---

# 67. DUPLICATE PREVENTION

Prevent duplicate:

* companies
* jobs
* applications
* favorites
* notifications

Examples:

Company:

```text
normalizedName + website
```

Job:

```text
source + externalId
```

Favorite:

```text
userId + companyId
```

Application:

Use a meaningful uniqueness strategy based on business rules.

---

# 68. COMPANY IMPORT SYSTEM

Do not make the initial Markdown import a one-off script that can never be reused.

Create an importer.

Example:

```text
scripts/
  importCompanies.ts
```

The importer should:

1. read Markdown
2. parse companies
3. normalize data
4. validate
5. detect duplicates
6. upsert into MongoDB
7. print import summary

Example output:

```text
Companies discovered: 420
Imported: 398
Updated: 18
Duplicates: 4
Failed: 0
```

---

# 69. SEEDING

Create controlled seed scripts for:

* SuperAdmin
* default roles
* default permissions
* categories

Never create a default production password without clearly requiring the administrator to change it.

---

# 70. ENVIRONMENT VARIABLES

Create `.env.example`.

Example:

```text
MONGODB_URI=
JWT_SECRET=
JWT_REFRESH_SECRET=
GEMINI_API_KEY=

EMAIL_HOST=
EMAIL_PORT=
EMAIL_USER=
EMAIL_PASSWORD=

STORAGE_PROVIDER=
STORAGE_BUCKET=
STORAGE_ACCESS_KEY=
STORAGE_SECRET_KEY=
```

Never commit `.env`.

---

# 71. API DOCUMENTATION

Document all major API endpoints.

Include:

* method
* route
* authentication
* permissions
* request body
* query params
* response
* errors

Create an API documentation strategy such as OpenAPI/Swagger if appropriate.

---

# 72. TESTING

Create tests for critical functionality.

At minimum:

## Authentication

* login
* invalid login
* protected route
* role restriction

## Companies

* create
* update
* delete
* search
* filter
* pagination

## Users

* create
* update
* role assignment

## Applications

* create
* history
* status update

## CVs

* upload
* permissions
* delete

## AI

* valid query
* empty result
* external API failure
* hallucination prevention

---

# 73. PERFORMANCE

Optimize:

* MongoDB queries
* indexes
* pagination
* frontend rendering
* image loading
* API caching
* AI calls
* external requests

Do not make unnecessary database requests.

Do not call Gemini multiple times for the same request unless required.

---

# 74. BACKGROUND JOBS

Some operations should not block normal HTTP requests.

Consider background jobs for:

* AI company job discovery
* external job synchronization
* email processing
* notification processing
* leaderboard recalculation
* large imports

Use a queue architecture if justified.

Keep the system modular so a queue can be introduced without rewriting business logic.

---

# 75. REAL-TIME FEATURES

Where useful, support real-time updates for:

* notifications
* AI search progress
* application status
* background job status

Possible architecture:

```text
WebSocket / SSE
```

Do not add real-time infrastructure where polling is sufficient.

---

# 76. AI SEARCH PROGRESS UI

When AI searches multiple sources, do not show a frozen spinner.

Show progress:

```text
Finding company...
✓ Company identified

Searching official website...
✓ Official website checked

Searching public job sources...
✓ Job sources checked

Analyzing results...
✓ Analysis complete
```

This should feel like a real intelligent workflow.

---

# 77. COMPANY INTELLIGENCE

A company detail page can include:

```text
Company Overview
Industry
Categories
Employee Size
Public Presence
Vacancies
Popularity
Applications
User Favorites
AI Job Discovery
```

Potential future metrics:

* online presence score
* hiring activity
* vacancy frequency
* company popularity
* applicant interest

Clearly distinguish internal metrics from public data.

---

# 78. DASHBOARD ANALYTICS

Admin analytics can include:

```text
Companies by Category
Users by Role
Applications by Status
Vacancies by Category
Most Favorited Companies
Most Applied Companies
AI Searches
```

Charts must be useful.

Avoid decorative charts with no analytical value.

---

# 79. ACCESS CONTROL MATRIX

Create a centralized permission system.

Do not implement permissions separately in every page.

The backend must always be authoritative.

Example:

```text
SuperAdmin
    *
    
Admin
    companies.*
    jobs.*
    applications.read
    users.read

Recruiter
    jobs.*
    applications.read
    companies.read

Viewer
    companies.read
    jobs.read
```

The exact role configuration should be data-driven.

---

# 80. ROUTE PROTECTION

Frontend routes must be protected for UX.

Backend routes must ALSO be protected for security.

Never rely only on frontend route guards.

---

# 81. SEO

Public company/job pages should be SEO-friendly if the product exposes public pages.

Use:

* metadata
* Open Graph
* semantic HTML
* structured data where appropriate
* clean URLs
* slugs

Example:

```text
/companies/company-name
/jobs/frontend-developer-company-name
```

Admin pages should not be indexed.

---

# 82. ACCESSIBILITY

Follow accessibility principles.

Support:

* keyboard navigation
* labels
* focus states
* contrast
* semantic HTML
* screen reader-friendly controls
* accessible dialogs

---

# 83. ANIMATION

Use subtle animations.

Good:

* page transitions
* modal entrance
* dropdown
* table updates
* toast
* skeleton transitions
* AI progress

Avoid:

* excessive movement
* slow transitions
* distracting effects

Animations should improve usability, not reduce it.

---

# 84. GLOBAL SEARCH

Add a global search capability if appropriate.

Potentially search:

```text
Companies
Jobs
Users
Applications
```

Display grouped results.

Example:

```text
Companies
  Picsart
  10Web

Jobs
  Frontend Developer
  React Developer

Users
  ...
```

Respect permissions.

---

# 85. COMMAND PALETTE

Consider adding a command palette:

```text
Search companies
Create company
Create user
Open applications
Open jobs
Start AI search
Open settings
```

Keyboard shortcut:

```text
Cmd/Ctrl + K
```

This is especially useful for an admin platform.

---

# 86. ACTIVITY CENTER

Add an activity center where appropriate.

Examples:

```text
Company created
User created
New vacancy found
Application sent
CV uploaded
AI search completed
```

This can complement notifications.

---

# 87. EMPTY STATES

Do not use generic:

```text
No data
```

Instead:

```text
No companies found

Try changing your filters or add a new company.
```

Provide useful actions.

---

# 88. MOBILE COMPANY EXPERIENCE

On mobile:

Company table rows should transform into cards or compact rows.

Each card can show:

```text
Logo
Company
Category
Rating
Location
Employees
Action
```

Click opens details.

---

# 89. ADMIN EXPERIENCE

The admin panel should optimize for productivity.

Examples:

* keyboard-friendly forms
* bulk actions
* quick filters
* saved filters
* search
* pagination
* sorting
* confirmation dialogs
* undo where safe
* contextual actions

---

# 90. BULK OPERATIONS

Consider bulk operations for administrators:

```text
Select companies
Bulk category change
Bulk status change
Bulk delete
Bulk export
```

Only implement destructive actions with confirmation.

---

# 91. EXPORT

Authorized administrators may export:

* companies
* users
* applications
* jobs

Potential formats:

* CSV
* Excel

Do not expose sensitive fields to unauthorized users.

---

# 92. DATA PRIVACY

User CVs, emails, applications and profile information are private.

Implement authorization checks for every private resource.

A user should only access their own:

* CVs
* applications
* email history
* private settings

unless an authorized administrator has permission.

---

# 93. ADMIN PRIVACY

Even SuperAdmin access should be intentional.

Every sensitive admin action should be auditable.

Do not expose passwords, authentication tokens or private credentials.

---

# 94. NOTIFICATION ENGINE

Create a reusable notification service.

Example:

```text
notificationService.create({
  userId,
  type,
  title,
  message,
  entityType,
  entityId
})
```

This allows every feature to generate notifications consistently.

---

# 95. COMPANY EVENTS

Potential company events:

```text
CompanyCreated
CompanyUpdated
CompanyDeleted
JobDiscovered
ApplicationCreated
ApplicationStatusChanged
CompanyFavorited
```

Use an event-oriented architecture where useful.

---

# 96. PRODUCT QUALITY RULE

Every feature must be implemented as a complete flow.

Do not implement only the UI.

For example:

Adding a company means:

```text
UI
↓
Validation
↓
API
↓
Authorization
↓
Controller
↓
Service
↓
Database
↓
Response
↓
UI update
↓
Notification if appropriate
↓
Audit log
```

Do not mark a feature complete if only the frontend exists.

---

# 97. PHASED IMPLEMENTATION

Implement in this exact order.

---

# PHASE 1 — FULL REPOSITORY AUDIT

Tasks:

* inspect repository
* inspect package files
* inspect existing architecture
* identify frontend
* identify backend
* identify database
* identify existing dependencies
* identify reusable components
* identify conflicts
* identify missing pieces

Create:

```text
docs/ARCHITECTURE_AUDIT.md
```

Do not make destructive changes yet.

---

# PHASE 2 — ARCHITECTURE

Design:

* frontend architecture
* backend architecture
* database architecture
* authentication
* RBAC
* integrations
* AI
* storage
* email
* job providers

Create:

```text
docs/ARCHITECTURE.md
```

---

# PHASE 3 — DESIGN SYSTEM

Implement:

* colors
* typography
* spacing
* components
* layout
* sidebar
* buttons
* forms
* tables
* dialogs
* notifications
* badges

Use:

```text
#EFFFFB
#50D890
#4F98CA
#272727
```

---

# PHASE 4 — DATABASE

Implement MongoDB Atlas connection.

Create schemas/models for:

```text
User
Role
Permission
Company
Category
Job
Application
CV
Favorite
Notification
AI Search
Audit Log
```

Add indexes.

---

# PHASE 5 — AUTHENTICATION

Implement:

* registration where appropriate
* login
* logout
* password hashing
* JWT
* refresh token
* protected routes
* session handling
* authentication middleware

---

# PHASE 6 — RBAC

Implement:

* roles
* permissions
* role middleware
* permission middleware
* role management
* permission management

---

# PHASE 7 — COMPANY IMPORT

Read the provided company Markdown dataset.

Create the importer.

Import every valid company into MongoDB.

Generate a clear import report.

Do not manually type hundreds of companies.

---

# PHASE 8 — COMPANIES CRUD

Implement:

* company list
* search
* filters
* pagination
* create
* edit
* delete
* restore
* details
* logo
* images
* categories

---

# PHASE 9 — USERS & ROLES

Implement:

* Users page
* user details
* create user
* edit user
* disable user
* Roles page
* permission matrix

---

# PHASE 10 — USER PROFILE

Implement:

* profile
* first-login modal
* profile image
* profession
* preferences
* settings

---

# PHASE 11 — CV SYSTEM

Implement:

* upload
* list
* preview
* rename
* default CV
* delete
* secure access

---

# PHASE 12 — FAVORITES

Implement:

* favorite company
* unfavorite
* favorites page
* favorite company vacancies

---

# PHASE 13 — JOB SYSTEM

Implement:

* Job model
* Jobs page
* filters
* search
* pagination
* job details
* company relationship
* source
* verification

---

# PHASE 14 — STAFF.AM / JOB PROVIDERS

Research the available legitimate public API/endpoints.

Implement provider abstraction.

Do not hardcode Staff.am logic into every feature.

Use:

```text
JobProvider
```

---

# PHASE 15 — APPLICATION SYSTEM

Implement:

* apply
* selected CV
* application message
* status
* history
* requested companies
* admin applicant view

---

# PHASE 16 — EMAIL

Implement provider abstraction.

Support the safest feasible email architecture.

Implement:

* compose
* send
* history
* application email
* response tracking where authorized

---

# PHASE 17 — NOTIFICATIONS

Implement:

* notification service
* notification center
* read/unread
* company notification
* job notification
* application notification
* AI notification

---

# PHASE 18 — LEADERBOARD

Implement:

* popularity
* ratings
* employee count
* applications
* favorites
* categories
* sorting
* filtering

Only use real/traceable data.

---

# PHASE 19 — GEMINI AI

Integrate:

```text
@google/genai
```

Use environment variable:

```text
GEMINI_API_KEY
```

Create:

```text
AI Service
AI Tool Registry
AI Search History
AI Result Normalizer
```

---

# PHASE 20 — AI JOB DISCOVERY

Implement:

```text
Company
↓
AI Search
↓
Search tools
↓
Public sources
↓
Normalize
↓
Verify
↓
Save jobs
↓
Show results
```

---

# PHASE 21 — AI UI

Create an elegant AI search experience.

Example:

```text
Find Jobs with AI
```

Show:

```text
Searching...
✓ Company identified
✓ Official website checked
✓ Job sources checked
✓ Results analyzed
```

Then show structured results.

---

# PHASE 22 — DASHBOARD

Implement:

* metrics
* charts
* activity
* company analytics
* job analytics
* application analytics
* AI analytics

---

# PHASE 23 — ADMIN UX

Improve:

* bulk operations
* global search
* command palette
* quick actions
* saved filters
* responsive admin experience

---

# PHASE 24 — SECURITY AUDIT

Review:

* authentication
* authorization
* file uploads
* API access
* MongoDB queries
* CORS
* secrets
* rate limits
* private resources
* email integration

---

# PHASE 25 — PERFORMANCE AUDIT

Review:

* database indexes
* API response times
* frontend rendering
* images
* pagination
* caching
* AI requests
* external integrations

---

# PHASE 26 — TESTING

Run:

* unit tests
* integration tests
* API tests
* authentication tests
* permission tests
* critical UI tests

Fix failures.

---

# PHASE 27 — FINAL UX POLISH

Review every page.

Check:

* spacing
* typography
* alignment
* responsiveness
* loading
* empty state
* error state
* accessibility
* animations
* consistency

The UI must feel like one product.

---

# PHASE 28 — DEPLOYMENT

Prepare:

## Frontend

Next.js → Vercel

## Backend

Express.js → production Node hosting

## Database

MongoDB Atlas

## Environment variables

Configure production secrets.

Create deployment documentation.

---

# 98. FINAL ACCEPTANCE CRITERIA

The application is not considered complete until:

* MongoDB Atlas works
* authentication works
* RBAC works
* SuperAdmin works
* custom roles work
* company import works
* all companies are stored in MongoDB
* company CRUD works
* company search works
* company filtering works
* pagination works
* company details work
* user management works
* roles work
* permissions work
* first-login profile works
* CV management works
* favorites work
* jobs work
* job providers work
* application tracking works
* notifications work
* leaderboard works
* AI Gemini integration works
* AI job search works
* AI search history works
* email architecture works where configured
* audit logs work
* security checks pass
* responsive UI works
* loading/empty/error states exist
* deployment configuration exists

---

# 99. IMPORTANT IMPLEMENTATION RULES FOR CLAUDE CODE

## Rule 1

Do not implement everything in one giant operation.

Work phase-by-phase.

---

## Rule 2

After every phase:

1. inspect the implementation
2. run relevant tests
3. fix errors
4. verify architecture
5. summarize what was completed
6. identify the next phase

---

## Rule 3

Do not continue blindly after errors.

If a dependency, API, database connection or external service fails:

* diagnose it
* fix it
* document it
* continue only after the foundation is stable

---

## Rule 4

Do not create fake functionality.

If an external service cannot be accessed:

Do not simulate a successful request.

Clearly isolate the integration behind an adapter.

---

## Rule 5

Do not fabricate data.

Especially:

* vacancies
* ratings
* reviews
* employee counts
* company emails
* application status
* external API results

---

## Rule 6

Do not expose secrets.

Use `.env`.

---

## Rule 7

Do not bypass authentication or authorization for convenience.

---

## Rule 8

Do not duplicate business logic.

Business logic belongs in services.

---

## Rule 9

Do not create giant components.

Split complex UI into reusable components.

---

## Rule 10

Do not create random styling.

Use the Codixa Companies design system.

---

# 100. EXTRA FEATURES TO CONSIDER

Where architecturally appropriate, consider:

### Saved Company Searches

Users can save:

```text
Web Development + Yerevan
```

and receive notifications when matching companies/jobs appear.

### Saved Job Searches

Users can save:

```text
React Developer + Remote
```

### Smart Recommendations

Recommend companies based on:

* CV
* skills
* preferences
* favorite companies
* application history

### Company Comparison

Allow comparing companies side-by-side.

Example:

```text
Company A vs Company B
```

Compare:

* category
* employee count
* popularity
* vacancies
* rating
* applications

### Job Match Score

Calculate:

```text
User Profile
+
CV
+
Job Requirements
=
Match Score
```

Clearly label it as an AI-assisted estimate.

### Company Watchlist

Notify users when:

* new vacancy appears
* company profile changes
* company becomes more popular

### Application Pipeline

Visual Kanban:

```text
Applied
↓
Viewed
↓
Interview
↓
Offer
↓
Accepted / Rejected
```

### AI CV Analysis

Potential future feature:

Upload CV → AI analyzes:

* skills
* experience
* technologies
* target roles

Then recommends matching jobs.

### AI Application Assistant

AI can help draft:

* cover letter
* application message
* email subject

But user must be able to review/edit it.

---

# 101. PRODUCT VISION

Codixa Companies should eventually become a unified platform where a user can:

```text
Discover Companies
        ↓
Understand Companies
        ↓
Discover Vacancies
        ↓
Use AI to Search Vacancies
        ↓
Save Companies
        ↓
Upload CVs
        ↓
Apply
        ↓
Track Applications
        ↓
Receive Responses
        ↓
Manage Career Activity
```

And where administrators can:

```text
Manage Companies
        ↓
Manage Users
        ↓
Manage Roles
        ↓
Manage Permissions
        ↓
Manage Jobs
        ↓
Monitor Applications
        ↓
Manage AI
        ↓
Monitor Platform Activity
        ↓
Analyze Company Intelligence
```

---

# 102. FINAL ARCHITECTURAL PRINCIPLE

The most important principle is:

> Build Codixa Companies as a scalable platform, not as a collection of pages.

Every module must be independent enough to evolve.

The architecture must allow future integrations without rewriting the core application.

Examples:

```text
MongoDB
   ↓
Repository Layer

Staff.am
Company Websites
Other Job Sources
   ↓
Job Provider Layer

Gemini
Other AI Providers
   ↓
AI Provider Layer

Gmail
Outlook
SMTP
   ↓
Email Provider Layer

Cloudinary
S3
R2
   ↓
Storage Provider Layer
```

This means the platform can evolve without being locked into one vendor.

---

# 103. START NOW

Start with:

## PHASE 1 — REPOSITORY AUDIT

Do not start coding the full application immediately.

First:

1. inspect the repository
2. understand the existing code
3. identify reusable parts
4. identify missing architecture
5. inspect the provided company Markdown dataset
6. identify the actual company data structure
7. produce `docs/ARCHITECTURE_AUDIT.md`
8. produce the implementation plan
9. wait until the architecture is clear
10. then proceed phase-by-phase

At every phase, maintain production-quality standards.

The final product name must remain:

# Codixa Companies

The product must use the provided colors:

```text
#EFFFFB
#50D890
#4F98CA
#272727
```

The final application must be:

**modern + symmetrical + professional + calm + scalable + responsive + secure + user-friendly + production-ready.**
