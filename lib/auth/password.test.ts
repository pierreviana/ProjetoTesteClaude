import { describe, expect, it } from "vitest";
import { DEFAULT_SCRYPT_PARAMS, hashPassword, verifyAgainstDummy, verifyPassword } from "./password";

// Cheap parameters keep most tests fast; one test exercises the real defaults.
const FAST = { N: 2 ** 10, r: 8, p: 1 };

describe("hashPassword / verifyPassword", () => {
  it("never stores the plaintext and uses a random salt", async () => {
    const a = await hashPassword("correct horse", FAST);
    const b = await hashPassword("correct horse", FAST);
    expect(a).not.toContain("correct horse");
    expect(a).toMatch(/^scrypt\$1024\$8\$1\$[A-Za-z0-9+/=]+\$[A-Za-z0-9+/=]+$/);
    expect(a).not.toBe(b);
  });

  it("verifies the right password and rejects a wrong one", async () => {
    const hash = await hashPassword("correct horse", FAST);
    expect(await verifyPassword("correct horse", hash)).toBe(true);
    expect(await verifyPassword("correct horsE", hash)).toBe(false);
    expect(await verifyPassword("", hash)).toBe(false);
  });

  it("treats Unicode-equivalent passwords as equal (NFKC)", async () => {
    const hash = await hashPassword("café", FAST); // precomposed é
    expect(await verifyPassword("café", hash)).toBe(true); // e + combining accent
  });

  it("returns false for malformed or tampered hashes instead of throwing", async () => {
    const hash = await hashPassword("secret123", FAST);
    for (const bad of ["", "plain", "bcrypt$x", hash.replace("scrypt", "md5"), hash.slice(0, -4), "scrypt$0$8$1$a$b"]) {
      expect(await verifyPassword("secret123", bad)).toBe(false);
    }
  });

  it("rejects passwords over 128 characters", async () => {
    await expect(hashPassword("a".repeat(129), FAST)).rejects.toThrow();
    expect(await verifyPassword("a".repeat(129), await hashPassword("x".repeat(8), FAST))).toBe(false);
  });

  it("works with the production parameters (N=2^17)", async () => {
    const hash = await hashPassword("production-params", DEFAULT_SCRYPT_PARAMS);
    expect(hash.startsWith("scrypt$131072$8$1$")).toBe(true);
    expect(await verifyPassword("production-params", hash)).toBe(true);
  });

  it("verifyAgainstDummy always returns false", async () => {
    expect(await verifyAgainstDummy("anything")).toBe(false);
  });
});
