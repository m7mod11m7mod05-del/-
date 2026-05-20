# Implementation Report: Growth Referrals, Partnerships, and ABM

## Addressed gaps

### Referral program

Implemented a more balanced referral model that distinguishes visits from meaningful conversions. The platform now supports configurable reward policies, campaign-aware referral links, UTM tracking, attribution events, and quality-weighted rewards for qualified leads, partner leads, and won deals.

Security hardening added after review: the public `POST /growth/referrals/track` route now accepts only `impression`, `click`, and `visit`; it never emits referral rewards. Rewardable conversion events now require `POST /growth/referrals/conversions` with authenticated manager access or an internal growth service key, are stored as tenant-scoped idempotent review records, and grant points only after a manager approves `/growth/referrals/conversions/:conversionId/approve`.

### Partnerships and integrations

Added a structured partnership and integration registry for financial platforms, data providers, incubators, accelerators, CRM tools, analytics providers, and open-banking templates. Each integration tracks scopes, sync direction, operational health, and sync runs.

### ABM for investors and companies

Added ABM account tracking for investors, corporate partners, government accounts, incubators, and strategic partners. Accounts include fit, intent, engagement, stage, priority, expected value, touchpoints, contacts, and deals.

## Key backend files

- `server/growth/growth-engine.js`
- `server/growth/routes.js`
- `server/index.js`
- `server/rewards/reward-engine.js`
- `server/security/feature-control.js`

## Key frontend files

- `src/components/growth/GrowthOperationsDashboard.tsx`
- `src/pages/AdminPage.tsx`
- `src/integrations/mysql/client.ts`
- `src/lib/referralLoop.ts`
- `src/components/admin/AdminFeatureControls.tsx`

## Database migrations

- `migrations/mysql/010_growth_referrals_partnerships_abm.sql`
- `migrations/mysql/011_growth_referral_trusted_conversions.sql`

## Tests

- `server/test/growth-engine.test.ts`
- `server/test/growth-routes-security.test.ts`

## Operational notes

- Raw partner API secrets are not stored in the new integration tables.
- Feature access is controlled by `growth_crm`, `partner_integrations`, and `abm_pipeline`.
- Business and enterprise plans receive these features by default; free and team plans can still be enabled through explicit tenant overrides.
- Referral reward policies are tenant-tunable while global defaults provide conservative anti-inflation limits.

## Security fix: public referral tracking

- `POST /growth/referrals/track` is now low-trust telemetry only and rejects `qualified_lead`, `partner_interest`, `deal_won`, and other conversion events.
- Trusted conversion ingestion requires `requireAuth` + growth manager role, or a 32+ character internal growth service key.
- Trusted conversions require an idempotency key and store it in `growth_referral_conversion_reviews.idempotency_key`.
- Approval state is stored in `growth_referral_conversion_reviews`; pending reviews do not create rewardable attribution events or grant points.
- Reward emission uses deterministic idempotency derived from the approved conversion event to prevent duplicate rewards.
