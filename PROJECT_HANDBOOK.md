# CareerConnect — Project Handbook

This is the practical, Windows/PowerShell guide for setting up, running,
understanding, and extending CareerConnect. Start with
[Project Requirements](./PROJECT_REQUIREMENTS.md) for product scope and
acceptance criteria.

## 1. Repository layout

```text
D:\CAREERCONNECT\
|-- .gitignore
|-- PROJECT_REQUIREMENTS.md
|-- PROJECT_HANDBOOK.md
|-- backend\
|   |-- .env                 # Local secrets; ignored by Git
|   |-- requirements.txt
|   |-- vercel.json
|   `-- app\
|       |-- main.py          # FastAPI routes, CORS, lifespan
|       |-- database.py      # SQLAlchemy engine and sessions
|       |-- models.py        # Database tables
|       |-- schemas.py       # Pydantic request/response validation
|       |-- auth.py          # Password hashing and token creation
|       |-- dependencies.py  # Current-user and role dependencies
|       `-- job_feed.py      # Jobicy fetch, normalization and cache
`-- frontend\
    |-- package.json         # Small outer wrapper; not the Vite app
    `-- frontend\            # Actual Vite/React application
        |-- package.json
        |-- vercel.json
        `-- src\
            |-- App.jsx
            |-- App.css
            |-- index.css
            |-- pages\
            |-- components\
            |-- context\
            `-- services\
```

**Important:** Run npm commands from `D:\CAREERCONNECT\frontend\frontend`.
That nested directory contains the actual React application, scripts, lockfile,
and Vite configuration. Run Python commands from `D:\CAREERCONNECT\backend`.

## 2. Prerequisites

- Windows PowerShell.
- Node.js and npm compatible with the installed Vite 8 toolchain.
- Python 3.12 or newer is a good starting point; the local workspace has also
  been run with Python 3.13.
- A PostgreSQL database and a private connection URL.
- Git for source control.

Check installed tools:

```powershell
node --version
npm --version
python --version
git --version
```

## 3. Configure and run the backend

Open a PowerShell terminal:

```powershell
Set-Location D:\CAREERCONNECT\backend
```

Create and activate a virtual environment once:

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
python -m pip install -r requirements.txt
```

If PowerShell blocks activation, use this only for the current terminal and
then activate again:

```powershell
Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass
.\.venv\Scripts\Activate.ps1
```

The repository does not include an `.env.example` because environment files
contain configuration and may contain secrets. If `backend\.env` does not
exist, create it locally:

```powershell
if (-not (Test-Path .env)) { New-Item .env -ItemType File }
notepad .env
```

Add the variable names below and supply private values in Notepad:

```dotenv
DATABASE_URL=postgresql+psycopg://USER:PASSWORD@HOST:5432/DATABASE
SECRET_KEY=PASTE_A_PRIVATE_RANDOM_KEY_HERE
ALGORITHM=HS256
ACCESS_TOKEN_EXPIRE_MINUTES=60
NOMINATIM_USER_AGENT="CareerConnect/1.0 (contact: you@example.com)"
FRONTEND_ORIGINS=http://localhost:5173,http://127.0.0.1:5173
CRON_SECRET=PASTE_A_DIFFERENT_PRIVATE_RANDOM_VALUE_HERE
```

- `DATABASE_URL` must point to a persistent PostgreSQL database. URL-encode
  reserved characters in the database username/password when required by the
  provider.
- Generate a JWT key privately; do not put its output in this handbook, Git, or
  a chat:

  ```powershell
  python -c "import secrets; print(secrets.token_urlsafe(48))"
  ```

- Run the command a second time for a different `CRON_SECRET`. Keep both
  values private. A production signing key should be at least 32 bytes.
- Give `NOMINATIM_USER_AGENT` an application name and a real contact address.
- Keep local frontend origins in `FRONTEND_ORIGINS`; add the deployed frontend
  origin when configuring production.

Start the API in the same backend terminal:

```powershell
python -m uvicorn app.main:app --host 127.0.0.1 --port 8001 --reload
```

Expected local URLs:

- API root: <http://127.0.0.1:8001/>
- Interactive OpenAPI docs: <http://127.0.0.1:8001/docs>
- OpenAPI JSON: <http://127.0.0.1:8001/openapi.json>

The API creates missing SQLAlchemy tables at startup. It does not create a
PostgreSQL server or database for you; create those with your database provider
first.

## 4. Configure and run the frontend

Open a **second** PowerShell terminal so the API can keep running:

```powershell
Set-Location D:\CAREERCONNECT\frontend\frontend
npm install
npm run dev -- --host 127.0.0.1
```

Open <http://127.0.0.1:5173/>. In development, the API helper defaults to
`http://127.0.0.1:8001`; no frontend `.env` file is required for the default
local setup. To use a different backend, create `frontend\frontend\.env.local`
with:

```dotenv
VITE_API_URL=http://127.0.0.1:8001
```

Vite reads `VITE_*` values at build time. They are public browser configuration:
**never put database passwords, JWT secrets, cron secrets, or other credentials
in a `VITE_*` variable.**

Useful frontend commands (run from `frontend\frontend`):

```powershell
npm run dev       # Local development server
npm run lint      # ESLint
npm run build     # Production bundle in dist\
npm run preview   # Serve the production bundle locally
```

## 5. App pages, components, and shared code

### Existing page routes

Routes are declared in `src\App.jsx`:

| Page component | URL | Responsibility |
|---|---|---|
| `Landing.jsx` | `/` | Product introduction and featured fresh listings |
| `Register.jsx` | `/register` | Create candidate/recruiter account |
| `Login.jsx` | `/login` | Sign in and return to the requested page |
| `Jobs.jsx` | `/jobs` | Search, filters, saved jobs, list/map views |
| `JobDetails.jsx` | `/jobs/:jobId` | CareerConnect job details and apply action |
| `PostJob.jsx` | `/post-job` | Recruiter job creation form |
| `Applications.jsx` | `/applications` | Recruiter applicant review |
| `MyApplications.jsx` | `/my-applications` | Candidate application history |

`/unauthorized` and the `*` catch-all are inline route elements in `App.jsx`.
`ProtectedRoute.jsx` checks sign-in and allowed roles. Keep API authorization
in place even when a route is protected in React.

### What belongs where?

- **Page (`src/pages/`)** — a route-level screen. It coordinates the page's
  data loading, form submission, page state, and composition of shared
  components.
- **Reusable component (`src/components/`)** — a focused interface element or
  interaction used by multiple pages or sufficiently complex to maintain
  separately. `Navbar`, `ProtectedRoute`, and `JobMap` are examples.
- **Service (`src/services/`)** — network calls or integrations, not visual
  layout. `api.js` is the shared HTTP helper; it adds JSON headers and the
  bearer token and reports non-success responses.
- **Context (`src/context/`)** — app-wide state shared by multiple routes.
  `AuthContext.js` defines the context; `AuthContexxt.jsx` provides the
  provider. The provider filename has three consecutive `x` characters in
  `Contexxt`; imports currently use that exact name.
- **Styles (`src/App.css`, `src/index.css`)** — shared layout, responsive
  behavior, component classes, and base styles. Use the existing class naming
  and design tokens/patterns before introducing another styling system.
- **Backend model (`backend/app/models.py`)** — persisted database shape.
- **Backend schema (`backend/app/schemas.py`)** — validated API input/output.
- **Backend route (`backend/app/main.py`)** — API endpoint orchestration.
- **Backend dependency (`backend/app/dependencies.py`)** — database,
  authentication, and role-based request dependencies.

### How to decide whether something should be a component

Create a separate component when at least one of these is true:

1. The same UI/behavior is used in more than one place.
2. The section has a clear name and responsibility (for example a map, job
   card, filter panel, or status badge).
3. The parent page becomes difficult to scan because a section has its own
   state, events, or markup.
4. The section needs isolated accessibility behavior or focused testing.

Keep a small one-off label or a few lines of page markup in the page. Avoid
creating one-file wrappers that add no behavior, reuse, or clarity. Pass values
and callbacks through props; keep authentication in context and HTTP behavior
in services.

## 6. Step-by-step: add a frontend page

Example: adding a candidate profile route.

1. **Define the user flow and data first.** Decide whether the visitor must be
   signed in, which role is allowed, what API endpoint serves the page, and what
   loading/error/empty states it needs.
2. **Add the page file** at `src/pages/CandidateProfile.jsx`. Use a clear,
   PascalCase React component and a default export:

   ```jsx
   import { useEffect, useState } from "react";
   import { apiRequest } from "../services/api";

   function CandidateProfile() {
       const [profile, setProfile] = useState(null);
       const [error, setError] = useState("");

       useEffect(() => {
           let cancelled = false;
           apiRequest("/candidate/profile")
               .then((data) => { if (!cancelled) setProfile(data); })
               .catch((err) => { if (!cancelled) setError(err.message); });
           return () => { cancelled = true; };
       }, []);

       if (error) return <p className="error">{error}</p>;
       if (!profile) return <p>Loading profile...</p>;
       return <main className="candidate-profile"><h1>{profile.name}</h1></main>;
   }

   export default CandidateProfile;
   ```

   The endpoint in this example is illustrative; create the matching backend
   endpoint/schema before relying on it.
3. **Register the route** in `src/App.jsx`:

   ```jsx
   import CandidateProfile from "./pages/CandidateProfile";

   <Route element={<ProtectedRoute allowRoles={["candidate"]} />}>
       <Route path="/profile" element={<CandidateProfile />} />
   </Route>
   ```

4. **Add navigation** in `Navbar.jsx` or the appropriate dashboard, respecting
   the signed-in user's role.
5. **Add styles** to `App.css`, including a narrow/mobile layout and visible
   focus states. Use semantic headings, labels, buttons, and links.
6. **Implement and authorize the API** before exposing private data. Add
   request/response schemas and test invalid roles/ownership on the backend.
7. **Verify** with `npm run lint`, `npm run build`, then exercise the route
   while signed out, signed in as the allowed role, and signed in as the other
   role.

For data fetched in a `useEffect`, clean up asynchronous updates when the page
unmounts. For forms, keep field values in controlled state, disable or label
submission while saving, prevent duplicate submissions, and display API
validation errors rather than silently swallowing them.

## 7. Step-by-step: add a reusable component or service

### Reusable visual component

1. Create a file such as `src/components/JobStatusBadge.jsx`.
2. Define a small prop contract (for example `status`).
3. Keep it focused on rendering and interaction; avoid duplicating page-level
   API calls.
4. Add its class to `App.css`, including pending/error/long-text states if
   applicable.
5. Import it from each page that needs the same behavior.

### API service

Use the existing `apiRequest` helper for ordinary JSON requests so authentication
and error handling stay consistent:

```js
import { apiRequest } from "./api";

export const jobsService = {
    list: () => apiRequest("/jobs"),
    get: (jobId) => apiRequest(`/jobs/${jobId}`),
    create: (job) => apiRequest("/jobs", {
        method: "POST",
        body: JSON.stringify(job),
    }),
};
```

Place a reusable service in `src/services/` only when it represents a coherent
API/domain boundary or avoids meaningful duplication. Keep URLs and payload
shapes aligned with FastAPI schemas; do not bypass the auth header accidentally.

## 8. Step-by-step: add a backend endpoint

1. Define or update the Pydantic input/output schemas in `schemas.py`.
2. Define/update SQLAlchemy tables in `models.py` only if data must persist.
3. Add a route in `main.py` with the correct HTTP method and status code.
4. Inject a database session with `Depends(get_db)` when the route needs data.
5. Inject `get_current_user`, `candidates_only`, or `recruiters_only` as
   appropriate. Add resource ownership checks; role alone does not establish
   ownership.
6. Keep database work separate from external listings: Jobicy feed records are
   cache data, not recruiter-owned `Job` rows.
7. Return explicit `HTTPException` responses for expected failures and let
   unexpected database/configuration failures remain visible in logs.
8. Verify the API in `http://127.0.0.1:8001/docs` and exercise success,
   unauthenticated, wrong-role, missing-resource, and duplicate cases.

## 9. Current data and authentication flow

### Sign-in

1. Login/register page calls `AuthProvider` methods.
2. `apiRequest` sends JSON to FastAPI and attaches the browser's bearer token
   when one exists.
3. `/auth/login` verifies the password hash and returns a JWT plus user.
4. The provider stores the token in `localStorage`; on reload it calls
   `/auth/me`.
5. `get_current_user` decodes the token and fetches the user. Role dependencies
   reject the wrong role.

### Local and Jobicy listings

1. `GET /jobs` reads locally published jobs.
2. `GET /external-jobs` reads the cached Jobicy snapshot, refreshing it when
   stale.
3. `Jobs.jsx` combines the two sources for display but keeps an `external`
   marker and source metadata on each item.
4. Local jobs link to CareerConnect details/apply flows. External jobs link to
   Jobicy; they are not inserted into the local jobs table.

### Location map

1. `JobMap.jsx` groups displayed jobs by location and skips remote/worldwide
   entries.
2. It calls `/locations/geocode` for unresolved places.
3. The API checks positive and negative database caches before calling
   Nominatim and spaces uncached requests by about one second per process.
4. Coordinates are kept in browser local storage and used for Leaflet markers.
   OpenStreetMap attribution remains visible.

## 10. Verification and smoke checks

From the Vite application directory:

```powershell
Set-Location D:\CAREERCONNECT\frontend\frontend
npm run lint
npm run build
```

From the backend directory:

```powershell
Set-Location D:\CAREERCONNECT\backend
.\.venv\Scripts\python.exe -m compileall -q app
```

With both servers running:

```powershell
Invoke-RestMethod http://127.0.0.1:8001/
Invoke-RestMethod http://127.0.0.1:8001/external-jobs
Invoke-WebRequest http://127.0.0.1:5173/jobs -UseBasicParsing
```

The frontend response should be HTTP 200; `/external-jobs` should return a JSON
object with `jobs`, `updated_at`, `error`, `source`, and `source_url`. A location
check can be made with:

```powershell
Invoke-RestMethod 'http://127.0.0.1:8001/locations/geocode?location=Berlin%2C%20Germany'
```

Do not use production candidate/recruiter accounts or create test postings in
the live database. For manual end-to-end testing, use a development database
and clearly labeled throwaway accounts/jobs.

## 11. Vercel deployment handbook

The repository has two Vercel configurations because the frontend and API have
different runtimes and root directories:

### API project

1. Import the GitHub repository as a Vercel project and set **Root Directory**
   to `backend`.
2. Add these environment variables to the API project's Vercel settings:
   `DATABASE_URL`, `SECRET_KEY`, `ALGORITHM`,
   `ACCESS_TOKEN_EXPIRE_MINUTES`, `NOMINATIM_USER_AGENT`,
   `FRONTEND_ORIGINS`, and `CRON_SECRET`.
3. Use a persistent PostgreSQL service reachable from Vercel. Generate
   production-only secrets directly in a trusted terminal/password manager and
   enter them in Vercel's environment settings. Do not commit or send them in
   chat.
4. Confirm the API root and `/docs` work after deployment. Vercel Cron calls
   `/internal/cron/refresh-job-feed`; the endpoint validates the
   `Authorization: Bearer ...` header against `CRON_SECRET`.

`backend\vercel.json` schedules the cron daily, compatible with Vercel Hobby.
The API also refreshes on a request once its persistent feed snapshot is six
hours stale. A more frequent cron requires a Vercel plan that permits that
schedule and a corresponding change to the cron expression.

### Frontend project

1. Import the same repository as a second Vercel project.
2. Set **Root Directory** to `frontend/frontend`.
3. Set `VITE_API_URL` to the deployed API origin (scheme and hostname, no
   endpoint path); set it before building/redeploying the frontend.
4. Add the exact frontend deployment origin to the API project's
   `FRONTEND_ORIGINS`, then redeploy the API if needed.
5. Confirm the home page and deep links such as `/jobs` load; the frontend
   `vercel.json` rewrites SPA paths to `index.html`.

Vercel does not have a CareerConnect project configured yet. Deployment remains
pending the environment values above; the local `backend\.env` is intentionally
not part of Git.

## 12. Git workflow and safe changes

From `D:\CAREERCONNECT`:

```powershell
git status --short --branch
git add PROJECT_REQUIREMENTS.md PROJECT_HANDBOOK.md
git diff --cached --stat
git commit -m "Add CareerConnect project documentation"
git push
```

Before staging broadly, verify that `.env`, `.venv`, `node_modules`, and `dist`
remain ignored:

```powershell
git check-ignore -v backend\.env backend\.venv frontend\frontend\node_modules frontend\frontend\dist
```

Do not stage `.env` files, database dumps, access tokens, or generated virtual
environments. Keep changes scoped, preserve existing UX, run the relevant
checks, and update this handbook when commands, routes, environment variables,
or deployment steps change.
