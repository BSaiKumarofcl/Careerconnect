# CareerConnect

CareerConnect is a React job marketplace with candidate and recruiter workspaces. Candidates can search, filter, save, map, and apply to CareerConnect jobs. Recruiters can publish openings and review applications. The public marketplace also displays attributed remote listings from Jobicy.

## Run locally

```powershell
npm install
npm run dev
```

The Vite app uses `http://127.0.0.1:8001` for the API by default. Override it with `VITE_API_URL` when running against another backend.

Start the API from `../../backend`:

```powershell
.\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8001
```

## Job feed and maps

- The backend stores its Jobicy public feed in the database and refreshes it at most every six hours when requested. A Vercel scheduled request refreshes it daily; the local API also checks the six-hour cache. Jobicy listings remain labeled and link to their original listing/application page; they are not converted into recruiter-owned CareerConnect jobs.
- The public Jobicy API can delay newly published listings. Use its links and attribution when displaying those roles; review [Jobicy's API terms](https://jobicy.com/jobs-rss-feed) before commercial deployment.
- Job locations are geocoded on demand through Nominatim and cached in the backend database. Set `NOMINATIM_USER_AGENT` to an identifiable application name with contact details for deployment. The map uses OpenStreetMap tiles and includes required attribution.
- Saved roles and cached map coordinates are kept in the current browser's local storage.

## Deploy to Vercel

Deploy this repository as two Vercel projects:

1. Create the API project with its root directory set to `backend`. Add these environment variables in the Vercel project settings: `DATABASE_URL` (a persistent PostgreSQL URL), `SECRET_KEY`, `ALGORITHM`, `ACCESS_TOKEN_EXPIRE_MINUTES`, `NOMINATIM_USER_AGENT`, `FRONTEND_ORIGINS` (the deployed frontend origin), and `CRON_SECRET` (a strong random value). The feed-refresh cron runs daily to work on Vercel Hobby; requests also refresh a stale feed after six hours.
2. Create the frontend project with its root directory set to `frontend/frontend`. Set `VITE_API_URL` to the deployed API origin, then redeploy the frontend.
3. Keep production secrets in Vercel's environment settings. Never commit `backend/.env` or paste secret values into source control.

## Checks

```powershell
npm run lint
npm run build
```

For the complete product scope and Windows setup/development handbook, see
[Project Requirements](../../PROJECT_REQUIREMENTS.md) and
[Project Handbook](../../PROJECT_HANDBOOK.md).
