# CareerConnect — Project Requirements

## 1. Purpose

CareerConnect is a web job marketplace for people looking for work and recruiters
hiring for open roles. It combines recruiter-created CareerConnect jobs with
clearly attributed public listings from Jobicy. Candidates can discover roles,
view locations, save jobs, apply to CareerConnect jobs, and track their
applications. Recruiters can publish jobs and review applicants.

This document records the product scope, rules, quality expectations, and
current implementation status. The companion [Project Handbook](./PROJECT_HANDBOOK.md)
explains how to install, run, and extend the code.

### Status at the time of writing

- The frontend and API are implemented and run locally.
- The repository is pushed to
  [github.com/anilvijayagiri114/careerconnect](https://github.com/anilvijayagiri114/careerconnect).
- Vercel configuration is present for separate frontend and API projects, but
  production deployment is pending secure environment-variable setup.
- The six-hour feed freshness check is implemented. The Vercel scheduled
  refresh is daily to remain compatible with Vercel Hobby limits.

## 2. Users and permissions

| Role | Main responsibilities | Expected access |
|---|---|---|
| Visitor | Explore the landing page and marketplace; register or sign in | Public pages and public job listings |
| Candidate | Search and filter jobs, save roles, apply to CareerConnect jobs, review own applications | Candidate application endpoints |
| Recruiter | Publish jobs and review candidates who applied | Recruiter job and application endpoints |

Accounts are created as either `candidate` or `recruiter`. The API validates
the role and enforces role checks on protected operations. Frontend route
protection improves navigation and user experience; API authorization remains
the security boundary.

## 3. Functional requirements

### FR-01 — Landing page

- Explain the CareerConnect value proposition and link to registration and job
  discovery.
- Show featured opportunities from both CareerConnect and Jobicy when available.
- Identify each listing's source. Jobicy roles link to the original listing and
  application destination.
- Continue to show CareerConnect jobs if the external feed is unavailable.

### FR-02 — Account registration and sign-in

- Register with name, email, password, and role.
- Validate email format and required fields; the API currently requires a
  password of at least six characters.
- Hash stored passwords; never return a password in user responses.
- Sign in and issue a bearer token. The frontend stores the token in browser
  local storage and sends it with API requests.
- Restore the signed-in user from `/auth/me`; clear an invalid token.
- Preserve the original protected destination when a visitor signs in.

### FR-03 — Marketplace discovery

- Show recruiter-created jobs and external listings together while preserving
  their source/type distinction.
- Search by job text and location; filter by workplace type and employment
  type.
- Allow the user to save/unsave listings and filter to saved listings. Saved
  listing identifiers are stored in that browser's local storage.
- Paginate marketplace results (12 per page in the current UI).
- Offer list and map views and provide a clear loading, empty, or error state.

### FR-04 — Job details and applications

- Open detail pages for CareerConnect jobs.
- Require a signed-in candidate to apply to a CareerConnect job.
- Reject applications from recruiters, applications to a recruiter's own job,
  and duplicate applications to the same job.
- Show a candidate their submitted applications and current status.
- For external Jobicy roles, send the user to the original source/application
  page; do not represent an external application as a CareerConnect application.

### FR-05 — Recruiter job publishing

- A recruiter can publish a job with title, company, location, description, and
  positive salary.
- Published jobs are owned by the recruiter who created them.
- New applications start with `pending` status.

### FR-06 — Recruiter application review

- Recruiters can view applications, candidate contact information, status, and
  the associated job.
- Candidate application history is limited to the signed-in candidate.
- Before production, recruiter application reads must be scoped to jobs owned
  by the signed-in recruiter (see the current security/authorization notes
  below).

### FR-07 — Location map

- Display mappable job locations on an OpenStreetMap-based map.
- Resolve locations on demand through Nominatim and cache successful and
  unsuccessful lookups in the database; the browser also caches resolved
  coordinates locally.
- Show job details or an original-source link from a marker popup.
- Keep map tile attribution visible. Do not imply more location precision than
  the job source provides.
- Remote, worldwide, and unspecified locations may not produce a map marker.

### FR-08 — External job feed

- Fetch public listings from Jobicy's documented jobs API, currently capped at
  100 per fetch.
- Normalize records before displaying them; reject records without a valid
  Jobicy URL, title, or company.
- Store the feed snapshot in the database; refresh it when it is at least six
  hours stale or when the authorized scheduler forces a refresh.
- Keep external listings separate from recruiter-owned `jobs` records.
- Keep Jobicy attribution and original listing/application URLs intact. Follow
  [Jobicy's feed terms](https://jobicy.com/jobs-rss-feed), including before
  commercial use.
- If an upstream refresh fails, retain the previous snapshot and return an
  explicit feed error rather than showing a false successful refresh.

### FR-09 — Errors and operational visibility

- Show recoverable API errors in the relevant page or workflow.
- Do not silently convert missing production API configuration into a local
  API call. Production builds must set `VITE_API_URL`.
- Log upstream feed and geocoding failures on the API.
- Protect the scheduled refresh endpoint with `CRON_SECRET`.

## 4. Screens and routes

| Route | Screen | Access / purpose |
|---|---|---|
| `/` | Landing | Public; featured opportunities and product introduction |
| `/register` | Register | Public; create candidate or recruiter account |
| `/login` | Login | Public; authenticate and resume a requested destination |
| `/jobs` | Marketplace | Public listing/search/filter/map experience |
| `/jobs/:jobId` | Job details | CareerConnect job details and candidate apply action |
| `/post-job` | Post job | Recruiter-only page |
| `/applications` | Recruiter applications | Recruiter workflow; API requires recruiter authorization |
| `/my-applications` | Candidate applications | Candidate-only page |
| `/unauthorized` | Unauthorized | Access-denied destination |
| `*` | Not found | Fallback for unknown frontend routes |

Route definitions live in `frontend/frontend/src/App.jsx`. External Jobicy
listings are not represented by `/jobs/:jobId`; their call to action opens the
source listing.

## 5. API contract

The local API base URL is `http://127.0.0.1:8001`. FastAPI's interactive
documentation is available at `/docs`.

| Method and path | Access | Purpose |
|---|---|---|
| `GET /` | Public | API health/welcome response |
| `POST /auth/register` | Public | Create candidate/recruiter account |
| `POST /auth/login` | Public | Authenticate and return bearer token plus user |
| `GET /auth/me` | Bearer token | Return the current user |
| `GET /jobs` | Public | List CareerConnect jobs |
| `GET /jobs/{job_id}` | Public | Get one CareerConnect job |
| `POST /jobs` | Recruiter | Publish a CareerConnect job |
| `POST /jobs/{job_id}/apply` | Candidate | Apply to a CareerConnect job |
| `GET /jobs/{job_id}/applications` | Recruiter | List applications for a job |
| `GET /applications` | Candidate | List the candidate's applications |
| `GET /applications/mine` | Candidate | List candidate applications with job details |
| `GET /applications/recruiter` | Recruiter | List applications for the recruiter's jobs |
| `GET /external-jobs` | Public | Return cached Jobicy listings; accepts `search` and `location` |
| `GET /locations/geocode?location=...` | Public | Resolve and cache a job location |
| `GET /internal/cron/refresh-job-feed` | `Authorization: Bearer <CRON_SECRET>` | Force an external feed refresh |

Request/response schemas are in `backend/app/schemas.py`; implementation and
authorization dependencies are in `backend/app/main.py` and
`backend/app/dependencies.py`.

## 6. Data model

| Entity | Important fields and rules |
|---|---|
| `User` | Name, unique email, hashed password, role (`candidate`/`recruiter`) |
| `Job` | Title, description, company, location, optional salary, recruiter owner |
| `Application` | Job, candidate, status (default `pending`); unique job/candidate pair |
| `GeocodedPlace` | Normalized location and latitude/longitude |
| `UngeocodedPlace` | Normalized location that returned no result |
| `ExternalJobFeedCache` | Feed key, JSON job snapshot, last success, last attempt, error |

SQLAlchemy models are in `backend/app/models.py`. `Base.metadata.create_all`
creates missing tables when the API starts; it does not replace a schema
migration strategy for future production schema changes.

## 7. Quality and security requirements

- **Authentication:** Use bearer tokens for protected API actions. Use a
  cryptographically random `SECRET_KEY` of at least 32 bytes for production;
  never commit it or put it in a `VITE_*` variable.
- **Passwords:** Store password hashes only. Consider raising the current
  six-character minimum before public production use.
- **Authorization:** Enforce role and resource ownership in the API, not only
  by hiding frontend links.
- **CORS:** Set `FRONTEND_ORIGINS` to the exact deployed frontend origin(s).
- **Secrets:** Keep `.env` and Vercel secrets outside Git. The root
  `.gitignore` excludes environment files and local build/dependency folders.
- **Database:** Use persistent PostgreSQL in production; serverless filesystem
  storage is not a suitable source of durable application data.
- **External data:** Keep attribution and original apply links. Do not scrape
  sources in ways their published terms disallow.
- **Geocoding:** Supply a descriptive `NOMINATIM_USER_AGENT`, follow Nominatim
  usage policy, and retain caching/throttling behavior.
- **UX:** Make layout responsive, show loading/error/empty states, use semantic
  controls and labels, preserve keyboard-accessible actions, and respect reduced
  motion where animation is used.

## 8. Acceptance checklist

- [ ] A visitor can open the landing page, browse/search jobs, and see external
      source attribution.
- [ ] Registration rejects invalid roles and malformed account data; login
      returns a token and restores the current user after reload.
- [ ] A candidate can filter/save a listing, view a local job, apply once, and
      see the resulting application.
- [ ] A recruiter can publish a job and review applications to their own jobs.
- [ ] External listings keep their source URL and never appear as local
      recruiter-owned jobs.
- [ ] Map markers correspond to resolved job locations and have working detail
      or source links.
- [ ] Feed and geocoding failures remain visible and do not erase a valid cached
      feed.
- [ ] `npm run lint`, `npm run build`, and backend syntax/runtime checks pass.
- [ ] Production environment variables are configured securely before
      deploying either Vercel project.

## 9. Known gaps / decisions to revisit

- `/applications` is not currently wrapped in a frontend `ProtectedRoute`;
  the API is recruiter-protected, but adding a recruiter route guard would
  improve UX.
- `GET /jobs/{job_id}/applications` checks the recruiter role but should also
  verify that the requested job belongs to that recruiter before returning
  candidate data.
- Application status is displayed but there is no status-update API/UI.
- Saved jobs are browser-local, not synchronized to an account.
- There are no resume uploads, candidate profiles, email verification,
  password reset, notifications, or external-source applications recorded in
  CareerConnect.
- Vercel production deployment still needs the required project environment
  values and project setup. The `.env` file is intentionally not uploaded.
