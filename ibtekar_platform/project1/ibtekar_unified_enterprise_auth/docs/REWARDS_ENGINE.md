# Integrated Rewards and Viral Growth Engine

This module is backend-only. It does not modify the frontend, visual theme, routes in `src/App.tsx`, or any existing UI component.

## Purpose

The rewards engine turns platform activity into points, badges, levels, referral momentum, share cards, streaks, and leaderboards. It is free for all users and is not connected to any subscription or billing logic.

## New backend files

- `server/rewards/reward-engine.js` — reward calculation, levels, anti-duplication, referrals, share cards, streaks.
- `server/rewards/routes.js` — isolated `/rewards/*` API routes.
- `migrations/mysql/005_rewards_viral_engine.sql` — reward tables and default rules.
- `server/test/rewards-engine.test.ts` — non-invasive mapping and level tests.

## API routes

- `GET /rewards/health`
- `GET /rewards/rules`
- `GET /rewards/badges`
- `GET /rewards/me`
- `GET /rewards/referral-code`
- `GET /rewards/users/:userId`
- `GET /rewards/users/:userId/events`
- `GET /rewards/leaderboard`
- `POST /rewards/events` — admin or `REWARDS_SERVICE_API_KEY` only.
- `POST /rewards/referrals/accept`
- `POST /rewards/share-cards`
- `GET /rewards/share-cards/:shortCode`

## Automatic reward hooks

The generic `/db/:table/query` endpoint now emits best-effort reward events after successful writes. A reward failure is swallowed and logged in non-production mode, so existing platform writes do not fail because of rewards.

Mapped events:

| Table/action | Event |
| --- | --- |
| `projects` insert | `project.created` |
| `ideas` insert | `idea.created` |
| comment tables insert | `comment.created` |
| vote tables insert | `vote.cast` |
| `resources` / `resource_links` insert | `resource.shared` |
| challenge participant tables insert | `challenge.joined` |
| `profiles` completed | `profile.completed` |
| `startup_tasks` becomes completed | `startup_task.completed` |
| `messages.helpful` becomes true | `message.helpful` |

## Levels

| Code | Arabic name | Min points |
| --- | --- | ---: |
| `new_contributor` | مشارك جديد | 0 |
| `active_contributor` | مساهم نشط | 100 |
| `community_builder` | بنّاء مجتمع | 300 |
| `innovation_ambassador` | سفير ابتكار | 750 |
| `network_leader` | قائد شبكة | 1500 |
| `impact_maker` | صانع أثر | 3000 |
| `community_pioneer` | رائد مجتمع | 7000 |
| `innovation_icon` | أيقونة الابتكار | 15000 |

## Safety guarantees

- No frontend files were modified.
- Existing API paths remain intact.
- Rewards use their own tables instead of `app_records`.
- Events use `idempotency_key` to prevent duplicate points.
- Daily user and tenant limits reduce abuse.
- Referral rewards activate only after meaningful activity.
- `/rewards/events` cannot be used by normal users to self-award points.

## Environment variables

```env
REWARDS_ENABLED=true
REWARDS_SERVICE_API_KEY=replace-with-internal-rewards-key
```

Set `REWARDS_ENABLED=false` to disable automatic point awarding while keeping the schema and routes available.
