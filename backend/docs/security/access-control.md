# Catalog access control

> Before deploying this module, rotate every database credential that was
> previously present in `.env.example` and remove those values from repository
> history. Replacing the current file does not erase secrets from old commits.

FrontierAtlas uses database-backed roles for privileged API operations:

| Role | Intended use | Catalog permissions |
| --- | --- | --- |
| `USER` | Accounts created through signup or OAuth | Read public data and manage the account's own saved papers |
| `ADMIN` | Trusted catalog administrators | Ingest, create, update, delete, and seed catalog data |
| `SERVICE` | Non-human ingestion integrations | Ingest papers only |

All existing and newly registered users default to `USER`. Public signup and
OAuth payloads never accept a role. This prevents self-promotion through mass
assignment.

## Enforcement

Routes compose two middleware functions:

1. `authMiddleware` verifies the access token and establishes `userId`.
2. `requireRole(...)` loads the account's current role from PostgreSQL and
   fails closed unless it is explicitly allowed.

Roles are intentionally not trusted from a request header or embedded in the
JWT. A database lookup on privileged operations means a demotion takes effect
immediately and avoids stale authorization claims.

## Initial administrator provisioning

After applying the migration, promote the first administrator through a
reviewed database operation using the exact account email:

```sql
UPDATE "users"
SET "role" = 'ADMIN'
WHERE "email" = '<verified-admin-email>';
```

Verify that exactly one expected row was updated. Never expose this operation
through public signup or a general-purpose API endpoint.

Service accounts should be provisioned separately, use dedicated credentials,
and receive `SERVICE` only when they need to call the ingestion endpoint.

## Deployment order

1. Back up and test the migration in staging.
2. Apply `20260913090000_add_user_roles` to the database.
3. Regenerate Prisma Client.
4. Provision and verify the first administrator.
5. Deploy the Worker.
6. Confirm `401`, `403`, and successful administrator/service cases.

Deploying the Worker before the migration will make privileged role lookups
fail, so the migration must be applied first.

## Session and OAuth hardening

Refresh-token bearer values are returned only in HttpOnly cookies and are
stored in PostgreSQL as SHA-256 digests. The follow-up migration deletes legacy
plaintext token rows, which intentionally signs every existing session out
once during deployment.

Google and GitHub authorization requests use provider-specific, random,
HttpOnly state cookies. Callbacks consume and validate the state before any
token exchange. GitHub identity linking accepts only verified email addresses;
Google's `verified_email` flag is also required.

Because production session cookies use `SameSite=None`, unsafe requests that
carry an access or refresh cookie must also carry an allowlisted `Origin`.
Bearer-token clients are not subject to ambient-cookie CSRF and remain usable
for service ingestion. Localhost matching is exact; hostnames that merely
contain the word `localhost` are not trusted.

## Rate limiting and audit events

Credential endpoints allow 10 attempts per IP every 15 minutes. OAuth and
session limits are separate. Privileged catalog writes are limited by actor ID.
The limiter fails open during Redis outages so Redis cannot take authentication
offline; Cloudflare WAF limits should remain the outer layer.

Successful and failed privileged handlers emit a structured
`privileged_api_action` event. Audit events deliberately exclude request bodies,
cookies, and credentials.
