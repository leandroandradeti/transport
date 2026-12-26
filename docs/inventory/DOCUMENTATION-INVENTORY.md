# Documentation Inventory

**Review date:** 2026-12-26
**Scope:** project Markdown files and related text/configuration documents, excluding `.git`, `.venv`, and dependency-generated directories.

| File | Path | Category | Purpose | Status | README sections | Action |
| --- | --- | --- | --- | --- | --- | --- |
| [README.md](../../README.md) | Repository root | Main / functional / technical / operations / governance | Central project guide with the required 48 sections | Updated | 1–48 | Maintain as the source of summary-level documentation |
| [docs/README.md](../README.md) | `docs/` | Documentation index | Links to complementary documents and runtime references | Updated | 15–29, 30–48 | Maintain links when documents change |
| [API_REFERENCE.md](../api/API_REFERENCE.md) | `docs/api/` | API | Endpoint groups, authentication, authorization, and limits | Created | 20, 22–26 | Keep endpoint groups aligned with FastAPI routers |
| [ARCHITECTURE.md](../architecture/ARCHITECTURE.md) | `docs/architecture/` | Architecture | Runtime topology, components, data flow, and risks | Reviewed; links updated | 15–17, 22–29, 37 | Update when implementation topology changes |
| [DATABASE_SCHEMA.md](../database/DATABASE_SCHEMA.md) | `docs/database/` | Database | Entities, relationships, constraints, and SQLite startup migrations | Created | 8, 21, 24, 38 | Keep aligned with models and migration code |
| [DEVELOPMENT_GUIDE.md](../development/DEVELOPMENT_GUIDE.md) | `docs/development/` | Development | Prerequisites, local setup, configuration, checks, and troubleshooting | Reviewed and preserved | 17–19, 24–25, 28–29, 30–35, 39 | Recheck commands and environment variables when code changes |
| [CI_CD.md](../devops/CI_CD.md) | `docs/devops/` | DevOps / CI | Existing GitHub Actions checks and deployment limitations | Created | 25, 28, 37 | Update when workflow triggers or jobs change |
| [RUNBOOK.md](../operations/RUNBOOK.md) | `docs/operations/` | Operations | Local startup, health checks, database safety, backup, recovery, and request logs | Updated | 27, 30–40 | Maintain only for procedures that exist in code |
| [PROJECT_OVERVIEW.md](../project/PROJECT_OVERVIEW.md) | `docs/project/` | Project / functional | Purpose, scope, roles, constraints, dependencies, and risks | Reviewed and preserved | 1–14, 41–42, 47 | Update with validated product decisions |
| [SECURITY.md](../security/SECURITY.md) | `docs/security/` | Cybersecurity / privacy | Observed authentication, data handling, network exposure, and gaps | Reviewed and preserved | 11, 22–24, 26, 33, 37, 39 | Not a security audit; update as controls change |
| [TESTING_STRATEGY.md](../testing/TESTING_STRATEGY.md) | `docs/testing/` | Testing / quality | Existing CI checks, manual smoke checklist, and test-data constraints | Reviewed and preserved | 14, 25, 28, 35 | Update when automated tests are added |
| [STATUS-DOCUMENTACAO.md](./STATUS-DOCUMENTACAO.md) | `docs/inventory/` | Governance / inventory | Progress, evidence, actions, conflicts, and open items | Created | 41–48 | Update after future documentation reviews |
| [DOCUMENTATION-INVENTORY.md](./DOCUMENTATION-INVENTORY.md) | `docs/inventory/` | Governance / inventory | File-level inventory and README section mapping | Created | 48 | Update whenever documentation files are added or removed |
| [database.txt](../../documents/database.txt) | `documents/` | Workbook reference | Original workbook sheet headers used by CSV/XLSX import/export | Updated to current import headers | 6, 21, 24 | Keep synchronized with `ORIGINAL_HEADERS` in `data_management.py` |

## Other project evidence

| File | Category | Relationship to documentation |
| --- | --- | --- |
| [CI workflow](../../.github/workflows/ci.yml) | DevOps / CI | Evidence for the checks described in sections 25 and 28 |
| [Environment example](../../.env.example) | Configuration | Variable names and local defaults; values are not copied into documentation |
| [Route/model implementation](../../backend/app/routes.py), [models](../../backend/app/models.py), [data-management routes](../../backend/app/data_management.py) | Source evidence | Authoritative implementation evidence for business rules, API, and data model |
| [Request logging](../../backend/app/logging_config.py), [logging tests](../../backend/tests/test_logging_config.py) | Source / tests | Request metadata logging and regression coverage |
| [Route-planning screenshot](../assets/route-planning-demo.png) | Project asset | Preview linked near the top of the root README |

The recursive Markdown scan found the 13 Markdown files listed above, excluding Git internals, the Python virtual environment, and dependency-generated directories. `documents/database.txt` is inventoried separately because it is a non-Markdown project reference.

## Reference-template mapping

The locally available reference at `C:\Users\lowsesh\Desktop\markdown` was inspected. All 12 category indexes, all five example READMEs, and all eight prompts were reviewed. Representative templates were read for project, architecture, development, testing, cybersecurity, DevOps, database, API, AI, operations, UX/UI, and governance.

Applicable categories informed the documents above. No AI, standalone deployment, SLO, incident, or formal governance policy document was created: corresponding implementation, ownership, or deployment evidence was not found. The repository's existing English supporting documents were retained; the main README follows the Portuguese section structure requested by the project guide.
