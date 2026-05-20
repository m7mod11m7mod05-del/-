import { describe, expect, it } from "vitest";
import {
  adminOnlyTables,
  authOnlyTables,
  assertActionAllowed,
  canSelect,
  maskSensitiveRow,
} from "../../server/security/policy-engine.js";

const user = { id: "user-1", email: "user@example.com" };
const otherUser = { id: "user-2", email: "other@example.com" };

function poolWithRoles(adminUserId?: string) {
  return {
    async execute(sql: string, params: any = {}) {
      if (sql.includes("table_name = 'user_roles'")) {
        return [adminUserId && params.userId === adminUserId && params.role === "admin" ? [{ ok: 1 }] : []];
      }
      if (sql.includes("table_name = 'conversation_participants'")) return [[]];
      if (sql.includes("table_name = 'startup_team_members'")) return [[]];
      if (sql.includes("table_name = 'sector_admins'")) return [[]];
      if (sql.includes("FROM app_records")) return [[]];
      return [[]];
    },
  };
}

describe("API authorization policies for sensitive tables", () => {
  it("denies anonymous reads for every auth-only table", async () => {
    const pool = poolWithRoles();
    for (const table of authOnlyTables) {
      const allowed = await canSelect(pool as any, null, table, { id: "row-1", user_id: user.id });
      expect(allowed, `${table} should not be anonymous-readable`).toBe(false);
    }
  });

  it("denies non-admin access to admin-only tables and masks provider keys", async () => {
    const pool = poolWithRoles();
    for (const table of adminOnlyTables) {
      await expect(assertActionAllowed(pool as any, user, table, "insert", null, { id: "row-1" })).rejects.toThrow(/Forbidden/);
      const allowed = await canSelect(pool as any, user, table, { id: "row-1", api_key: "secret-key-1234" });
      expect(allowed, `${table} should be admin-only`).toBe(false);
    }
    expect(maskSensitiveRow("ai_provider_settings", { api_key: "secret-key-1234" })).toMatchObject({ api_key: "********1234", has_api_key: true });
  });

  it("allows admins to manage roles and denies regular users", async () => {
    const regularPool = poolWithRoles();
    const adminPool = poolWithRoles(user.id);
    const roleRow = { id: "role-1", user_id: otherUser.id, role: "admin" };

    await expect(assertActionAllowed(regularPool as any, user, "user_roles", "insert", null, roleRow)).rejects.toThrow(/Forbidden/);
    await expect(assertActionAllowed(adminPool as any, user, "user_roles", "insert", null, roleRow)).resolves.toBeUndefined();
    await expect(assertActionAllowed(adminPool as any, user, "user_roles", "delete", roleRow, null)).resolves.toBeUndefined();
  });

  it("prevents cross-user updates on owner-scoped sensitive rows", async () => {
    const pool = poolWithRoles();
    await expect(assertActionAllowed(pool as any, user, "notifications", "update", { id: "n1", user_id: otherUser.id }, { id: "n1", user_id: otherUser.id, read: true })).rejects.toThrow(/Forbidden/);
    await expect(assertActionAllowed(pool as any, user, "messages", "insert", null, { id: "m1", sender_id: otherUser.id, conversation_id: "c1" })).rejects.toThrow(/Forbidden/);
    await expect(assertActionAllowed(pool as any, user, "startup_projects", "update", { id: "sp1", owner_id: otherUser.id }, { id: "sp1", owner_id: otherUser.id, title: "x" })).rejects.toThrow(/Forbidden/);
  });
});
