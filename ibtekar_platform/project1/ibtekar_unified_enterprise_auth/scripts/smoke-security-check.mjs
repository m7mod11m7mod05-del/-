import assert from 'node:assert/strict';
import { listRows, findRow } from '../server/security/policy-engine.js';
import { tenantFromRequest } from '../server/security/tenant.js';
import { assertAllowedBucket, assertAllowedMimeType, assertUserOwnsAvatarPath, sanitizeStoragePath } from '../server/security/storage.js';
import { hasRewardsServiceKey, safeTokenEqual } from '../server/rewards/routes.js';
import {
  acceptReferralCode,
  buildRewardClickFingerprint,
  getRewardLeaderboard,
  publicShareCard,
  recordRewardEvent,
  recordShareCardClick,
} from '../server/rewards/reward-engine.js';

function normalizeSql(sql) {
  return String(sql).replace(/\s+/g, ' ').trim();
}

function makeRewardsPool(resolvers = []) {
  const calls = [];
  return {
    calls,
    async execute(sql, params = {}) {
      const text = normalizeSql(sql);
      calls.push({ sql: text, params });
      for (const resolver of resolvers) {
        const result = resolver(text, params, calls);
        if (result !== undefined) return result;
      }
      if (text.includes('information_schema.TABLES')) return [[{ ok: 1 }]];
      if (text.includes('information_schema.COLUMNS')) return [[{ ok: 1 }]];
      if (text.includes('information_schema.STATISTICS')) {
        return params.indexName === 'ux_reward_idempotency_tenant' ? [[{ ok: 1 }]] : [[]];
      }
      if (text.startsWith('CREATE TABLE') || text.startsWith('ALTER TABLE')) return [{ affectedRows: 0 }];
      if (text.startsWith('INSERT IGNORE INTO reward_rules')) return [{ affectedRows: 1 }];
      if (text.startsWith('INSERT IGNORE INTO reward_badges')) return [{ affectedRows: 1 }];
      if (text.startsWith('UPDATE reward_share_cards')) return [{ affectedRows: 1 }];
      return [[]];
    },
  };
}

async function assertRejectsTenant() {
  const pool = { execute: async () => [[]] };
  await assert.rejects(() => listRows(pool, 'projects', null), /Tenant context required/);
  await assert.rejects(() => findRow(pool, 'projects', 'p1', null), /Tenant context required/);
}

async function assertTenantSql() {
  const calls = [];
  const pool = {
    async execute(sql, params) {
      calls.push({ sql: normalizeSql(sql), params });
      return [[]];
    },
  };
  await listRows(pool, 'projects', { id: 'tenant-a' });
  await findRow(pool, 'projects', 'p1', { id: 'tenant-a' });
  assert.equal(calls.every((call) => call.sql.includes('tenant_id = :tenant_id')), true);
  assert.equal(calls.every((call) => call.params.tenant_id === 'tenant-a'), true);
}

async function assertRewards() {
  const referralPool = makeRewardsPool([
    (sql) => sql.includes('FROM reward_accounts') && sql.includes('referral_code') ? [[]] : undefined,
  ]);
  const referral = await acceptReferralCode(referralPool, { tenant_id: 'tenant-a', referred_user_id: 'user-a', referral_code: 'TENANTBCODE' });
  assert.equal(referral.accepted, false);
  assert.equal(referral.reason, 'invalid_referral_code');
  const referralLookup = referralPool.calls.find((call) => call.sql.includes('FROM reward_accounts') && call.sql.includes('referral_code'));
  assert.match(referralLookup.sql, /tenant_id = :tenantId/);
  assert.equal(referralLookup.params.tenantId, 'tenant-a');

  const eventPool = makeRewardsPool([
    (sql, params) => {
      if (sql.includes('FROM reward_events') && sql.includes('idempotency_key')) {
        assert.match(sql, /tenant_id = :tenantId/);
        assert.equal(params.tenantId, 'tenant-a');
        return [[{ id: 'evt-1', tenant_id: 'tenant-a', status: 'accepted' }]];
      }
      return undefined;
    },
  ]);
  const event = await recordRewardEvent(eventPool, { tenant_id: 'tenant-a', user_id: 'user-a', event_type: 'project.created', idempotency_key: 'same-key' });
  assert.equal(event.duplicate, true);

  const leaderboardPool = makeRewardsPool([
    (sql) => sql.includes('FROM reward_accounts WHERE tenant_id') ? [[{
      tenant_id: 'tenant-a',
      user_id: 'user-internal-id',
      referral_code: 'IBTSECRET',
      total_points: 120,
      lifetime_points: 150,
      level_code: 'active_contributor',
      updated_at: '2026-05-09T00:00:00.000Z',
    }]] : undefined,
  ]);
  const leaderboard = await getRewardLeaderboard(leaderboardPool, 'tenant-a', 10);
  assert.equal(leaderboard[0].rank, 1);
  assert.ok(leaderboard[0].user_ref);
  assert.equal(Object.hasOwn(leaderboard[0], 'user_id'), false);
  assert.equal(Object.hasOwn(leaderboard[0], 'referral_code'), false);

  const card = publicShareCard({ tenant_id: 'tenant-a', user_id: 'user-a', referral_code: 'IBTSECRET', metadata: { admin: true }, short_code: 'SC123', card_type: 'level_up', title: 'Public', body: 'Card', clicks: 2, conversions: 0, created_at: '2026-05-09T00:00:00.000Z' });
  assert.deepEqual(Object.keys(card).sort(), ['body', 'card_type', 'clicks', 'conversions', 'created_at', 'short_code', 'title'].sort());

  const fp1 = buildRewardClickFingerprint({ tenant_id: 'tenant-a', card_id: 'card-1', short_code: 'SC1', ip: '192.0.2.1', user_agent: 'agent' });
  const fp2 = buildRewardClickFingerprint({ tenant_id: 'tenant-a', card_id: 'card-1', short_code: 'SC1', ip: '192.0.2.1', user_agent: 'agent' });
  const fp3 = buildRewardClickFingerprint({ tenant_id: 'tenant-a', card_id: 'card-1', short_code: 'SC1', ip: '192.0.2.2', user_agent: 'agent' });
  assert.equal(fp1.length, 64);
  assert.equal(fp1, fp2);
  assert.notEqual(fp1, fp3);

  const clickPool = makeRewardsPool([
    (sql) => {
      if (sql.includes('FROM reward_share_cards') && sql.includes('short_code')) {
        return [[{ id: 'card-1', tenant_id: 'tenant-a', user_id: 'user-a', short_code: 'SC123', card_type: 'level_up', title: 'Public', body: 'Card', referral_code: 'IBTSECRET', metadata: JSON.stringify({ private: true }), clicks: 3, conversions: 0, created_at: '2026-05-09T00:00:00.000Z' }]];
      }
      if (sql.startsWith('INSERT IGNORE INTO reward_click_fingerprints')) return [{ affectedRows: 0 }];
      return undefined;
    },
  ]);
  const clickedCard = await recordShareCardClick(clickPool, 'SC123', { tenant_id: 'tenant-a', ip: '192.0.2.1', user_agent: 'agent', clicked_at: '2026-05-09T12:00:00.000Z' });
  assert.equal(clickedCard.clicks, 4);
  assert.equal(Object.hasOwn(clickedCard, 'user_id'), false);
  assert.equal(Object.hasOwn(clickedCard, 'referral_code'), false);
  assert.equal(clickPool.calls.some((call) => call.sql.startsWith('INSERT INTO reward_events')), false);
}

async function main() {
  await assertRejectsTenant();
  await assertTenantSql();
  assert.equal(tenantFromRequest({ headers: {}, query: {}, jwtTenantId: 'tenant-from-token' }).tenantId, 'tenant-from-token');

  process.env.REWARDS_SERVICE_API_KEY_CURRENT = 'a'.repeat(32);
  process.env.REWARDS_SERVICE_API_KEY = 'short';
  assert.equal(safeTokenEqual('a'.repeat(32), 'a'.repeat(32)), true);
  assert.equal(hasRewardsServiceKey({ headers: { 'x-rewards-api-key': 'a'.repeat(32) } }), true);
  assert.equal(hasRewardsServiceKey({ headers: { 'x-rewards-api-key': 'short' } }), false);
  assert.equal(hasRewardsServiceKey({ headers: { authorization: `Bearer ${'a'.repeat(32)}` } }), false);

  process.env.ALLOWED_UPLOAD_BUCKETS = 'avatars,project-files';
  process.env.ALLOWED_UPLOAD_MIME_TYPES = 'image/png,application/pdf';
  assert.equal(assertAllowedBucket('avatars'), 'avatars');
  assert.equal(sanitizeStoragePath('user-1/avatar.png'), 'user-1/avatar.png');
  assert.equal(assertAllowedMimeType({ mimetype: 'image/png' }), 'image/png');
  assert.throws(() => sanitizeStoragePath('../secrets.txt'), /Invalid storage path/);
  assert.throws(() => assertAllowedBucket('private-dumps'), /Storage bucket is not allowed/);
  assert.throws(() => assertAllowedMimeType({ mimetype: 'application/x-msdownload' }), /File type is not allowed/);
  assert.throws(() => assertUserOwnsAvatarPath('avatars', 'user-2/avatar.png', 'user-1'), /Users can only manage their own avatar folder/);

  await assertRewards();
  console.log('[OK] smoke security checks passed');
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
