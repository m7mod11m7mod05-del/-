# Testing Readiness Guide

## Fast local smoke check

```bash
npm run test:smoke
```

This runs without external services and validates critical SaaS/rewards/storage hardening logic.

## Full unit/security tests

```bash
npm install
npm test
```

## HTTP contract tests

Start the API, then run:

```bash
RUN_HTTP_CONTRACT=true TEST_HTTP_BASE_URL=http://localhost:8080 npm run test:http
```

Optional:

```bash
TEST_SHARE_CARD_CODE=SC1234567890
```

## MySQL integration tests

Run migrations on a disposable database, then run:

```bash
RUN_MYSQL_INTEGRATION=true TEST_MYSQL_DATABASE_URL='mysql://user:pass@127.0.0.1:3306/ibtekar_test' npm run test:integration
```

## Production gate recommendation

Before production, CI should run:

```bash
npm ci
npm run lint
npm run typecheck
npm test
RUN_MYSQL_INTEGRATION=true TEST_MYSQL_DATABASE_URL='...' npm run test:integration
RUN_HTTP_CONTRACT=true TEST_HTTP_BASE_URL='...' npm run test:http
npm run build
```
