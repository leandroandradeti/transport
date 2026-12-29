# Development Guide

## Prerequisites

- Python 3.11 or newer. CI currently uses Python 3.11.
- Node.js 20. CI currently uses Node.js 20.
- PowerShell on Windows for the commands below.

## Local setup

From the repository root:

```powershell
py -3.11 -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r backend\requirements.txt

if (-not (Test-Path .\.env)) {
    Copy-Item .env.example .env
}
```

Edit the private `.env` file to set `ADMIN_USERNAME` and `ADMIN_PASSWORD`. Do not commit `.env`.

The seed is for a new, empty development database. It creates 541 synthetic collaborators and supporting data, refuses to overwrite an existing SQLite database, and refuses to run when `APP_ENV=production`:

```powershell
if (-not (Test-Path .\backend\transport.db)) {
    python .\backend\seed_database.py
}
```

Set `ADMIN_USERNAME` and `ADMIN_PASSWORD` in the private `.env` before seeding; the script has no built-in administrator password.

Do not run the seed against an existing application database; it intentionally stops rather than replacing it.

## Start the application

Start the backend from the repository root:

```powershell
python .\backend\run.py
```

Start the frontend in another terminal:

```powershell
Set-Location frontend
npm ci
npm run dev
```

Open `http://localhost:5173`. The API listens on port `8073` by default, and the Vite development server proxies `/api` requests to it. FastAPI's interactive API documentation is at `http://localhost:8073/docs`.

Both development entry points bind to `0.0.0.0`; this makes them reachable through network interfaces, not only loopback. Use a trusted network and do not forward these ports to the public internet.

## Configuration

`backend/app/config.py` loads `.env` from the repository root and then `backend/.env`. Existing process environment variables take precedence.

| Variable | Default / behavior | Used by |
| --- | --- | --- |
| `DATABASE_URL` | SQLite file at `backend/transport.db` | `backend/app/database.py` |
| `AUTO_CREATE_SCHEMA` | Defaults to enabled for SQLite; creates tables and runs SQLite startup migrations | `backend/app/main.py` |
| `CORS_ALLOWED_ORIGINS` | Comma-separated allowlist; a development allowlist is used when unset | `backend/app/main.py` |
| `ADMIN_USERNAME` | Used to create or synchronize the seed administrator when paired with a password | `backend/app/auth.py` |
| `ADMIN_PASSWORD` | Used to create or synchronize the administrator; never place the value in documentation | `backend/app/auth.py` |
| `AUTH_TOKEN_SECRET` | Private token-signing key, at least 32 bytes; required when `APP_ENV=production` | `backend/app/auth.py` |
| `PORT` | `8073` | `backend/run.py` |
| `VITE_API_BASE_URL` | `/api` | `frontend/src/api.js`; build-time frontend setting |

When both administrator variables are set, the API synchronizes that account during startup. Restart the API after changing them. For an existing SQLite database, startup schema migrations can alter the schema and remove duplicate itinerary rows; make a backup first. `AUTO_CREATE_SCHEMA=false` skips automatic table creation and SQLite migrations, but should only be used when the existing schema is already compatible.

The database module normalizes PostgreSQL URLs and the PostgreSQL driver is installed, but the repository does not configure or validate a hosted PostgreSQL environment.

## Repository boundaries

| Path | Responsibility |
| --- | --- |
| `frontend/src/pages/` | Indicators panel and operational screens |
| `frontend/src/components/` | Shared layout, forms, tables, and map components |
| `frontend/src/api.js` | Authenticated API client and request helpers |
| `backend/app/main.py` | FastAPI application, startup, CORS, and routers |
| `backend/app/routes.py` | Domain and reporting endpoints |
| `backend/app/auth.py` | Authentication, password hashing, and user bootstrap |
| `backend/app/data_management.py` | Spreadsheet import/export and database backup/restore |
| `backend/app/models.py` / `schemas.py` | SQLAlchemy models and Pydantic request/response schemas |
| `backend/app/database.py` | SQLAlchemy engine and session setup |
| `backend/seed_database.py` | Synthetic development database creation |

## Build and smoke checks

Run the frontend production build:

```powershell
Set-Location frontend
npm run build
```

Run the backend checks from `backend`:

```powershell
python -m compileall app
python -c "from app.main import app; print('ok')"
```

These are the same types of checks used by the repository's GitHub Actions workflow. See the [testing strategy](../testing/TESTING_STRATEGY.md).

## Troubleshooting

| Symptom | Likely cause | Resolution |
| --- | --- | --- |
| Login succeeds but later requests return `401` after an API restart | The API generated a new in-memory token-signing key | Sign in again in the browser |
| Frontend loads but API calls fail | Backend is stopped or port `8073` is unavailable | Start the API and confirm `http://localhost:8073/` responds |
| Seed exits because the database already exists | The seed protects existing SQLite files | Keep the current database; do not delete it just to rerun the seed |
| Browser cannot reach the API from another origin | CORS origin is not in the configured allowlist | Set `CORS_ALLOWED_ORIGINS` for the intended local frontend origin |
| Frontend dependencies are missing | `npm ci` has not run in `frontend` | Run `npm ci` in the frontend directory |

## Related documentation

- [System architecture](../architecture/ARCHITECTURE.md)
- [Testing strategy](../testing/TESTING_STRATEGY.md)
- [Security and privacy](../security/SECURITY.md)
- [Local runbook](../operations/RUNBOOK.md)
