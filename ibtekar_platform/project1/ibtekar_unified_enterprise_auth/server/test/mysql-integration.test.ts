import { describe, expect, it } from "vitest";
const runMysql = process.env.RUN_MYSQL_INTEGRATION === "true" && Boolean(process.env.TEST_MYSQL_DATABASE_URL);
const maybeDescribe = runMysql ? describe : describe.skip;

async function withPool<T>(fn: (pool: any) => Promise<T>) {
  const mysql = await import("mysql2/promise");
  const pool = mysql.createPool(String(process.env.TEST_MYSQL_DATABASE_URL));
  try {
    return await fn(pool);
  } finally {
    await pool.end();
  }
}

maybeDescribe("MySQL integration readiness checks", () => {
  it("has tenant-scoped app_records queries available", async () => {
    await withPool(async (pool) => {
      const [rows] = await pool.execute("SHOW COLUMNS FROM app_records LIKE 'tenant_id'");
      expect(Array.isArray(rows)).toBe(true);
      expect((rows as any[]).length).toBeGreaterThan(0);
    });
  });

  it("has tenant-scoped reward idempotency index", async () => {
    await withPool(async (pool) => {
      const [rows] = await pool.execute(
        "SELECT 1 FROM information_schema.STATISTICS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'reward_events' AND INDEX_NAME = 'ux_reward_idempotency_tenant' LIMIT 1",
      );
      expect((rows as any[]).length).toBe(1);
    });
  });

  it("has share-card fingerprint table for click abuse controls", async () => {
    await withPool(async (pool) => {
      const [rows] = await pool.execute("SHOW TABLES LIKE 'reward_click_fingerprints'");
      expect((rows as any[]).length).toBe(1);
    });
  });

  it("has password reset token hashing columns", async () => {
    await withPool(async (pool) => {
      const [rows] = await pool.execute("SHOW COLUMNS FROM password_reset_tokens LIKE 'token_hash'");
      expect((rows as any[]).length).toBe(1);
    });
  });
});
