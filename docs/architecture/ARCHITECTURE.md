# System Architecture

## 1. Purpose and scope

This document records the architecture implemented in the repository as of 2026-12-26. The system is a browser-based React application backed by one FastAPI application and a SQLAlchemy persistence layer. The default local database is SQLite.

## 2. Context

```mermaid
flowchart LR
    User[Administrator or application user] --> Browser[React SPA in browser]
    Browser -->|/api requests in development| Vite[Vite development server]
    Vite -->|HTTP proxy to port 8073| API[FastAPI application]
    API --> DB[(SQLite application database)]
    Browser -->|Map tiles| OSM[OpenStreetMap]
    Browser -->|Selected-location map embeds or links| Google[Google Maps]
```

The browser communicates with the API through `/api`. During local development, Vite proxies this path to the backend. OpenStreetMap and Google Maps are used by browser map views; they are not backend route or geocoding services.

## 3. Architecture drivers

- Support local operation with separate frontend and backend processes.
- Keep operational records and request workflows in a single relational data store.
- Reuse the original CSV/XLSX workbook structure for import and export.
- Avoid presenting estimated route coordinates as confirmed real-world routing.
- Keep the current topology simple; no container or cloud deployment configuration is present.

## 4. High-level design

| Component | Responsibility | Evidence |
| --- | --- | --- |
| React SPA | Pages, role-aware navigation, request forms, indicators panel, and API client | `frontend/src/App.jsx`, `frontend/src/components/Layout.jsx`, `frontend/src/api.js` |
| Vite | Frontend development server and `/api` proxy | `frontend/vite.config.js` |
| FastAPI application | Application startup, CORS, router registration, and OpenAPI interface | `backend/app/main.py` |
| Authentication router | Login, user identity, password hashing, and bearer-token validation | `backend/app/auth.py` |
| Domain router | Employee, itinerary, request, reporting, and catalog endpoints | `backend/app/routes.py` |
| Data-management router | Spreadsheet import/export and SQLite backup/restore endpoints | `backend/app/data_management.py` |
| SQLAlchemy models and session | Relational mapping and database sessions | `backend/app/models.py`, `backend/app/database.py` |
| Development seed | Deterministic synthetic records for an empty database | `backend/seed_database.py` |

### Request and persistence flow

```mermaid
sequenceDiagram
    actor User
    participant UI as React frontend
    participant API as FastAPI
    participant Auth as Authentication dependency
    participant ORM as SQLAlchemy
    participant DB as SQLite

    User->>UI: Sign in
    UI->>API: POST /api/auth/login
    API->>ORM: Load user and verify password hash
    ORM->>DB: Query users
    DB-->>ORM: User record
    ORM-->>API: User record
    API-->>UI: HMAC-signed bearer token
    UI->>API: Request with Authorization header
    API->>Auth: Validate token and active user
    Auth->>ORM: Load user record
    ORM->>DB: Query user by token ID
    DB-->>ORM: Active user
    ORM-->>Auth: User record
    Auth-->>API: Authorized user
    API->>ORM: Read or update domain records
    ORM->>DB: SQL query or transaction
    DB-->>ORM: Query result
    ORM-->>API: Domain data
    API-->>UI: JSON response
```

The frontend stores the token and user record in browser `localStorage`. A `401` response clears them and redirects the browser to the login route.

## 5. Technology stack

| Layer | Technology | Version / constraint | Evidence |
| --- | --- | --- | --- |
| Frontend | React, React Router, Vite, Tailwind CSS, Leaflet | React `^18.3.1`; React Router `^7.18.8`; Vite `^6.0.1` | `frontend/package.json` |
| Backend | Python, FastAPI, Uvicorn, Pydantic | Python 3.11 in CI; Python 3.11+ in project setup | `backend/requirements.txt`, `.github/workflows/ci.yml` |
| Persistence | SQLAlchemy and SQLite | SQLite is the default local engine | `backend/app/database.py` |
| Optional database driver | psycopg | Installed; PostgreSQL deployment is not configured or validated | `backend/requirements.txt`, `backend/app/database.py` |
| Spreadsheet support | openpyxl | Pinned in backend requirements | `backend/requirements.txt` |
| CI | GitHub Actions | Backend compile/import checks and frontend build | `.github/workflows/ci.yml` |

## 6. Data and integrations

### Data ownership

The API owns application data. The principal records are:

- Users and application roles.
- Collaborators, departments, cost centers, shifts, lines, and itineraries.
- Address-change and shift-change requests.
- Inclusion, exclusion, termination, and shuttle-cancellation records.
- Audit-log entries.

Requests use `pendente`, `processado`, or `cancelado` statuses. Processing address and shift requests may update the associated collaborator or itinerary. Processing an inclusion or exclusion may change whether the associated collaborator uses the shuttle.

The default SQLite file is `backend/transport.db`. The database module also normalizes PostgreSQL connection URLs, but the repository has no active hosted database configuration.

### API surface

The API is mounted under `/api`. Key endpoint groups include:

| Area | Representative endpoints |
| --- | --- |
| Authentication | `POST /api/auth/login`, `GET /api/auth/me` |
| Indicators | `GET /api/dashboard/stats`, `GET /api/dashboard/pendencias` |
| Collaborators | `/api/colaboradores` |
| Address and shift requests | `/api/trocas-endereco`, `/api/trocas-turno` |
| Inclusion and exclusion requests | `/api/inclusoes`, `/api/exclusoes` |
| Data management | `/api/data/import/*`, `/api/data/export/*`, `/api/data/database/*` |

The generated OpenAPI UI is available at `/docs` when the API is running.

### External integrations

- Leaflet requests map tiles from OpenStreetMap.
- Collaborator and planning views can open or embed Google Maps using a selected address or coordinate.
- The route-planning calculation uses reference points locally; it does not call a road-routing or traffic service.
- No backend HR, payroll, or geocoding integration is configured.

## 7. Security architecture

- Passwords are stored as salted PBKDF2-HMAC-SHA256 hashes.
- Login returns a custom HMAC-SHA256-signed bearer token; the signing key is randomly generated in process memory.
- Tokens have a fixed 12-hour lifetime. Restarting the API generates a new key and invalidates previously issued tokens.
- The authentication router is mounted separately. Operational routes enforce operations roles; indicators/reporting routes also allow managers. Audit, data-management, and user-administration routes remain administrator-only. Frontend navigation does not replace API authorization.
- `.env` is loaded from the repository root and then `backend/.env`, without overriding variables already present in the process environment.
- The frontend and API development entry points bind to `0.0.0.0`. They are not configured as public production services.
- Map providers receive browser requests. Opening address-based map views can send a location query to Google Maps.

See [Security and privacy](../security/SECURITY.md) for the operational implications.

## 8. Deployment view

The configured topology is local development:

| Process | Bind / port | Notes |
| --- | --- | --- |
| Vite frontend | `0.0.0.0:5173` | Proxies `/api` to `http://127.0.0.1:8073` |
| FastAPI backend | `0.0.0.0:8073` by default | `PORT` can override the port |
| Database | SQLite file | Default path is `backend/transport.db` |

No production deployment target, container configuration, or deployment workflow is present in the current repository. The CI workflow is not a deployment pipeline.

## 9. Quality attributes and constraints

- **Simplicity:** one API process and one default SQLite file support local operation.
- **Maintainability:** frontend pages and backend routers are separated by area, but there is no formal package-level architecture enforcement.
- **Availability and scalability:** no high-availability topology, horizontal scaling, or production capacity target is configured.
- **Observability:** HTTP request metadata and lifecycle events are written to a rotating JSONL file under `logs/`; Uvicorn logs remain in process output. No metrics, tracing, or centralized logging configuration is present.
- **Data safety:** SQLite schema creation and migration are enabled by default for SQLite. Startup migration code also removes duplicate itinerary rows before adding a uniqueness constraint.

## 10. Decisions and trade-offs

No ADRs are recorded. SQLite, local Vite proxying, process-memory token signing, and the reference-based route planning are observed implementation details, not separately documented or approved architecture decisions.

## 11. Risks and limitations

- The collaborator request API is currently disabled and returns `403`; the collaborator request screen must not be used until its identity-to-employee mapping and authorization are implemented.
- The process-memory token key causes all sessions to expire after an API restart and is unsuitable for a multi-worker or persistent-session deployment.
- Development servers listen on all interfaces; network access must be restricted.
- Map views can disclose selected locations to third-party providers.
- SQLite backup/restore is file-based and only enabled for SQLite.
- Automated unit, integration, and browser tests are not configured.
- Inclusion and exclusion frontend routes redirect to other pages; there is no dedicated inclusion page, and exclusions are shown in the combined cancellation page.

## 12. References

- [Project overview](../project/PROJECT_OVERVIEW.md)
- [API reference](../api/API_REFERENCE.md)
- [Database schema](../database/DATABASE_SCHEMA.md)
- [Development guide](../development/DEVELOPMENT_GUIDE.md)
- [Testing strategy](../testing/TESTING_STRATEGY.md)
- [Security and privacy](../security/SECURITY.md)
- [Local runbook](../operations/RUNBOOK.md)
- Source evidence: `backend/app/main.py`, `backend/app/auth.py`, `backend/app/database.py`, `backend/app/models.py`, `backend/app/routes.py`, `backend/app/data_management.py`, `frontend/src/App.jsx`, `frontend/src/api.js`, `frontend/vite.config.js`
