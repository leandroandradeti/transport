# Project Overview

- **Project:** Gestão de Fretado
- **Owner:** Not assigned in this repository
- **Status:** Development / local operation
- **Last updated:** 2026-12-26

## 1. Executive summary

Gestão de Fretado is a web application for managing employee shuttle records and operational requests through one interface. It includes an employee and itinerary registry, request workflows, an indicators panel, reports, spreadsheet data management, and route-planning estimates.

The repository provides a local operational application. A public production deployment is not configured.

## 2. Objectives and success measures

| Objective | Measure | Target | Owner |
| --- | --- | --- | --- |
| Operate the shuttle-management workflows | The local UI and API expose the documented operational areas | No formal target is defined in the repository | Not assigned |
| Keep development records separate from real people | Seeded records and route coordinates are generated | No real employee data is permitted in the development database | Not assigned |

No formal product KPIs, acceptance thresholds, or accountable owners are recorded in the repository.

## 3. Scope

### In scope

- Employee, department, cost-center, shift, line, and itinerary records.
- Address-change, shift-change, inclusion, exclusion, and shuttle-cancellation data.
- Indicators panel, reports, and audit history.
- CSV/XLSX import and export for the original workbook structure.
- SQLite database backup and restore.
- A route-planning interface using reference coordinates and estimated routes.

### Out of scope

- Real employee personal data or production workforce operations.
- Real-world routing, traffic, or address geocoding.
- HR/payroll integrations or other backend integrations with external business systems.
- A configured public or cloud deployment.
- Production-grade identity management, session persistence, or security assurance.

## 4. Stakeholders and application roles

The following roles are defined in the application. Their business ownership is not documented.

| Application role | Implemented access surface | Ownership |
| --- | --- | --- |
| Administrator | Indicators panel, operational pages, configuration, and user administration | Not assigned |
| Operations / administrative user | Operational navigation and employee/request pages in the frontend | Not assigned |
| Manager | Indicators panel, operations hub, and reports in the frontend | Not assigned |
| Collaborator | User panel; request submission is not enabled | Not assigned |

Operations users can use the operational APIs; managers can access the indicators panel and reports; user management and data management remain administrator-only. Collaborator request endpoints are disabled pending a secure account-to-employee association; see the [architecture limitations](../architecture/ARCHITECTURE.md#11-risks-and-limitations).

## 5. Constraints and assumptions

- The documented local database is SQLite at `backend/transport.db`.
- The seed is intended for an empty database and refuses to overwrite an existing SQLite database.
- Local services bind to all network interfaces by default; use them only on a trusted network.
- Map tiles and address-map views involve third-party providers.
- PostgreSQL URL handling and a driver exist in the codebase, but no hosted PostgreSQL environment is configured or validated.
- The repository does not define a production deployment target.

## 6. Dependencies

### Internal components

- React frontend and its API client.
- FastAPI backend and SQLAlchemy models.
- SQLite application database and seed script.

### External services used by the browser

- OpenStreetMap tile server for the Leaflet route-planning map.
- Google Maps links and embedded map views for selected locations.

These are browser-side map integrations, not backend geocoding or routing APIs.

## 7. Risks

| Risk | Likelihood | Impact | Mitigation | Owner |
| --- | --- | --- | --- | --- |
| Development service is exposed beyond a trusted local network | Medium | High | Do not publish the development servers; restrict network access before any deployment | Not assigned |
| Real addresses are sent to a map provider when map views are opened | Medium | High | Use synthetic records only; review provider behavior before using real employee data | Not assigned |
| API restart invalidates bearer tokens when using an ephemeral local key | Certain on restart | Low | Configure `AUTH_TOKEN_SECRET` for stable sessions | Not assigned |
| Startup schema migration changes existing SQLite data | Low / environment-dependent | High | Back up the database and review `AUTO_CREATE_SCHEMA` before starting against valuable data | Not assigned |
| Automated domain and browser-test coverage is absent | High | Medium | Add focused automated tests before relying on the application outside local development | Not assigned |

## 8. References

- [System architecture](../architecture/ARCHITECTURE.md)
- [Development guide](../development/DEVELOPMENT_GUIDE.md)
- [Testing strategy](../testing/TESTING_STRATEGY.md)
- [Security and privacy](../security/SECURITY.md)
- [Local runbook](../operations/RUNBOOK.md)
