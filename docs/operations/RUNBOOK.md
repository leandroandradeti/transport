# Local Operations Runbook

## Service

- **Owner:** Not assigned in this repository
- **Criticality:** Local operational application
- **Environment:** Local development only
- **Deployment target:** Not configured

## Health checks

| Check | Expected result | Limitation |
| --- | --- | --- |
| `http://localhost:5173` | React application loads | Requires the Vite process |
| `http://localhost:8073/` | JSON message from FastAPI | Confirms the API process responds; it does not verify database readiness |
| `http://localhost:8073/docs` | FastAPI OpenAPI interface | Requires the API process |

Backend HTTP request metadata is written as JSON Lines to `logs/application.jsonl`. Each request event includes a generated request ID, method, matched route pattern, status, and duration; the response returns the ID in `X-Request-ID`. Startup and shutdown are also recorded. Request bodies, query strings, headers, IP addresses, and route parameter values are intentionally excluded. Logs rotate at 10 MiB with nine backups (10 files total). The directory is ignored by Git. Uvicorn and frontend logs remain in their terminal sessions; no centralized monitoring is configured.

When investigating an API failure, use the `X-Request-ID` from the response to find its event. If no response was produced, search the latest entries by route and time. Do not add request payloads or credentials to the log.

## Common procedures

### Start and stop local services

1. Activate the Python virtual environment and start the API from the repository root with `python .\backend\run.py`.
2. In a second terminal, run `npm ci` once when dependencies are missing, then `npm run dev` from `frontend`.
3. Stop each development server with `Ctrl+C` in its own terminal.
4. Both servers bind to all network interfaces by default; use only on a trusted network.

See the [development guide](../development/DEVELOPMENT_GUIDE.md) for setup details.

### Create a SQLite backup

1. Sign in as an administrator and open **Configurações**.
2. Use **Criar backup .db**.
3. Confirm the backup appears in the available-backups list. The API stores files under the repository's `backups/` directory.

File backup and restore are available only when SQLite is active. No automatic retention or off-site backup policy is configured.

### Restore a SQLite backup

1. Stop changes to the application data and select a trusted `.db` backup.
2. Use the restore control in **Configurações**.
3. The restore flow creates a pre-restore copy before replacing the active database file.
4. Sign in again if the API has restarted, then verify the expected records in the UI.

Do not restore an untrusted database file. For a non-SQLite database, use the database provider's backup and restore procedures; none are configured in this repository.

### Seed a new development database

Run `python .\backend\seed_database.py` only when creating a new, empty development database. The script refuses to run with `APP_ENV=production`, refuses to overwrite an existing SQLite file, and refuses to seed tables that already contain application data. Do not delete the current database to rerun the seed.

### Import a spreadsheet

Spreadsheet import can replace existing application data when the clear-before-import option is selected. Create and verify a database backup before importing. Use only a compatible synthetic workbook.

## Common incidents

| Symptom | Diagnostics | Safe action |
| --- | --- | --- |
| Browser receives `401` after API restart | Tokens are signed with a process-memory key | Sign in again |
| Frontend cannot call the API | Check the backend terminal and port `8073` | Start the backend; review CORS configuration if using a different frontend origin |
| Indicators show zero requests | Check the active `DATABASE_URL` and request tables | Confirm the intended database is configured; do not reseed an existing database |
| Seed refuses to run | The configured SQLite file or application tables already exist | Keep the existing database; use a separate disposable database for a fresh seed |
| Schema or itinerary data changes at startup | `AUTO_CREATE_SCHEMA` is enabled for SQLite | Stop further changes, restore a verified backup if needed, and review startup migration behavior before restarting |
| Backup controls are unavailable | The active engine is not SQLite | Use the database provider's backup mechanism |

## Safety and recovery

- Back up the active database before imports, restores, or startup migrations against valuable data.
- SQLite startup migrations are enabled by default and include duplicate-itinerary cleanup before adding a unique index.
- Set `AUTO_CREATE_SCHEMA=false` only when intentionally skipping schema creation and migrations for a compatible existing database.
- Never place real employee data in a development database or expose the development servers publicly.
- No production failover, rollback, or deployment recovery procedure is defined.

## Related documentation

- [Development guide](../development/DEVELOPMENT_GUIDE.md)
- [Testing strategy](../testing/TESTING_STRATEGY.md)
- [Security and privacy](../security/SECURITY.md)
