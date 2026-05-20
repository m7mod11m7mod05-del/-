# Growth: Referrals, Partnerships, and ABM

This layer turns the existing viral/rewards foundation into an operating system for revenue growth. It covers three motions: balanced referral incentives, strategic partnerships and integrations, and account-based marketing for investors and companies.

## 1. Balanced referral program

The referral program now separates raw activity from qualified outcomes.

- **Visits/clicks** are tracked for attribution and visibility, but do not inflate user points by default.
- **Signups and project creation** provide moderate two-sided rewards.
- **Qualified leads, partner interest, and won deals** are higher-value milestones with stricter caps and cooldowns.
- **Per-tenant reward policies** allow each workspace to tune points, daily caps, cooldowns, fraud windows, and reward mode without code changes.

Key tables:

- `growth_referral_reward_policies`
- `growth_referral_campaigns`
- `growth_referral_links`
- `growth_referral_attribution_events`

Key API routes:

- `GET /growth/referrals/me`
- `POST /growth/referrals/links`
- `POST /growth/referrals/track` - public, low-trust telemetry only: `impression`, `click`, `visit`
- `POST /growth/referrals/conversions` - trusted conversion ingestion for authenticated growth managers or internal service-key callers
- `POST /growth/referrals/conversions/:conversionId/approve` - explicit approval step before rewardable high-value conversions grant points
- `GET /growth/referrals/admin`
- `PUT /growth/referrals/policies/:eventType`
- `POST /growth/referrals/campaigns`

## 2. Trusted conversion and reward safeguards

The public tracking route intentionally accepts only low-trust telemetry events: `impression`, `click`, and `visit`. It does not call the reward engine and rejects rewardable milestones such as `qualified_lead`, `partner_interest`, and `deal_won`.

High-value conversion events must use `POST /growth/referrals/conversions` with one of the following trust paths:

- authenticated tenant growth manager (`owner`, `admin`, `manager`, or `security_admin`)
- internal service key via `x-growth-service-key`, `x-growth-api-key`, or `x-internal-api-key` plus tenant context

Trusted conversion requests must include an idempotency key through `Idempotency-Key`, `x-idempotency-key`, `idempotency_key`, or `idempotencyKey`. The database enforces tenant-scoped uniqueness on `growth_referral_conversion_reviews(tenant_id, idempotency_key)`.

`qualified_lead`, `investor_interest`, `partner_interest`, and `deal_won` are rewardable only after review approval. `POST /growth/referrals/conversions` always creates or returns a pending review record; it never grants points directly. A growth manager must call `POST /growth/referrals/conversions/:conversionId/approve` to create the trusted attribution event and emit the reward through the idempotent reward engine. Managers can also call `POST /growth/referrals/conversions/:conversionId/reject` to close suspicious or unverified conversions.

Configure internal ingestion keys with 32+ character values or a SHA-256 hash:

```bash
GROWTH_INTERNAL_SERVICE_KEY=...
GROWTH_INTERNAL_SERVICE_KEY_SHA256=...
GROWTH_SERVICE_API_KEY_CURRENT=...
GROWTH_SERVICE_API_KEY_NEXT=...
GROWTH_SERVICE_API_KEY=...
GROWTH_SERVICE_API_KEY_SHA256=...
```

Never expose these keys in browser clients.

## 3. Simplified link sharing and campaign tracking

Growth managers can create referral campaigns with UTM defaults, then users can generate attributable share links for copy-link, WhatsApp, LinkedIn, X, email, QR, paid ad, partner, or custom channels.

Each generated link includes:

- `ref`: the member referral code
- `rl`: the short link code
- `utm_source`
- `utm_medium`
- `utm_campaign`
- optional `utm_content` and `utm_term`

The frontend helper `src/lib/referralLoop.ts` now captures referral and UTM parameters, stores them locally, and sends them with visit/signup/project conversion calls.

## 4. Partnerships and integrations

The partnership module provides a catalog and tenant integration registry for financial platforms, market data providers, incubators, accelerators, CRMs, analytics tools, open-banking sandboxes, and other strategic partners.

Key tables:

- `growth_partner_catalog`
- `growth_partner_integrations`
- `growth_partner_sync_runs`

Key API routes:

- `GET /growth/partners/catalog`
- `GET /growth/partners/integrations`
- `POST /growth/partners/integrations`
- `PATCH /growth/partners/integrations/:integrationId`
- `POST /growth/partners/integrations/:integrationId/sync-runs`

The implementation intentionally stores integration status, sync direction, scopes, base URL, health, owner, and notes, but does not store raw API secrets in these tables. Secrets should remain in a secret manager or encrypted configuration store.

## 5. ABM for investors and corporate accounts

The ABM module tracks target accounts, contacts, plays, touchpoints, and deals. It is designed for investor relations, corporate partnership sales, pilot programs, data integrations, and incubator/accelerator partnerships.

Key tables:

- `growth_abm_accounts`
- `growth_abm_contacts`
- `growth_abm_plays`
- `growth_abm_touchpoints`
- `growth_abm_deals`

Key API routes:

- `GET /growth/abm/dashboard`
- `POST /growth/abm/accounts`
- `PATCH /growth/abm/accounts/:accountId`
- `POST /growth/abm/contacts`
- `POST /growth/abm/touchpoints`
- `POST /growth/abm/deals`

Touchpoints update engagement score automatically. Won deals with a supplied referrer create a pending `deal_won` conversion review; the referral reward is emitted only after approval.

## 6. Feature controls

Three feature keys gate the new capabilities:

- `growth_crm`
- `partner_integrations`
- `abm_pipeline`

They are included in the advanced feature-management catalog and are enabled by default for `business` and `enterprise` plans. Tenant admins can override them from the feature-control panel.

## 7. Admin interface

The admin page now includes a **Growth & Deals** tab powered by:

- `src/components/growth/GrowthOperationsDashboard.tsx`
- `src/integrations/mysql/client.ts` growth API wrapper

It provides:

- growth KPI cards
- referral campaign creation
- smart referral link generation and copy actions
- reward policy visibility
- partner/integration registry
- sync-run test actions
- ABM account and deal creation
- ABM pipeline summaries

## 8. Migration

Run the normal migration flow. The new migration is:

```bash
npm run migrate
```

or for validation only:

```bash
npm run migrate:check
```

New files:

- `migrations/mysql/010_growth_referrals_partnerships_abm.sql`
- `migrations/mysql/011_growth_referral_trusted_conversions.sql`
