import { describe, expect, it } from "vitest";
import { checkPayments, remainingCents } from "./payments";
import { finalizePaymentsSchema } from "./payments-schema";

const cash = (cents: number) => ({ kind: "DINHEIRO" as const, amountCents: BigInt(cents) });
const credit = (cents: number) => ({ kind: "CREDITO" as const, amountCents: BigInt(cents) });
const pix = (cents: number) => ({ kind: "PIX" as const, amountCents: BigInt(cents) });

describe("checkPayments (business-rules.md → Payment methods)", () => {
  it("all cash: the excess is the change", () => {
    expect(checkPayments(3750n, [cash(5000)])).toEqual({ ok: true, paidCents: 5000n, changeCents: 1250n });
    expect(checkPayments(3750n, [cash(3750)])).toEqual({ ok: true, paidCents: 3750n, changeCents: 0n });
  });

  it("mixed: part on card, the rest in cash with change", () => {
    expect(checkPayments(10000n, [credit(6000), cash(5000)])).toEqual({ ok: true, paidCents: 11000n, changeCents: 1000n });
    expect(checkPayments(10000n, [pix(2500), credit(7500)])).toEqual({ ok: true, paidCents: 10000n, changeCents: 0n });
  });

  it("card/Pix can never exceed what is due", () => {
    expect(checkPayments(10000n, [credit(10001)])).toEqual({ ok: false, error: "payment_noncash_over" });
    expect(checkPayments(10000n, [credit(6000), pix(5000)])).toEqual({ ok: false, error: "payment_noncash_over" });
  });

  it("must cover the total; needs at least one payment", () => {
    expect(checkPayments(10000n, [cash(9999)])).toEqual({ ok: false, error: "payment_short" });
    expect(checkPayments(10000n, [])).toEqual({ ok: false, error: "payment_required" });
    expect(checkPayments(100n, Array.from({ length: 11 }, () => cash(10)))).toEqual({ ok: false, error: "payment_too_many" });
  });

  it("remaining never goes negative", () => {
    expect(remainingCents(10000n, [credit(6000)])).toBe(4000n);
    expect(remainingCents(10000n, [cash(20000)])).toBe(0n);
  });
});

describe("finalizePaymentsSchema", () => {
  it("parses masked amounts to cents and rejects zero/invalid", () => {
    const ok = finalizePaymentsSchema.parse([{ methodId: "cpm00000000000000000000001", amount: "1.234,56" }]);
    expect(ok[0]!.amount).toBe(123456n);
    expect(finalizePaymentsSchema.safeParse([{ methodId: "cpm00000000000000000000001", amount: "0,00" }]).success).toBe(false);
    expect(finalizePaymentsSchema.safeParse([{ methodId: "x", amount: "1,00" }]).success).toBe(false);
    expect(finalizePaymentsSchema.safeParse([]).success).toBe(false);
  });
});
