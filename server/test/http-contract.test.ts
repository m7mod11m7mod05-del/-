import { describe, expect, it } from "vitest";

const runHttp = process.env.RUN_HTTP_CONTRACT === "true" && Boolean(process.env.TEST_HTTP_BASE_URL);
const maybeDescribe = runHttp ? describe : describe.skip;
const baseUrl = String(process.env.TEST_HTTP_BASE_URL || "").replace(/\/$/, "");

async function request(path: string, init: RequestInit = {}) {
  const response = await fetch(`${baseUrl}${path}`, init);
  const text = await response.text();
  const body = text ? JSON.parse(text) : null;
  return { response, body };
}

maybeDescribe("HTTP contract tests for production readiness", () => {
  it("serves health with SaaS and rewards status", async () => {
    const { response, body } = await request("/health");
    expect(response.ok).toBe(true);
    expect(body).toMatchObject({ ok: true, database: "mysql", saas: "enabled" });
  });

  it("keeps password reset enumeration-safe", async () => {
    const { response, body } = await request("/auth/reset-password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "missing@example.invalid" }),
    });
    expect(response.status).toBe(202);
    expect(body).toMatchObject({ ok: true });
  });

  it("keeps public project reads tenant-scoped", async () => {
    const { response, body } = await request("/functions/public-api/projects", { headers: { "x-tenant-id": "tenant-a" } });
    expect(response.ok).toBe(true);
    expect(Array.isArray(body.data)).toBe(true);
    expect(body.data.every((row: any) => !row.tenant_id || row.tenant_id === "tenant-a")).toBe(true);
  });

  it("returns sanitized rewards leaderboard rows", async () => {
    const { response, body } = await request("/rewards/leaderboard", { headers: { "x-tenant-id": "tenant-a" } });
    expect(response.ok).toBe(true);
    expect(Array.isArray(body.data)).toBe(true);
    for (const row of body.data) {
      expect(row).not.toHaveProperty("user_id");
      expect(row).not.toHaveProperty("referral_code");
      expect(row).not.toHaveProperty("tenant_id");
    }
  });

  it("does not expose private fields on public share cards", async () => {
    const shortCode = process.env.TEST_SHARE_CARD_CODE;
    if (!shortCode) return;
    const { response, body } = await request(`/rewards/share-cards/${encodeURIComponent(shortCode)}`, { headers: { "x-tenant-id": "tenant-a" } });
    expect(response.ok).toBe(true);
    expect(body.data).not.toHaveProperty("user_id");
    expect(body.data).not.toHaveProperty("metadata");
    expect(body.data).not.toHaveProperty("referral_code");
  });
});
