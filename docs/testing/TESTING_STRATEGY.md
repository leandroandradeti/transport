# Testing Strategy

## Quality objectives

Testing should verify that the documented local workflows load, API access is protected, request records appear in the correct views, and changes do not break the frontend build or backend imports.

## Test levels

| Level | Current implementation | Tool / command | Trigger |
| --- | --- | --- | --- |
| Unit | Request logging metadata, status classification, omission of sensitive request data, and JSONL output | Python `unittest`; `python -m unittest discover -s tests` from `backend/` | CI push and pull request to `main` |
| Static/import smoke | Backend syntax and application-import checks | `python -m compileall app`; `python -c "from app.main import app; print('ok')"` | CI push and pull request to `main` |
| Frontend build | Production bundle compilation | `npm ci`; `npm run build` | CI push and pull request to `main` |
| Browser end-to-end | No automated browser suite is configured | Manual local smoke checks only | Before demo changes are presented |

The workflow is [`.github/workflows/ci.yml`](../../.github/workflows/ci.yml). The three unit tests cover only request logging; there is no domain/business-rule suite, configured lint, coverage, or browser-test gate. The repository's standalone diagnostic scripts are not part of CI and should not be treated as an automated test suite.

## Manual smoke checklist

Use the local demo database and an administrator account configured in `.env`.

1. Sign in and confirm the dashboard loads its collaborator and request metrics.
2. Open the address-change and shift-change screens. Verify pending and cancelled filters return the matching synthetic records.
3. Open `/exclusoes` and confirm it redirects to the combined `/cancelamentos` screen.
4. Open `/inclusoes` and confirm it redirects to `/colaboradores`; inclusion totals are shown on the dashboard, but no dedicated inclusion page exists.
5. Create a test request with a synthetic identifier, then verify its status and dashboard count.
6. Do not process a request linked to a collaborator when only checking display behavior; processing may update collaborator or itinerary data.
7. Confirm a `401` response returns the browser to the login route and does not leave stale authenticated state.

## Test data

- The seed creates deterministic synthetic demo records and refuses to overwrite an existing SQLite database.
- Use synthetic names and identifiers such as `TEST-...`; do not copy real employee records into tests.
- For tests involving schema creation, import replacement, or restore, use a disposable database copy and create a backup first.
- Remove temporary requests through the corresponding UI or API when they are no longer needed.

## Environments and quality gates

- **Local:** SQLite demo database, Vite frontend, FastAPI backend.
- **CI:** GitHub-hosted Ubuntu runner, Python 3.11, and Node.js 20. CI does not connect to the local demo database.
- **Production/staging:** Not configured.

The current quality gate is limited to backend compile/import checks and the frontend build. Coverage thresholds, test ownership, flaky-test handling, and automated browser reporting are not defined.

## References

- [Development guide](../development/DEVELOPMENT_GUIDE.md)
- [Local runbook](../operations/RUNBOOK.md)
- [CI workflow](../../.github/workflows/ci.yml)
