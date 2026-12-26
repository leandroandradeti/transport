# Security and Privacy

## Scope

This document describes implemented controls and known limitations for the local portfolio demonstration. It is not a security audit or production-readiness certification.

## Authentication and authorization

- User passwords are stored as salted PBKDF2-HMAC-SHA256 hashes.
- Login issues a custom HMAC-SHA256-signed bearer token. The signing key is generated randomly in API process memory and is not persisted.
- Tokens expire after 12 hours. Restarting the API changes the signing key and invalidates existing sessions; users must sign in again.
- Domain and data-management routers are mounted with an administrator requirement. The frontend also provides role-specific navigation, but that does not grant API permissions.
- When `ADMIN_USERNAME` and `ADMIN_PASSWORD` are both configured, the API synchronizes that account during startup.

The current token design is intended for local demonstration. It does not provide persistent sessions across restarts or a shared signing key for multiple API workers.

## Secrets and configuration

- Keep `.env` local and out of version control. Never place credentials, access tokens, or private keys in Markdown, source control, screenshots, or logs.
- Set a private administrator password before using the local demo. Do not rely on seed defaults for any network-exposed environment.
- Restart the API after changing administrator credentials.

## Data handling and external providers

- Use only generated demo data. Seeded names, addresses, and coordinates are synthetic but may coincidentally resemble real people or places.
- The application request log stores route templates, HTTP method/status, duration, and a generated request ID. It deliberately excludes bodies, query strings, headers, IP addresses, and route parameter values; `/logs/` is ignored by Git and uses bounded rotation.
- The database `audit_log` separately stores before/after snapshots for mutations. Those snapshots can contain names, addresses, and other collaborator data; restrict access to the database and do not use real employee data.
- The Leaflet study map retrieves tiles from OpenStreetMap.
- Employee map views can embed or link to Google Maps with a selected coordinate or address query. Opening those views can disclose the location to Google.
- No backend geocoding or road-routing service is configured. The study-route calculation uses generated points.

Do not enter real addresses or personal information into this portfolio demo.

## Network exposure

The Vite development server and `backend/run.py` bind to `0.0.0.0`. CORS is controlled by `CORS_ALLOWED_ORIGINS` (with a development default when unset). These settings are intended for local development, not public exposure. Restrict network access and configure HTTPS, identity, secret management, and deployment controls before any public service is considered.

## Known gaps

- No HTTPS termination or production deployment configuration is included.
- The in-memory token-signing key is not suitable for shared multi-worker sessions.
- Frontend role access and backend administrator-only domain routes are not fully aligned.
- No security audit or automated authorization test suite is recorded.
- SQLite backup and restore operations are only available when SQLite is the active database.

## References

- [System architecture](../architecture/ARCHITECTURE.md)
- [Development guide](../development/DEVELOPMENT_GUIDE.md)
- [Local runbook](../operations/RUNBOOK.md)
