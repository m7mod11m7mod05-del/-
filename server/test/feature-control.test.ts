import { afterEach, describe, expect, it } from "vitest";
import {
  DEFAULT_PLAN_FEATURES,
  FEATURE_CATALOG,
  evaluateFeature,
  featureForTable,
} from "../security/feature-control.js";

type Row = Record<string, any>;

type FeaturePoolOptions = {
  planCode?: string;
  tenantOverrides?: Record<string, Row>;
  userOverrides?: Record<string, Row>;
};

function normalizeSql(sql: string) {
  return String(sql).replace(/\s+/g, " ").trim();
}

function makeFeaturePool(options: FeaturePoolOptions = {}) {
  const catalog = new Map(FEATURE_CATALOG.map((feature) => [feature.key, {
    feature_key: feature.key,
    name: feature.name,
    description: feature.description || "",
    category: feature.category || "platform",
    default_enabled: Boolean(feature.default_enabled),
    default_config: JSON.stringify(feature.default_config || {}),
    status: feature.status || "active",
  }]));

  const entitlements = new Map<string, Row>();
  for (const [planCode, enabledKeys] of Object.entries(DEFAULT_PLAN_FEATURES)) {
    const enabled = new Set(enabledKeys);
    for (const feature of FEATURE_CATALOG) {
      entitlements.set(`${planCode}:${feature.key}`, {
        plan_code: planCode,
        feature_key: feature.key,
        enabled: enabled.has(feature.key),
        config: "{}",
        limits: "{}",
      });
    }
  }

  return {
    async execute(sql: string, params: Record<string, any> = {}) {
      const text = normalizeSql(sql);
      if (text.startsWith("CREATE TABLE") || text.startsWith("INSERT INTO feature_catalog") || text.startsWith("INSERT IGNORE INTO saas_plan_feature_entitlements")) return [{ affectedRows: 1 }];
      if (text.includes("FROM feature_catalog WHERE feature_key")) return [[catalog.get(params.featureKey)].filter(Boolean)];
      if (text.includes("FROM feature_catalog") && text.includes("ORDER BY")) return [[...catalog.values()]];
      if (text.includes("FROM saas_tenants WHERE id")) return [[{ plan_code: options.planCode || "free" }]];
      if (text.includes("FROM saas_plan_feature_entitlements WHERE plan_code")) return [[entitlements.get(`${params.planCode}:${params.featureKey}`)].filter(Boolean)];
      if (text.includes("FROM tenant_feature_overrides")) return [[options.tenantOverrides?.[params.featureKey]].filter(Boolean)];
      if (text.includes("FROM user_feature_overrides")) return [[options.userOverrides?.[params.featureKey]].filter(Boolean)];
      return [[]];
    },
  };
}

afterEach(() => {
  delete process.env.FEATURE_FORCE_DISABLED;
  delete process.env.FEATURE_FORCE_ENABLED;
  delete process.env.ENABLE_PUBLIC_PROJECT_PAGES;
  delete process.env.ENABLE_VIRAL_SHARING;
  delete process.env.REWARDS_ENABLED;
});

describe("advanced feature control", () => {
  it("enables and disables features by plan entitlement", async () => {
    const business = await evaluateFeature(makeFeaturePool({ planCode: "business" }) as any, {
      featureKey: "api",
      tenant: { id: "tenant-a", plan_code: "business" },
    });
    const team = await evaluateFeature(makeFeaturePool({ planCode: "team" }) as any, {
      featureKey: "api",
      tenant: { id: "tenant-b", plan_code: "team" },
    });

    expect(business.enabled).toBe(true);
    expect(business.source).toBe("plan_entitlement");
    expect(team.enabled).toBe(false);
  });

  it("allows a tenant override to enable a feature outside the base plan", async () => {
    const decision = await evaluateFeature(makeFeaturePool({
      planCode: "free",
      tenantOverrides: {
        sso: { feature_key: "sso", enabled: true, config: "{}", limits: "{}", rollout: "{}", reason: "enterprise_trial" },
      },
    }) as any, {
      featureKey: "sso",
      tenant: { id: "tenant-a", plan_code: "free" },
    });

    expect(decision.enabled).toBe(true);
    expect(decision.source).toBe("tenant_override");
    expect(decision.reason).toBe("enterprise_trial");
  });

  it("lets a user override win after a tenant override", async () => {
    const decision = await evaluateFeature(makeFeaturePool({
      planCode: "enterprise",
      tenantOverrides: {
        ai_assistant: { feature_key: "ai_assistant", enabled: true, config: "{}", limits: "{}", rollout: "{}", reason: "tenant_enabled" },
      },
      userOverrides: {
        ai_assistant: { feature_key: "ai_assistant", enabled: false, config: "{}", limits: "{}", rollout: "{}", reason: "beta_excluded" },
      },
    }) as any, {
      featureKey: "ai_assistant",
      tenant: { id: "tenant-a", plan_code: "enterprise" },
      user: { id: "user-a" },
    });

    expect(decision.enabled).toBe(false);
    expect(decision.source).toBe("user_override");
    expect(decision.reason).toBe("beta_excluded");
  });

  it("uses FEATURE_FORCE_DISABLED as the highest-priority kill switch", async () => {
    process.env.FEATURE_FORCE_DISABLED = "api";
    const decision = await evaluateFeature(makeFeaturePool({ planCode: "business" }) as any, {
      featureKey: "api",
      tenant: { id: "tenant-a", plan_code: "business" },
    });

    expect(decision.enabled).toBe(false);
    expect(decision.source).toBe("environment_disabled");
  });

  it("maps protected data tables to feature keys", () => {
    expect(featureForTable("crowdfunding_campaigns")).toBe("crowdfunding");
    expect(featureForTable("marketplace_services")).toBe("marketplace");
    expect(featureForTable("profiles")).toBeNull();
  });
});
