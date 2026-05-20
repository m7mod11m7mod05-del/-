import { describe, expect, it } from "vitest";
import { canSelect, normalizeRecord, rowBelongsToTenant } from "../../server/security/policy-engine.js";
import { slugifyTenant } from "../../server/security/tenant.js";

const tenantA = { id: "tenant-a" };
const tenantB = { id: "tenant-b" };
const user = { id: "user-1", email: "user@example.com" };

function poolWithNoRoles() {
  return {
    async execute(sql: string) {
      if (sql.includes("table_name = 'user_roles'")) return [[]];
      if (sql.includes("table_name = 'conversation_participants'")) return [[]];
      if (sql.includes("table_name = 'startup_team_members'")) return [[]];
      if (sql.includes("table_name = 'sector_admins'")) return [[]];
      if (sql.includes("FROM app_records")) return [[]];
      return [[]];
    },
  };
}

describe("SaaS tenant data isolation", () => {
  it("normalizes inserted rows with the active tenant id", () => {
    const row = normalizeRecord("projects", { title: "Tenant project" }, user, tenantA);
    expect(row).toMatchObject({ tenant_id: "tenant-a", author_id: "user-1" });
  });

  it("blocks public reads across tenant boundaries before table policies", async () => {
    const pool = poolWithNoRoles();
    const allowedInSameTenant = await canSelect(pool as any, null, "projects", { id: "p1", tenant_id: "tenant-a" }, tenantA);
    const blockedFromOtherTenant = await canSelect(pool as any, null, "projects", { id: "p1", tenant_id: "tenant-b" }, tenantA);
    expect(allowedInSameTenant).toBe(true);
    expect(blockedFromOtherTenant).toBe(false);
  });

  it("treats legacy rows without tenant_id as visible only after migration/default assignment", () => {
    expect(rowBelongsToTenant({ id: "legacy" }, tenantA)).toBe(true);
    expect(rowBelongsToTenant({ id: "scoped", tenant_id: "tenant-b" }, tenantA)).toBe(false);
  });

  it("creates stable URL-safe tenant slugs", () => {
    expect(slugifyTenant(" Ahmed Workspace!! ")).toBe("ahmed-workspace");
  });
});
