# Realtime, password reset, and authorization hardening

## Realtime

The MySQL edition now exposes a server-sent events endpoint at `GET /realtime`.
The frontend compatibility client still uses the existing `.channel(...).on(...).subscribe()` API, but it now opens a real authenticated SSE stream instead of using a no-op placeholder.

Each emitted event is checked against the same policy engine used by `/db/:table/query`; a subscriber receives a row change only when they are allowed to select the changed row.

Supported filters:

```ts
mysql.channel("messages-conversation-id")
  .on("postgres_changes", {
    event: "INSERT",
    schema: "public",
    table: "messages",
    filter: "conversation_id=eq.<conversation-id>",
  }, handler)
  .subscribe();
```

## Password reset

Password reset is implemented with one-time SHA-256 token hashes stored in `password_reset_tokens`.
Raw tokens are sent by SMTP and are never stored in the database.

Required production variables:

```env
SMTP_HOST=
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=
SMTP_PASSWORD=
SMTP_FROM=
PASSWORD_RESET_URL=https://your-domain/reset-password
PASSWORD_RESET_TTL_MINUTES=60
```

In non-production without SMTP, the reset link is logged for local testing only.

## Authorization tests

`src/test/api-authorization.test.ts` checks the policy engine for sensitive API tables, including anonymous denial, admin-only tables, role management, masked AI provider keys, and cross-user write denial.
