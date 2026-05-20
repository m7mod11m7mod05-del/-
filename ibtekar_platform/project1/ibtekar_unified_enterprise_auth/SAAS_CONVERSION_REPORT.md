# SaaS Conversion Report

This build converts the backend into a tenant-aware SaaS platform without changing frontend routes, visual files, or UI components.

## Frontend boundary
- No frontend page, route, CSS, Tailwind theme, or UI component was modified for the SaaS conversion.
- Existing `mysql` compatibility calls continue to use the same frontend API surface.
- Tenant context is resolved by the backend from JWT, `X-Tenant-ID`, `X-Tenant-Slug`, query parameters, subdomain, or the default tenant. This keeps the current UI working unchanged.

## SaaS backend capabilities
- `saas_tenants`: tenant/workspace records with slug, plan, status, owner, and settings.
- `saas_tenant_memberships`: tenant roles (`owner`, `admin`, `manager`, `member`, `viewer`, `billing`).
- `saas_plans`: Free, Team, Business, Enterprise plan catalog.
- `saas_subscriptions`: subscription status and provider metadata.
- `saas_invitations`: invitation-token storage for future email invite flows.
- `tenant_id` added to all `app_records` and `audit_log` entries.
- Policy engine now filters reads/writes by resolved `tenant_id` before table-specific authorization.
- Realtime events are delivered only to subscribers in the same tenant and allowed by row policy.

## SaaS endpoints added
- `GET /saas/plans`
- `GET /saas/tenants`
- `GET /saas/current`
- `POST /saas/tenants`
- `PATCH /saas/current`
- `GET /saas/members`
- `POST /saas/members`
- `DELETE /saas/members/:userId`
- `GET /saas/subscription`
- `PATCH /saas/subscription`

## Tenant resolution order
1. `X-Tenant-ID`
2. `X-Tenant-Slug`
3. `tenant_id` or `tenant_slug` query params
4. subdomain when `SAAS_ROOT_DOMAIN` is configured
5. authenticated user's first active tenant
6. default tenant `main`

## Migrations
- `migrations/mysql/004_saas_multi_tenant.sql` adds SaaS tables and tenant-scoped data columns.
- `docker-compose.yml` now mounts migrations 001 through 004.
- The server also performs defensive SaaS schema checks at startup for development environments.

## Notes
- Billing provider webhooks are not connected yet; subscription records are ready for Stripe/Paymob/Tap/etc.
- Invite email sending can be added on top of `saas_invitations`; direct member add works for users who already signed up.
