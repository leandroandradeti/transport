# Project Overview

- **Project:** Gestão de Fretado
- **Owner:** TBD
- **Status:** Development / portfolio demonstration
- **Last updated:** 2026-12-26

## 1. Executive summary

Gestão de Fretado is a web application that demonstrates how employee shuttle records and operational requests can be managed through one interface. It includes an employee and itinerary registry, request workflows, dashboards, reports, spreadsheet data management, and a synthetic route-planning study.

The project is explicitly a portfolio demonstration backed by generated data. It is not documented or configured as a production service.

## 2. Objectives and success measures

| Objective | Measure | Target | Owner |
| --- | --- | --- | --- |
| Demonstrate the shuttle-operation workflows | The local UI and API expose the documented operational areas | No formal target is defined in the repository | TBD |
| Keep demo data separate from real people | Seeded records and route coordinates are generated | No real employee data is permitted in the demo | TBD |

No formal product KPIs, acceptance thresholds, or accountable owners are recorded in the repository.

## 3. Scope

### In scope

- Employee, department, cost-center, shift, line, and itinerary records.
- Address-change, shift-change, inclusion, exclusion, and shuttle-cancellation data.
- Dashboard indicators, reports, and audit history.
- CSV/XLSX import and export for the original workbook structure.
- SQLite database backup and restore.
- A route-study interface using generated coordinates and estimated routes.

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
| Administrator | Dashboard, operational pages, configuration, and user administration | TBD |
| Operations / administrative user | Operational navigation and employee/request pages in the frontend | TBD |
| Manager | Dashboard, operations hub, and reports in the frontend | TBD |
| Collaborator | User panel and personal requests in the frontend | TBD |

Backend domain and data-management routers are currently mounted with an administrator dependency. Frontend navigation for other roles should not be treated as proof that those roles can call the corresponding APIs; see the [architecture limitations](../architecture/ARCHITECTURE.md#11-risks-and-limitations).

## 5. Constraints and assumptions

- The documented local database is SQLite at `backend/transport_demo.db`.
- The seed is intended for an empty database and refuses to overwrite an existing SQLite database.
- Local services bind to all network interfaces by default; use them only on a trusted network.
- Map tiles and address-map views involve third-party providers.
- PostgreSQL URL handling and a driver exist in the codebase, but no hosted PostgreSQL environment is configured or validated.
- The repository does not define a production deployment target.

## 6. Dependencies

### Internal components

- React frontend and its API client.
- FastAPI backend and SQLAlchemy models.
- SQLite demo database and seed script.

### External services used by the browser

- OpenStreetMap tile server for the Leaflet study map.
- Google Maps links and embedded map views for selected locations.

These are browser-side map integrations, not backend geocoding or routing APIs.

## 7. Risks

| Risk | Likelihood | Impact | Mitigation | Owner |
| --- | --- | --- | --- | --- |
| Demo service is exposed beyond a trusted local network | Medium | High | Do not publish the development servers; restrict network access before any deployment | TBD |
| Real addresses are sent to a map provider when map views are opened | Medium | High | Use synthetic records only; review provider behavior before using any non-demo data | TBD |
| API restart invalidates existing bearer tokens | Certain on restart | Low | Sign in again after restarting the API | TBD |
| Startup schema migration changes existing SQLite data | Low / environment-dependent | High | Back up the database and review `AUTO_CREATE_SCHEMA` before starting against valuable data | TBD |
| Automated domain and browser-test coverage is absent | High | Medium | Add focused automated tests before relying on the application beyond the portfolio demo | TBD |

## 8. References

- [System architecture](../architecture/ARCHITECTURE.md)
- [Development guide](../development/DEVELOPMENT_GUIDE.md)
- [Testing strategy](../testing/TESTING_STRATEGY.md)
- [Security and privacy](../security/SECURITY.md)
- [Local runbook](../operations/RUNBOOK.md)
