# Platform policy engine

This edition removes hosted database-specific access control and implements the same platform authorization model inside the Express/MySQL API.

## What was moved

- Strong per-table data policies are enforced in `server/security/policy-engine.js`.
- The policy catalog is stored in `migrations/mysql/002_platform_policy_hardening.sql`.
- Role helpers, sector-admin checks, ownership checks, participant checks, and admin-only rules are server-side only.
- Function-style workflows are split into `server/functions/*`.
- The generic `/db/:table/query` endpoint is no longer free-form: every select/insert/update/delete is checked against the policy engine before data is returned or written.

## Critical rules

- `user_roles`: users can read only their own roles; only admins can grant, update, or remove roles.
- `ai_provider_settings`: admin-only; API keys are masked on read.
- messages/conversations: participant-only.
- projects/comments/votes/ideas: public read, owner-scoped write.
- startup lab: public project reads only when visibility is public; team/task/milestone writes require owner/member privileges.
- sector discussions: authors and matching sector admins can moderate.

## Files

- `server/security/policy-engine.js`
- `server/functions/notify-activity.js`
- `server/functions/create-conversation.js`
- `server/functions/ai-assistant.js`
- `server/functions/public-api.js`
- `migrations/mysql/002_platform_policy_hardening.sql`
