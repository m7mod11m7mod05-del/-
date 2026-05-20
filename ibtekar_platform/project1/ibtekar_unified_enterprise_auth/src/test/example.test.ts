import { describe, it, expect } from "vitest";
import { sanitizeText, isUuid } from "@/lib/validation";

describe("sanitizeText", () => {
  it("trims whitespace", () => {
    expect(sanitizeText("  hello  ")).toBe("hello");
  });

  it("collapses multiple spaces", () => {
    expect(sanitizeText("hello   world")).toBe("hello world");
  });

  it("removes control characters", () => {
    expect(sanitizeText("hello\u0000world")).toBe("hello world");
  });

  it("truncates to maxLength", () => {
    const long = "a".repeat(2000);
    expect(sanitizeText(long, 100)).toHaveLength(100);
  });

  it("uses default maxLength of 1000", () => {
    const long = "a".repeat(1500);
    expect(sanitizeText(long)).toHaveLength(1000);
  });

  it("returns empty string for whitespace-only input", () => {
    expect(sanitizeText("   ")).toBe("");
  });
});

describe("isUuid", () => {
  it("accepts valid v4 UUID", () => {
    expect(isUuid("550e8400-e29b-41d4-a716-446655440000")).toBe(true);
  });

  it("rejects empty string", () => {
    expect(isUuid("")).toBe(false);
  });

  it("rejects malformed UUID", () => {
    expect(isUuid("not-a-uuid")).toBe(false);
  });

  it("rejects UUID with wrong segment lengths", () => {
    expect(isUuid("550e8400-e29b-41d4-a716-44665544000")).toBe(false);
  });

  it("accepts uppercase UUID", () => {
    expect(isUuid("550E8400-E29B-41D4-A716-446655440000")).toBe(true);
  });
});
