import { describe, expect, it } from "vitest";
import { formatLastLogin } from "./format";

describe("formatLastLogin", () => {
  it("formats in São Paulo time regardless of the server time zone", () => {
    // 2026-11-27 13:05 UTC = 10:05 in São Paulo (UTC-3)
    expect(formatLastLogin(new Date("2026-11-27T13:05:00Z"))).toBe("27/11/2026, 10:05");
  });

  it("shows 'Nunca' for users who never logged in", () => {
    expect(formatLastLogin(null)).toBe("Nunca");
  });
});
