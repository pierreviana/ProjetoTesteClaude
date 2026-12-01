import { describe, expect, it } from "vitest";
import {
  createCustomerSchema,
  customerFormToObject,
  customerIdSchema,
  toFieldErrors,
} from "./schema";

const valid = { name: "Maria Silva", email: "maria@example.com", phone: "", active: true };

function errorsFor(input: Record<string, unknown>): Record<string, string[]> {
  const result = createCustomerSchema.safeParse(input);
  if (result.success) throw new Error("expected validation to fail");
  return toFieldErrors(result.error);
}

describe("customer schema — name", () => {
  it("trims surrounding whitespace and stores uppercase (accents kept)", () => {
    const data = createCustomerSchema.parse({ ...valid, name: "   Maria Conceição  " });
    expect(data.name).toBe("MARIA CONCEIÇÃO");
  });

  it("accepts 2 and 120 characters (limits)", () => {
    expect(createCustomerSchema.safeParse({ ...valid, name: "Jo" }).success).toBe(true);
    expect(createCustomerSchema.safeParse({ ...valid, name: "a".repeat(120) }).success).toBe(true);
  });

  it("rejects 1 character and 121 characters", () => {
    expect(errorsFor({ ...valid, name: "J" }).name).toBeDefined();
    expect(errorsFor({ ...valid, name: "a".repeat(121) }).name).toBeDefined();
  });

  it("counts length after trimming", () => {
    expect(errorsFor({ ...valid, name: "  J  " }).name).toBeDefined();
  });

  it("is required", () => {
    expect(errorsFor({ ...valid, name: undefined }).name).toBeDefined();
    expect(errorsFor({ ...valid, name: "" }).name).toBeDefined();
  });
});

describe("customer schema — email", () => {
  it("is trimmed and stored lowercase", () => {
    const data = createCustomerSchema.parse({ ...valid, email: "  Maria.Silva@Example.COM " });
    expect(data.email).toBe("maria.silva@example.com");
  });

  it("rejects invalid formats", () => {
    for (const email of ["maria", "maria@", "@example.com", "maria @example.com"]) {
      expect(errorsFor({ ...valid, email }).email, email).toBeDefined();
    }
  });

  it("is required", () => {
    expect(errorsFor({ ...valid, email: undefined }).email).toBeDefined();
    expect(errorsFor({ ...valid, email: "   " }).email).toEqual(["Informe o e-mail"]);
  });
});

describe("customer schema — phone", () => {
  it("is optional: empty, whitespace, missing or null become null", () => {
    for (const phone of ["", "   ", undefined, null]) {
      expect(createCustomerSchema.parse({ ...valid, phone }).phone).toBeNull();
    }
  });

  it("keeps only digits from formatted input", () => {
    expect(createCustomerSchema.parse({ ...valid, phone: "(11) 98765-4321" }).phone).toBe(
      "11987654321",
    );
    expect(createCustomerSchema.parse({ ...valid, phone: "11 3456.7890" }).phone).toBe(
      "1134567890",
    );
  });

  it("accepts 10 and 11 digits", () => {
    expect(createCustomerSchema.parse({ ...valid, phone: "1134567890" }).phone).toBe("1134567890");
    expect(createCustomerSchema.parse({ ...valid, phone: "11987654321" }).phone).toBe(
      "11987654321",
    );
  });

  it("rejects 9 and 12 digits", () => {
    expect(errorsFor({ ...valid, phone: "123456789" }).phone).toEqual([
      "O telefone deve ter 10 ou 11 dígitos",
    ]);
    expect(errorsFor({ ...valid, phone: "119876543210" }).phone).toBeDefined();
  });

  it("rejects letters instead of silently stripping them", () => {
    expect(errorsFor({ ...valid, phone: "11abc987654321" }).phone).toEqual([
      "O telefone deve conter apenas números",
    ]);
  });
});

describe("customer schema — active", () => {
  it("defaults to true", () => {
    const withoutActive = { name: valid.name, email: valid.email, phone: valid.phone };
    expect(createCustomerSchema.parse(withoutActive).active).toBe(true);
  });

  it("rejects non-boolean values", () => {
    expect(errorsFor({ ...valid, active: "yes" }).active).toBeDefined();
  });
});

describe("customer schema — unknown fields", () => {
  it("drops fields that are not part of the model (e.g. forged id)", () => {
    const data = createCustomerSchema.parse({ ...valid, id: "forged", createdAt: "x" });
    expect(data).not.toHaveProperty("id");
    expect(data).not.toHaveProperty("createdAt");
  });
});

describe("customerFormToObject", () => {
  it("maps checked checkbox to active=true", () => {
    const form = new FormData();
    form.set("name", "Maria");
    form.set("email", "m@example.com");
    form.set("phone", "");
    form.set("active", "on");
    expect(customerFormToObject(form)).toEqual({
      name: "Maria",
      email: "m@example.com",
      phone: "",
      active: true,
    });
  });

  it("maps missing checkbox to active=false and missing fields to undefined", () => {
    const result = customerFormToObject(new FormData());
    expect(result).toEqual({ name: undefined, email: undefined, phone: undefined, active: false });
  });
});

describe("customerIdSchema", () => {
  it("accepts a cuid and rejects arbitrary strings", () => {
    expect(customerIdSchema.safeParse("cmigx1q2w0000abcd1234efgh").success).toBe(true);
    expect(customerIdSchema.safeParse("1; DROP TABLE customers").success).toBe(false);
    expect(customerIdSchema.safeParse("").success).toBe(false);
  });
});
