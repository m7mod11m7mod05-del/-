# Ibtekar Unified Platform - Merge Report and Routes

## What was created

This project is a merged platform that uses `ibtekar_mysql_saas_backend_rewards_production_ready_full` as the production/security base and integrates the full public growth layer from `ibtekar_public_project_growth_analytics`.

## Preserved from the production-ready platform

- Existing visual identity, layout, dashboard routes, startup lab routes, SEO landing routes, rewards, community, marketplace, mentorship, crowdfunding, analytics, admin, and API docs.
- MySQL SaaS multi-tenant architecture.
- Tenant-scoped authorization and tenant header propagation.
- Hardened rewards engine: tenant-scoped reward idempotency, safer public leaderboard, referral protections, click fingerprint table.
- Hardened storage upload/download checks through `server/security/storage.js`.
- Dockerfile, production Docker Compose, Nginx reverse proxy, Prometheus config, backup script, migration runner, production readiness checks, HTTP contract tests, MySQL integration tests, and security-hardening tests.

## Integrated from the public growth platform

- Public project pages in Arabic, English, and French.
- Public project sharing links and QR code URLs.
- Public project SEO metadata, Open Graph, Twitter metadata, canonical URLs, alternate language links, and JSON-LD support.
- Trending project pages.
- Public project analytics dashboard pages.
- Public views, shares, leads, referrals, visitor journey, and visibility score logic.
- Project share buttons and public project cards.
- Backend endpoints for project public views, shares, leads, public growth analytics, referral loop, visibility score, OG/QR image generation, robots.txt, and project sitemaps.
- Feature flags for isolating the public growth layer without removing existing dashboard routes.

## Validation performed

- `npm install --ignore-scripts --no-audit --no-fund` completed successfully.
- `npm run typecheck` completed successfully.
- `npm run lint` completed successfully.
- `npm run build` completed successfully and generated `dist/`.
- `npm test -- --run` completed successfully: 33 tests passed, 9 MySQL/HTTP contract tests skipped because they require explicit integration flags/services.
- `node --check server/index.js` completed successfully.

## Important merge decisions

- The production-ready platform remained the base.
- Growth platform migration `006_public_project_growth_schema.sql` was renamed to `007_public_project_growth_schema.sql` to avoid conflict with production migration `006_security_and_test_hardening.sql`.
- `package.json` keeps the production scripts and adds `qrcode`.
- `.env.example` keeps production variables and adds:
  - `ENABLE_PUBLIC_PROJECT_PAGES=true`
  - `ENABLE_VIRAL_SHARING=true`
  - `VITE_ENABLE_PUBLIC_PROJECT_PAGES=true`
  - `VITE_ENABLE_VIRAL_SHARING=true`
- `docker-compose.yml` keeps the production services and adds migration `007_public_project_growth_schema.sql`.

## Frontend routes

| Route | Purpose |
|---|---|
| `/` | Main landing page |
| `/projects` | Authenticated projects listing |
| `/search` | Search |
| `/community` | Community |
| `/leaderboard` | Leaderboard |
| `/analytics` | Analytics |
| `/about` | About |
| `/contact` | Contact |
| `/discussions` | Discussions |
| `/discussions/:sectionId` | Discussion section |
| `/discussions/:sectionId/:sectorId` | Discussion sector |
| `/sector/:sectionId/:sectorId` | Sector page |
| `/sector/:sectionId/:sectorId/:actionType` | Sector action |
| `/auth` | Authentication |
| `/dashboard` | User dashboard |
| `/project/:projectId` | Project detail |
| `/admin` | Admin panel |
| `/messages` | Messages |
| `/challenges` | Challenges |
| `/live-rooms` | Live rooms |
| `/investors` | Investors |
| `/api-docs` | API documentation |
| `/profile/:userId` | User profile |
| `/smart-search` | Smart search |
| `/mentorship` | Mentorship |
| `/marketplace` | Marketplace |
| `/crowdfunding` | Crowdfunding |
| `/ai-matching` | AI matching |
| `/sector-reports` | Sector reports |
| `/partnerships` | Partnerships |
| `/startup-lab` | Startup Lab |
| `/startup-lab/ideas` | Startup ideas |
| `/startup-lab/ideas/:ideaId` | Idea detail |
| `/startup-lab/projects/:projectId` | Startup project detail |
| `/startup-lab/reputation` | Reputation |
| `/seo/:slug` | Arabic SEO landing |
| `/seo-en/:slug` | English SEO landing |
| `/seo-fr/:slug` | French SEO landing |
| `/share/project/:slug` | Arabic public project page |
| `/en/share/project/:slug` | English public project page |
| `/fr/share/project/:slug` | French public project page |
| `/trending-projects` | Arabic trending projects |
| `/en/trending-projects` | English trending projects |
| `/fr/projets-tendance` | French trending projects |
| `/public-project-analytics` | Arabic public project analytics |
| `/en/public-project-analytics` | English public project analytics |
| `/fr/analyse-projets-publics` | French public project analytics |
| `/public-projects-disabled` | Public feature disabled page |
| `/reset-password` | Password reset |

## New / preserved backend routes of note

| Method | Route | Purpose |
|---|---|---|
| `POST` | `/projects/:id/public-view` | Record public project view |
| `POST` | `/projects/:id/share` | Record project share |
| `POST` | `/projects/:id/leads` | Create public project lead |
| `GET` | `/projects/:id/public-stats` | Public project stats |
| `GET` | `/analytics/public-projects/growth` | Public growth analytics |
| `GET` | `/referrals/code` | Current user's referral code |
| `POST` | `/referrals/visit` | Record referral visit |
| `POST` | `/referrals/convert/signup` | Record signup conversion |
| `POST` | `/referrals/convert/project` | Record referred project conversion |
| `GET` | `/visibility/projects/scores` | Project visibility ranking |
| `GET` | `/visibility/project/:id` | Project visibility score |
| `POST` | `/visibility/investor-interest` | Record investor interest |
| `GET` | `/visibility/projects/trending` | Trending public projects |
| `GET` | `/api/og/project/:slug` | Project Open Graph SVG image |
| `GET` | `/api/og/project/:slug.svg` | Project Open Graph SVG image |
| `GET` | `/api/og/project/:slug/qr.svg` | Project QR SVG |
| `GET` | `/api/og/project/:slug/qr` | Project QR SVG |
| `GET` | `/sitemap.xml` | Sitemap index |
| `GET` | `/sitemap-index.xml` | Sitemap index |
| `GET` | `/sitemap-static.xml` | Static pages sitemap |
| `GET` | `/sitemap-seo-ar.xml` | Arabic SEO sitemap |
| `GET` | `/sitemap-seo-en.xml` | English SEO sitemap |
| `GET` | `/sitemap-seo-fr.xml` | French SEO sitemap |
| `GET` | `/sitemap-projects-ar.xml` | Arabic public projects sitemap |
| `GET` | `/sitemap-projects-en.xml` | English public projects sitemap |
| `GET` | `/sitemap-projects-fr.xml` | French public projects sitemap |
| `GET` | `/robots.txt` | Robots file |
| `GET` | `/health` | Health check |
| `POST` | `/auth/signup` | Signup with referral support |
| `POST` | `/auth/login` | Login |
| `POST` | `/auth/reset-password` | Request password reset |
| `POST` | `/auth/confirm-reset-password` | Confirm password reset |
| `PATCH` | `/auth/user` | Update user |
| `GET` | `/saas/plans` | SaaS plans |
| `GET` | `/saas/tenants` | User tenants |
| `GET` | `/saas/current` | Current tenant |
| `POST` | `/saas/tenants` | Create tenant |
| `PATCH` | `/saas/current` | Update current tenant |
| `GET` | `/saas/members` | Tenant members |
| `POST` | `/saas/members` | Add/invite tenant member |
| `DELETE` | `/saas/members/:userId` | Remove tenant member |
| `GET` | `/saas/subscription` | Subscription |
| `PATCH` | `/saas/subscription` | Update subscription |
| `GET` | `/realtime` | SSE realtime stream |
| `POST` | `/db/:table/query` | Policy-protected table query |
| `POST` | `/rpc/:name` | RPC endpoint |
| `POST` | `/admin/roles` | Admin roles |
| `POST` | `/functions/notify-activity` | Activity notification function |
| `POST` | `/functions/create-conversation` | Conversation function |
| `POST` | `/functions/ai-assistant` | AI assistant function |
| `POST` | `/storage/:bucket/upload` | Hardened storage upload |
| `GET` | `/storage/:bucket/public/:encodedPath` | Hardened public file delivery |

## How to run locally

```bash
cp .env.example .env
npm install
npm run typecheck
npm run lint
npm test -- --run
npm run build
npm run api
```

For Docker production-style startup:

```bash
cp .env.example .env
docker compose up --build
```

