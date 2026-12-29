# Database Schema

## Scope and engine

The application uses SQLAlchemy models in `backend/app/models.py`. The default database is the SQLite file `backend/transport.db`. Connection URL normalization and a `psycopg` driver are present for PostgreSQL, but no PostgreSQL environment is configured or validated in this repository.

This document describes the model relationships and constraints visible in the code. It is not a generated schema dump and does not define a production data-retention policy.

## Entity relationships

```mermaid
erDiagram
    CENTROS_CUSTO ||--o{ COLABORADORES : categorizes
    DEPARTAMENTOS ||--o{ COLABORADORES : organizes
    TURNOS ||--o{ COLABORADORES : assigns
    COLABORADORES ||--o| ITINERARIOS : has
    LINHAS ||--o{ ITINERARIOS : serves
    COLABORADORES ||--o{ TROCAS_ENDERECO : requests
    COLABORADORES ||--o{ TROCAS_TURNO : requests
    COLABORADORES ||--o{ INCLUSOES : requests
    COLABORADORES ||--o{ EXCLUSOES : requests
    COLABORADORES ||--o| DESLIGADOS : records
    COLABORADORES ||--o| CANCELAMENTOS_FRETADO : records
    USERS
    AUDIT_LOG
```

`USERS` and `AUDIT_LOG` do not have a declared foreign-key relationship to a collaborator record. Some request records may be created without a linked `colaborador_id`; raw matrícula/name fields are also stored.

The one-to-one relationships for `DESLIGADOS` and `CANCELAMENTOS_FRETADO` are ORM relationship settings. Their `colaborador_id` columns do not declare a database uniqueness constraint. `ITINERARIOS.colaborador_id`, by contrast, has an explicit unique constraint.

## Tables and purpose

| Table | Purpose |
| --- | --- |
| `users` | Login name, password hash, role, active state, and timestamps |
| `centros_custo` | Cost-center codes |
| `departamentos` | Department names |
| `turnos` | Shift codes and descriptions |
| `linhas` | Shuttle line number, description, type, and capacity |
| `colaboradores` | Collaborator registry, employment status, shuttle participation, contact and address fields |
| `itinerarios` | Embarkation location, line, time, references, coordinates, and change annotations |
| `trocas_endereco` | Address and embarkation change requests |
| `trocas_turno` | Shift change requests |
| `inclusoes` | Requests to include a collaborator in the shuttle service |
| `exclusoes` | Requests to remove a collaborator from the shuttle service |
| `desligados` | Termination records |
| `cancelamentos_fretado` | Shuttle-cancellation records |
| `audit_log` | Operation, actor name, affected record, and serialized before/after values; snapshots may contain personal data |

## Relationships and constraints

- `colaboradores` references `centros_custo`, `departamentos`, and `turnos`.
- `itinerarios` references `colaboradores` and optionally `linhas`.
- Request records can reference a collaborator; some also retain raw matrícula/name values.
- Cost-center code, department name, shift code, line number, username, collaborator matrícula (nullable), and collaborator CPF are declared unique in the SQLAlchemy models.
- Event statuses are `pendente`, `processado`, and `cancelado`.
- Request priorities are `baixa`, `media`, `alta`, and `critica`.
- `audit_log` stores before/after snapshots as serialized JSON strings.

## Personal data and development records

The schema includes names, CPF, date of birth, phone number, home address, embarkation address, and coordinates. The repository does not define a formal classification, retention schedule, or legal basis for processing. Use only synthetic records for development; do not present them as real employee records.

The seed script creates synthetic collaborators, lines, and supporting records, and protects existing SQLite database files from overwrite.

## Startup schema changes

When `AUTO_CREATE_SCHEMA` is enabled for SQLite, application startup creates missing tables and runs `run_startup_migrations()` in `backend/app/main.py`. The migration helper adds columns using SQLite `PRAGMA`/`ALTER TABLE`, fills some missing statuses, removes duplicate itinerary rows, and creates a unique index for one itinerary per collaborator.

There is no versioned migration framework or documented rollback mechanism. Back up the database before startup against data that must be preserved. Setting `AUTO_CREATE_SCHEMA=false` skips automatic schema creation and these SQLite migrations.

## Backup and restore

Database file backup and restore are available only when SQLite is active. The application writes generated backup files to `backups/` at the repository root. There is no automated backup schedule, retention policy, off-site copy, or restore-test cadence configured.

## References

- [API reference](../api/API_REFERENCE.md)
- [Local operations runbook](../operations/RUNBOOK.md)
- [Security and privacy](../security/SECURITY.md)
- Source: `backend/app/models.py`, `backend/app/database.py`, `backend/app/main.py`, and `backend/app/data_management.py`
