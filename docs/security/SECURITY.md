# Security and Privacy

## Scope

This document describes implemented controls and known limitations for the local application. It is not a security audit or production-readiness certification.

## Authentication and authorization

- User passwords are stored as salted PBKDF2-HMAC-SHA256 hashes.
- Login issues a custom HMAC-SHA256-signed bearer token. Set `AUTH_TOKEN_SECRET` to a private value of at least 32 bytes for a stable key; when `APP_ENV=production`, the API refuses to start without it.
- Tokens expire after 12 hours. In local operation without a configured key, the API generates an ephemeral key and a restart invalidates existing sessions.
- Operational APIs require an operations role (or administrator); indicators and reporting APIs also allow managers. Audit logs, user management, and data-management APIs remain administrator-only.
- When `ADMIN_USERNAME` and `ADMIN_PASSWORD` are both configured, the API synchronizes that account during startup.

Use the same privately managed `AUTH_TOKEN_SECRET` across API workers. The token format is custom and still requires independent security review before a production deployment.

## Secrets and configuration

- Keep `.env` local and out of version control. Never place credentials, access tokens, or private keys in Markdown, source control, screenshots, or logs.
- Set a unique `AUTH_TOKEN_SECRET` of at least 32 bytes outside local development; do not reuse the sample or commit the secret.
- Set a private administrator password before using the local application. Do not rely on seed defaults for any network-exposed environment.
- Restart the API after changing administrator credentials.

## Data handling and external providers

- Use only generated development records. Seeded names, addresses, and coordinates are synthetic but may coincidentally resemble real people or places.
- The application request log stores route patterns, HTTP method/status, duration, and a generated request ID. It deliberately excludes bodies, query strings, headers, IP addresses, and route parameter values; `/logs/` is ignored by Git and uses bounded rotation.
- The database `audit_log` separately stores before/after snapshots for mutations. Those snapshots can contain names, addresses, and other collaborator data; restrict access to the database and do not use real employee data.
- The route-planning map retrieves tiles from OpenStreetMap.
- Employee map views can embed or link to Google Maps with a selected coordinate or address query. Opening those views can disclose the location to Google.
- No backend geocoding or road-routing service is configured. The route-planning calculation uses reference coordinates.

Do not enter real addresses or personal information into a development database.

## Network exposure

The Vite development server and `backend/run.py` bind to `0.0.0.0`. CORS is controlled by `CORS_ALLOWED_ORIGINS` (with a development default when unset). These settings are intended for local development, not public exposure. Restrict network access and configure HTTPS, identity, secret management, and deployment controls before any public service is considered.

## Known gaps

- No HTTPS termination or production deployment configuration is included.
- A custom token format has not received an independent security review.
- The collaborator request endpoints currently return `403` for all roles; a secure employee-to-account association is not implemented.
- No security audit or automated authorization test suite is recorded.
- SQLite backup and restore operations are only available when SQLite is the active database.

## References

- [System architecture](../architecture/ARCHITECTURE.md)
- [Development guide](../development/DEVELOPMENT_GUIDE.md)
- [Local runbook](../operations/RUNBOOK.md)
