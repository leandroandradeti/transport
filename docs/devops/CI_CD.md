# CI/CD Documentation

## Platform and workflow

GitHub Actions runs the repository's CI workflow from `.github/workflows/ci.yml`.

| Workflow | Trigger | Jobs | Status |
| --- | --- | --- | --- |
| `CI Pipeline` | Push and pull request targeting `main` | Backend syntax/import check; frontend production build | Implemented in repository |

The workflow is a validation pipeline only. It does not deploy or publish an artifact.

## Job details

### Backend

- Runs on `ubuntu-latest`.
- Uses Python 3.11.
- Installs `backend/requirements.txt`.
- Runs `python -m compileall app`.
- Runs `python -m unittest discover -s tests`.
- Imports `app.main:app` as a smoke check.

### Frontend

- Runs on `ubuntu-latest`.
- Uses Node.js 20 with npm cache keyed by `frontend/package-lock.json`.
- Runs `npm ci`.
- Runs `npm run build`.

## Coverage and limits

The workflow runs three focused request-logging unit tests, but no domain/integration/browser tests, lint, type checking, dependency vulnerability scanning, secret scanning, container scanning, or deployment. The repository has no configured deployment target or deployment workflow.

No workflow-specific secrets or variables are referenced. Branch protection, required checks, repository permissions, and environment rules are not defined in the checked-in workflow and must be verified in GitHub repository settings.

## Local equivalents

Run backend checks from `backend/`:

```powershell
python -m compileall app
python -m unittest discover -s tests
python -c "from app.main import app; print('ok')"
```

Run the frontend build from `frontend/`:

```powershell
npm ci
npm run build
```

## Future changes

Add tests or security scanning only when compatible tooling and project requirements are established. Do not configure deployment until a target environment and release process are approved.

## References

- [Testing strategy](../testing/TESTING_STRATEGY.md)
- [Development guide](../development/DEVELOPMENT_GUIDE.md)
- Source workflow: `.github/workflows/ci.yml`
