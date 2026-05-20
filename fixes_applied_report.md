# fixes applied without changing the original public UI

## fixed in this pass
- enforced authenticated headers on all sensitive edge function invocations still missing them:
  - notify-activity from FollowButton, ChallengesPage, ProjectDetailPage
  - ai-assistant from SmartSearchPage and SectorReportsPage
  - create-conversation from MessagesPage
- optimized challenge participant loading from per-challenge N+1 requests to batched queries
- optimized live room participant counts from per-room N+1 requests to a single batched fetch
- upgraded ai matchmaking from mostly empty/manual behavior to deterministic score-based match generation with immediate results and best-effort persistence
- sanitized project comments before insert to avoid low-quality/raw payloads reaching the database

## intentionally preserved
- no changes to original public UI reference files
- no changes to external layout, pixel sizes, colors, button shapes, or landing-page structure

## still intentionally not changed visually
- live rooms remain the same visual feature surface
- crowdfunding visual flow remains unchanged
- public-facing original CSS and landing files remain byte-for-byte aligned with the original reference set
