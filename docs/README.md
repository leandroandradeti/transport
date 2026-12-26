# Documentation

This documentation describes the repository's current implementation. It is based on source code and checked-in configuration; it does not define an unimplemented target architecture.

## Documentation map

| Area | Document | Contents |
| --- | --- | --- |
| Project | [Project overview](./project/PROJECT_OVERVIEW.md) | Purpose, scope, users, constraints, and known risks |
| Architecture | [System architecture](./architecture/ARCHITECTURE.md) | Components, data flow, authorization, integrations, and runtime topology |
| Development | [Development guide](./development/DEVELOPMENT_GUIDE.md) | Local setup, configuration, and troubleshooting |
| Testing | [Testing strategy](./testing/TESTING_STRATEGY.md) | Focused request-logging unit tests, existing CI checks, and manual smoke steps |
| Security | [Security and privacy](./security/SECURITY.md) | Authentication behavior, network exposure, and data handling |
| Cybersecurity | [Git history and sensitive-data audit](./cybersecurity/AUDITORIA-HISTORICO-GIT-E-DADOS-SENSIVEIS.md) | Findings, safe fixes, historical exposure, and pending authorization |
| Operations | [Local runbook](./operations/RUNBOOK.md) | Startup, database safety, backups, and recovery |
| DevOps | [CI/CD documentation](./devops/CI_CD.md) | Implemented CI workflow and the absence of deployment automation |
| API | [API reference](./api/API_REFERENCE.md) | Endpoint groups, authentication, authorization, and API limits |
| Database | [Database schema](./database/DATABASE_SCHEMA.md) | Entities, relationships, constraints, and SQLite startup migrations |
| Inventory | [Documentation inventory](./inventory/DOCUMENTATION-INVENTORY.md) | Markdown and project-document inventory mapped to the README |
| Inventory | [Documentation status](./inventory/STATUS-DOCUMENTACAO.md) | Progress, evidence, actions, conflicts, and open items |

## Runtime references

- FastAPI OpenAPI interface: `http://localhost:8073/docs` after starting the API.
- CI workflow: [`.github/workflows/ci.yml`](../.github/workflows/ci.yml).
- Local configuration template: [`.env.example`](../.env.example).

## Documentation boundaries

- No deployment guide is included because the repository has no current deployment target or deployment workflow.
- No ADRs are recorded. Current implementation details are not presented as formally approved architecture decisions.
- The Git-history audit records its scope, findings, limitations, and unresolved historical cleanup; it does not claim that old remote copies or forks were purged.
- No standalone UX/UI, AI, or deployment document was created because there is no independent design-system/AI content or deployment target to document.
