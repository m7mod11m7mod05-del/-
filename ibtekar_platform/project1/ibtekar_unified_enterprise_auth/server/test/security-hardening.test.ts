import { describe, expect, it, afterEach } from "vitest";
import { listRows, findRow } from "../security/policy-engine.js";
import { tenantFromRequest } from "../security/tenant.js";
import {
  assertAllowedBucket,
  assertAllowedMimeType,
  assertUserOwnsAvatarPath,
  sanitizeStoragePath,
} from "../security/storage.js";
import { hasRewardsServiceKey, safeTokenEqual } from "../rewards/routes.js";
import {
  acceptReferralCode,
  buildRewardClickFingerprint,
  getRewardLeaderboard,
  publicShareCard,
  recordRewardEvent,
  recordShareCardClick,
} from "../rewards/reward-engine.js";

type SqlCall = { sql: string; params: Record<string, any> };
type Resolver = (sql: string, params: Record<string, any>, calls: SqlCall[]) => any | undefined;

function normalizeSql(sql: string) {
  return String(sql).replace(/\s+/g, " ").trim();
}

function makeRewardsPool(resolvers: Resolver[] = []) {
  const calls: SqlCall[] = [];
  return {
    calls,
    async execute(sql: string, params: Record<string, any> = {}) {
      const text = normalizeSql(sql);
      calls.push({ sql: text, params });
      for (const resolver of resolvers) {
        const result = resolver(text, params, calls);
        if (result !== undefined) return result;
      }
      if (text.includes("information_schema.TABLES")) return [[{ ok: 1 }]];
      if (text.includes("information_schema.COLUMNS")) return [[{ ok: 1 }]];
      if (text.includes("information_schema.STATISTICS")) {
        return params.indexName === "ux_reward_idempotency_tenant" ? [[{ ok: 1 }]] : [[]];
      }
      if (text.startsWith("CREATE TABLE") || text.startsWith("ALTER TABLE")) return [{ affectedRows: 0 }];
      if (text.startsWith("INSERT IGNORE INTO reward_rules")) return [{ affectedRows: 1 }];
      if (text.startsWith("INSERT IGNORE INTO reward_badges")) return [{ affectedRows: 1 }];
      if (text.startsWith("UPDATE reward_share_cards")) return [{ affectedRows: 1 }];
      return [[]];
    },
  };
}

afterEach(() => {
  delete process.env.REWARDS_SERVICE_API_KEY_CURRENT;
  delete process.env.REWARDS_SERVICE_API_KEY_NEXT;
  delete process.env.REWARDS_SERVICE_API_KEY;
  delete process.env.ALLOWED_UPLOAD_BUCKETS;
  delete process.env.ALLOWED_UPLOAD_MIME_TYPES;
});

describe("security hardening checks", () => {
  it("requires tenant context before app_records table scans", async () => {
    const pool = { execute: async () => [[]] };
    await expect(listRows(pool as any, "projects", null)).rejects.toThrow("Tenant context required");
    await expect(findRow(pool as any, "projects", "p1", null)).rejects.toThrow("Tenant context required");
  });

  it("adds tenant_id to listRows and findRow queries", async () => {
    const calls: SqlCall[] = [];
    const pool = {
      async execute(sql: string, params: Record<string, any>) {
        calls.push({ sql: normalizeSql(sql), params });
        return [[]];
      },
    };
    await listRows(pool as any, "projects", { id: "tenant-a" });
    await findRow(pool as any, "projects", "p1", { id: "tenant-a" });
    expect(calls.every((call) => call.sql.includes("tenant_id = :tenant_id"))).toBe(true);
    expect(calls.every((call) => call.params.tenant_id === "tenant-a")).toBe(true);
  });

  it("can resolve tenant context from a verified JWT when no tenant header is present", () => {
    const req = { headers: {}, query: {}, jwtTenantId: "tenant-from-token" };
    expect(tenantFromRequest(req as any).tenantId).toBe("tenant-from-token");
  });

  it("uses constant-time rewards service key checks and ignores short keys", () => {
    process.env.REWARDS_SERVICE_API_KEY_CURRENT = "a".repeat(32);
    process.env.REWARDS_SERVICE_API_KEY = "short";
    expect(safeTokenEqual("a".repeat(32), "a".repeat(32))).toBe(true);
    expect(hasRewardsServiceKey({ headers: { "x-rewards-api-key": "a".repeat(32) } } as any)).toBe(true);
    expect(hasRewardsServiceKey({ headers: { "x-rewards-api-key": "short" } } as any)).toBe(false);
    expect(hasRewardsServiceKey({ headers: { authorization: `Bearer ${"a".repeat(32)}` } } as any)).toBe(false);
  });

  it("enforces upload bucket, path, MIME, and avatar ownership policies", () => {
    process.env.ALLOWED_UPLOAD_BUCKETS = "avatars,project-files";
    process.env.ALLOWED_UPLOAD_MIME_TYPES = "image/png,application/pdf";
    expect(assertAllowedBucket("avatars")).toBe("avatars");
    expect(sanitizeStoragePath("user-1/avatar.png")).toBe("user-1/avatar.png");
    expect(assertAllowedMimeType({ mimetype: "image/png" } as any)).toBe("image/png");
    expect(() => sanitizeStoragePath("../secrets.txt")).toThrow("Invalid storage path");
    expect(() => assertAllowedBucket("private-dumps")).toThrow("Storage bucket is not allowed");
    expect(() => assertAllowedMimeType({ mimetype: "application/x-msdownload" } as any)).toThrow("File type is not allowed");
    expect(() => assertUserOwnsAvatarPath("avatars", "user-2/avatar.png", "user-1")).toThrow("Users can only manage their own avatar folder");
  });
});

describe("rewards abuse and privacy tests", () => {
  it("rejects referral codes that are not found inside the active tenant", async () => {
    const pool = makeRewardsPool([
      (sql) => {
        if (sql.includes("FROM reward_accounts") && sql.includes("referral_code")) return [[]];
        return undefined;
      },
    ]);
    const result = await acceptReferralCode(pool as any, {
      tenant_id: "tenant-a",
      referred_user_id: "user-a",
      referral_code: "TENANTBCODE",
    });
    expect(result).toMatchObject({ accepted: false, reason: "invalid_referral_code" });
    const lookup = pool.calls.find((call) => call.sql.includes("FROM reward_accounts") && call.sql.includes("referral_code"));
    expect(lookup?.sql).toContain("tenant_id = :tenantId");
    expect(lookup?.params.tenantId).toBe("tenant-a");
  });

  it("scopes rewards idempotency lookup by tenant", async () => {
    const pool = makeRewardsPool([
      (sql, params) => {
        if (sql.includes("FROM reward_events") && sql.includes("idempotency_key")) {
          expect(sql).toContain("tenant_id = :tenantId");
          expect(params.tenantId).toBe("tenant-a");
          return [[{ id: "evt-1", tenant_id: "tenant-a", status: "accepted" }]];
        }
        return undefined;
      },
    ]);
    const result = await recordRewardEvent(pool as any, {
      tenant_id: "tenant-a",
      user_id: "user-a",
      event_type: "project.created",
      idempotency_key: "same-key",
    });
    expect(result).toMatchObject({ accepted: true, duplicate: true });
  });

  it("sanitizes leaderboard rows before returning them publicly", async () => {
    const pool = makeRewardsPool([
      (sql) => {
        if (sql.includes("FROM reward_accounts WHERE tenant_id")) {
          return [[{
            tenant_id: "tenant-a",
            user_id: "user-internal-id",
            referral_code: "IBTSECRET",
            total_points: 120,
            lifetime_points: 150,
            level_code: "active_contributor",
            updated_at: "2026-05-09T00:00:00.000Z",
          }]];
        }
        return undefined;
      },
    ]);
    const rows = await getRewardLeaderboard(pool as any, "tenant-a", 10);
    expect(rows[0]).toMatchObject({ rank: 1, total_points: 120, level_code: "active_contributor" });
    expect(rows[0]).toHaveProperty("user_ref");
    expect(rows[0]).not.toHaveProperty("user_id");
    expect(rows[0]).not.toHaveProperty("tenant_id");
    expect(rows[0]).not.toHaveProperty("referral_code");
  });

  it("sanitizes public share-card responses", () => {
    const publicCard = publicShareCard({
      tenant_id: "tenant-a",
      user_id: "user-a",
      referral_code: "IBTSECRET",
      metadata: { admin_note: "private" },
      short_code: "SC123",
      card_type: "level_up",
      title: "Great work",
      body: "Public body",
      clicks: 7,
      conversions: 1,
      created_at: "2026-05-09T00:00:00.000Z",
    });
    expect(publicCard).toEqual({
      short_code: "SC123",
      card_type: "level_up",
      title: "Great work",
      body: "Public body",
      clicks: 7,
      conversions: 1,
      created_at: "2026-05-09T00:00:00.000Z",
    });
  });

  it("builds deterministic click fingerprints without storing raw IP/user-agent", () => {
    const first = buildRewardClickFingerprint({ tenant_id: "tenant-a", card_id: "card-1", short_code: "SC1", ip: "192.0.2.1", user_agent: "agent" });
    const second = buildRewardClickFingerprint({ tenant_id: "tenant-a", card_id: "card-1", short_code: "SC1", ip: "192.0.2.1", user_agent: "agent" });
    const other = buildRewardClickFingerprint({ tenant_id: "tenant-a", card_id: "card-1", short_code: "SC1", ip: "192.0.2.2", user_agent: "agent" });
    expect(first).toHaveLength(64);
    expect(first).toBe(second);
    expect(first).not.toBe(other);
  });

  it("does not award duplicate share-card click rewards for the same fingerprint/day", async () => {
    const pool = makeRewardsPool([
      (sql) => {
        if (sql.includes("FROM reward_share_cards") && sql.includes("short_code")) {
          return [[{
            id: "card-1",
            tenant_id: "tenant-a",
            user_id: "user-a",
            short_code: "SC123",
            card_type: "level_up",
            title: "Public",
            body: "Card",
            referral_code: "IBTSECRET",
            metadata: JSON.stringify({ private: true }),
            clicks: 3,
            conversions: 0,
            created_at: "2026-05-09T00:00:00.000Z",
          }]];
        }
        if (sql.startsWith("INSERT IGNORE INTO reward_click_fingerprints")) return [{ affectedRows: 0 }];
        return undefined;
      },
    ]);
    const card = await recordShareCardClick(pool as any, "SC123", {
      tenant_id: "tenant-a",
      ip: "192.0.2.1",
      user_agent: "agent",
      clicked_at: "2026-05-09T12:00:00.000Z",
    });
    expect(card).toMatchObject({ short_code: "SC123", clicks: 4 });
    expect(card).not.toHaveProperty("tenant_id");
    expect(card).not.toHaveProperty("user_id");
    expect(card).not.toHaveProperty("referral_code");
    expect(card).not.toHaveProperty("metadata");
    expect(pool.calls.some((call) => call.sql.startsWith("INSERT INTO reward_events"))).toBe(false);
  });
});
