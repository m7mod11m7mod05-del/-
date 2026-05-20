#!/usr/bin/env bash
set -euo pipefail

ENV_FILE=${1:-.env.production}
if [[ ! -f "$ENV_FILE" ]]; then
  echo "Missing $ENV_FILE. Copy .env.example and fill production values." >&2
  exit 1
fi

set -a
source "$ENV_FILE"
set +a

: "${MYSQL_HOST:?MYSQL_HOST is required}"
: "${MYSQL_DATABASE:?MYSQL_DATABASE is required}"
: "${MYSQL_USER:?MYSQL_USER is required}"
: "${MYSQL_PASSWORD:?MYSQL_PASSWORD is required}"
: "${JWT_SECRET:?JWT_SECRET is required}"

if [[ ${#JWT_SECRET} -lt 32 ]]; then
  echo "JWT_SECRET must be at least 32 characters." >&2
  exit 1
fi

npm ci
npm run migrate
npm run migrate:check
npm run deploy:check
npm run check

echo "Deployment checks passed. Start API with: NODE_ENV=production node server/index.js"
