import assert from 'assert/strict';

const baseUrl = String(process.env.TEST_HTTP_BASE_URL || process.env.API_BASE_URL || '').replace(/\/$/, '');
if (!baseUrl) {
  console.error('[FAIL] Set TEST_HTTP_BASE_URL=https://api.example.com before running production smoke tests.');
  process.exit(1);
}

async function request(path, init = {}) {
  const response = await fetch(`${baseUrl}${path}`, init);
  const text = await response.text();
  let body = null;
  try { body = text ? JSON.parse(text) : null; } catch { body = text; }
  return { response, body };
}

async function main() {
  const health = await request('/health');
  assert.equal(health.response.status, 200, '/health must return 200');
  assert.equal(health.body.ok, true, '/health ok must be true');
  assert.equal(health.body.database, 'mysql', '/health must report mysql');
  assert.equal(health.body.saas, 'enabled', '/health must report saas enabled');

  const reset = await request('/auth/reset-password', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: `missing-${Date.now()}@example.invalid` }),
  });
  assert.equal(reset.response.status, 202, 'password reset must be enumeration-safe');

  const leaderboard = await request('/rewards/leaderboard', { headers: { 'x-tenant-id': process.env.TEST_TENANT_ID || 'main' } });
  assert.ok([200, 404].includes(leaderboard.response.status), 'leaderboard endpoint must be reachable without server error');
  if (leaderboard.response.status === 200 && Array.isArray(leaderboard.body?.data)) {
    for (const row of leaderboard.body.data) {
      assert.equal(Object.prototype.hasOwnProperty.call(row, 'user_id'), false, 'leaderboard must not expose user_id');
      assert.equal(Object.prototype.hasOwnProperty.call(row, 'referral_code'), false, 'leaderboard must not expose referral_code');
      assert.equal(Object.prototype.hasOwnProperty.call(row, 'tenant_id'), false, 'leaderboard must not expose tenant_id');
    }
  }

  console.log('[OK] production smoke checks passed');
  console.log('Optional deep checks: create two tenants, seed projects/comments/votes, test realtime/SSE, upload/storage, SMTP delivery, admin roles, rewards idempotency, daily caps, cooldowns, referrals, monitoring, and restore-from-backup using docs/PRODUCTION_DEPLOYMENT_CHECKLIST.md.');
}

main().catch((error) => {
  console.error(`[FAIL] ${error.message}`);
  process.exit(1);
});
