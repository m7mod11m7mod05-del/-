import { describe, expect, it } from "vitest";
import { registerGrowthRoutes, hasGrowthServiceKey } from "../growth/routes.js";

type Next = (error?: unknown) => void | Promise<void>;
type Handler = (req: any, res: any, next: Next) => void | Promise<void>;

function buildGrowthRouteHarness() {
  const routes = new Map<string, Handler[]>();
  const app = {
    get(path: string, ...handlers: Handler[]) { routes.set(`GET ${path}`, handlers); },
    post(path: string, ...handlers: Handler[]) { routes.set(`POST ${path}`, handlers); },
    put(path: string, ...handlers: Handler[]) { routes.set(`PUT ${path}`, handlers); },
    patch(path: string, ...handlers: Handler[]) { routes.set(`PATCH ${path}`, handlers); },
  };
  const pool = {
    calls: [] as Array<{ sql: string; params?: unknown }>,
    async execute(sql: string, params?: unknown) {
      this.calls.push({ sql, params });
      return [[], []];
    },
  };
  const tenant = { id: "tenant_1", slug: "main", plan_code: "enterprise" };
  registerGrowthRoutes(app as any, {
    pool: pool as any,
    optionalAuth: (req: any, _res: any, next: Next) => { req.tenant = tenant; return next(); },
    requireAuth: (req: any, _res: any, next: Next) => {
      req.tenant = tenant;
      req.user = { id: "manager_1", email: "manager@example.com" };
      req.membership = { role: "manager" };
      return next();
    },
    requireFeatureEnabled: () => (_req: any, _res: any, next: Next) => next(),
    isAdmin: async () => false,
  });
  return { routes, pool, tenant };
}

async function runHandlers(handlers: Handler[], reqOverrides: Record<string, any> = {}) {
  const req: any = {
    headers: {},
    query: {},
    body: {},
    params: {},
    ip: "127.0.0.1",
    originalUrl: "/growth/referrals/track",
    protocol: "https",
    ...reqOverrides,
  };
  let statusCode = 200;
  let body: any = undefined;
  const res = {
    status(code: number) { statusCode = code; return res; },
    json(payload: any) { body = payload; return res; },
  };
  let index = 0;
  async function next(error?: unknown): Promise<void> {
    if (error) throw error;
    const handler = handlers[index++];
    if (!handler) return;
    await handler(req, res, next);
  }
  await next();
  return { statusCode, body, req };
}

describe("growth referral route security", () => {
  it("rejects high-value referral conversion events on the public tracking route before any DB write", async () => {
    const { routes, pool } = buildGrowthRouteHarness();
    const handlers = routes.get("POST /growth/referrals/track");
    expect(handlers).toBeTruthy();

    const result = await runHandlers(handlers!, {
      body: { tenant_id: "tenant_1", event_type: "deal_won", referrer_user_id: "attacker_target" },
    });

    expect(result.statusCode).toBe(400);
    expect(result.body.error).toBe("untrusted_referral_event");
    expect(result.body.allowed_events).toEqual(["impression", "click", "visit"]);
    expect(pool.calls).toHaveLength(0);
  });

  it("requires an idempotency key for trusted referral conversion events", async () => {
    const { routes, pool } = buildGrowthRouteHarness();
    const handlers = routes.get("POST /growth/referrals/conversions");
    expect(handlers).toBeTruthy();

    const result = await runHandlers(handlers!, {
      body: { event_type: "qualified_lead", referrer_user_id: "user_1", approved: true },
    });

    expect(result.statusCode).toBe(400);
    expect(result.body.error).toBe("idempotency_key is required for trusted referral conversions");
    expect(pool.calls).toHaveLength(0);
  });

  it("queues trusted conversions for review instead of granting rewards directly", async () => {
    const { routes, pool } = buildGrowthRouteHarness();
    const handlers = routes.get("POST /growth/referrals/conversions");
    expect(handlers).toBeTruthy();

    const result = await runHandlers(handlers!, {
      headers: { "idempotency-key": "lead-123" },
      body: { event_type: "qualified_lead", referrer_user_id: "user_1", approved: true },
    });

    expect(result.statusCode).toBe(202);
    expect(result.body.requires_approval).toBe(true);
    expect(pool.calls.some((call) => call.sql.includes("growth_referral_conversion_reviews"))).toBe(true);
    expect(pool.calls.some((call) => call.sql.includes("reward_events"))).toBe(false);
    expect(pool.calls.some((call) => call.sql.trim().startsWith("INSERT INTO growth_referral_attribution_events"))).toBe(false);
  });

  it("accepts only configured long growth service keys", () => {
    const previous = process.env.GROWTH_SERVICE_API_KEY;
    process.env.GROWTH_SERVICE_API_KEY = "gsk_test_123456789012345678901234567890";
    try {
      expect(hasGrowthServiceKey({ headers: { "x-growth-service-key": process.env.GROWTH_SERVICE_API_KEY } } as any)).toBe(true);
      expect(hasGrowthServiceKey({ headers: { "x-growth-service-key": "short" } } as any)).toBe(false);
    } finally {
      if (previous === undefined) delete process.env.GROWTH_SERVICE_API_KEY;
      else process.env.GROWTH_SERVICE_API_KEY = previous;
    }
  });
});
