import { describe, expect, it } from "vitest";
import {
  buildChannelShareUrls,
  buildReferralConversionIdempotencyKey,
  buildReferralUrl,
  isPublicReferralAttributionEvent,
  isTrustedReferralConversionEvent,
  REFERRAL_CONVERSION_EVENTS,
} from "../growth/growth-engine.js";
import { hasGrowthServiceKey, safeTokenEqual } from "../growth/routes.js";

describe("growth referral and ABM helpers", () => {
  it("builds referral links with short-code and UTM campaign attribution", () => {
    const url = buildReferralUrl({
      referral_code: "ABC123",
      short_code: "lnk_123",
      target_path: "/project/p1?tab=overview",
      utm_source: "linkedin",
      utm_medium: "member_share",
      utm_campaign: "investor_abm",
      utm_content: "deck",
    }, "https://ibtekar.example");

    expect(url).toBe("https://ibtekar.example/project/p1?tab=overview&ref=ABC123&rl=lnk_123&utm_source=linkedin&utm_medium=member_share&utm_campaign=investor_abm&utm_content=deck");
  });

  it("generates channel-specific share URLs around the same attributable link", () => {
    const links = buildChannelShareUrls("https://ibtekar.example/?ref=ABC123", "انضم إلى ابتكار");
    expect(links.copy_link).toContain("ref=ABC123");
    expect(links.whatsapp).toContain("wa.me");
    expect(links.linkedin).toContain("linkedin.com");
    expect(links.email).toContain("mailto:");
  });

  it("treats quality and revenue milestones as conversions, not raw visits", () => {
    expect(REFERRAL_CONVERSION_EVENTS.has("visit")).toBe(false);
    expect(REFERRAL_CONVERSION_EVENTS.has("qualified_lead")).toBe(true);
    expect(REFERRAL_CONVERSION_EVENTS.has("deal_won")).toBe(true);
  });

  it("keeps the public referral tracking route limited to low-trust telemetry", () => {
    expect(isPublicReferralAttributionEvent("impression")).toBe(true);
    expect(isPublicReferralAttributionEvent("click")).toBe(true);
    expect(isPublicReferralAttributionEvent("visit")).toBe(true);
    expect(isPublicReferralAttributionEvent("qualified_lead")).toBe(false);
    expect(isPublicReferralAttributionEvent("partner_interest")).toBe(false);
    expect(isPublicReferralAttributionEvent("deal_won")).toBe(false);
  });

  it("recognizes trusted conversion milestones separately from public telemetry", () => {
    expect(isTrustedReferralConversionEvent("qualified_lead")).toBe(true);
    expect(isTrustedReferralConversionEvent("partner_interest")).toBe(true);
    expect(isTrustedReferralConversionEvent("deal_won")).toBe(true);
    expect(isTrustedReferralConversionEvent("visit")).toBe(false);
  });

  it("requires or derives deterministic idempotency keys for trusted conversions", () => {
    expect(buildReferralConversionIdempotencyKey({ idempotency_key: "manual-key" })).toBe("manual-key");
    expect(buildReferralConversionIdempotencyKey({ event_type: "deal_won", external_source: "abm", external_source_id: "deal-1" })).toBe("abm:deal_won:deal-1");
    expect(buildReferralConversionIdempotencyKey({ event_type: "deal_won" })).toBe("");
  });

  it("compares service keys without accepting empty or different tokens", () => {
    expect(safeTokenEqual("same", "same")).toBe(true);
    expect(safeTokenEqual("", "")).toBe(false);
    expect(safeTokenEqual("same", "different")).toBe(false);
  });

  it("accepts configured growth service keys only through trusted headers", () => {
    const previous = process.env.GROWTH_INTERNAL_SERVICE_KEY;
    process.env.GROWTH_INTERNAL_SERVICE_KEY = "a".repeat(32);
    expect(hasGrowthServiceKey({ headers: { "x-growth-service-key": "a".repeat(32) } } as any)).toBe(true);
    expect(hasGrowthServiceKey({ headers: { "x-growth-service-key": "b".repeat(32) } } as any)).toBe(false);
    process.env.GROWTH_INTERNAL_SERVICE_KEY = previous;
  });
});
