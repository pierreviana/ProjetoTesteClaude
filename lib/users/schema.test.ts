import { describe, expect, it } from "vitest";
import { createUserSchema, loginSchema, toFieldErrors, updateUserSchema, userFormToObject } from "./schema";

const COMPANY = "ccompany00000000000000001";
const valid = {
  name: "Ana Souza",
  email: " Ana@Example.COM ",
  password: "senha segura",
  passwordConfirm: "senha segura",
  active: true,
  role: "EMPRESA",
  companyId: COMPANY,
};

function errors(schema: typeof createUserSchema | typeof updateUserSchema, input: Record<string, unknown>) {
  const result = schema.safeParse(input);
  if (result.success) throw new Error("expected failure");
  return toFieldErrors(result.error);
}

describe("createUserSchema", () => {
  it("normalizes email and drops the confirmation", () => {
    expect(createUserSchema.parse(valid)).toEqual({
      name: "Ana Souza",
      email: "ana@example.com",
      password: "senha segura",
      active: true,
      role: "EMPRESA",
      companyId: COMPANY,
    });
  });

  it("does not trim passwords (spaces are valid characters)", () => {
    expect(createUserSchema.parse({ ...valid, password: "  12345678  ", passwordConfirm: "  12345678  " }).password).toBe("  12345678  ");
  });

  it("requires 8–128 characters and a matching confirmation", () => {
    expect(errors(createUserSchema, { ...valid, password: "1234567", passwordConfirm: "1234567" }).password).toBeDefined();
    expect(errors(createUserSchema, { ...valid, password: "a".repeat(129), passwordConfirm: "a".repeat(129) }).password).toBeDefined();
    expect(errors(createUserSchema, { ...valid, passwordConfirm: "outra senha" }).passwordConfirm).toEqual(["As senhas não conferem"]);
    expect(errors(createUserSchema, { ...valid, password: undefined }).password).toBeDefined();
  });

  it("validates name and email", () => {
    const result = errors(createUserSchema, { ...valid, name: "A", email: "nope" });
    expect(result.name).toBeDefined();
    expect(result.email).toEqual(["E-mail inválido"]);
  });
});

describe("updateUserSchema", () => {
  it("blank password keeps the current one (null)", () => {
    expect(updateUserSchema.parse({ ...valid, password: "", passwordConfirm: "" }).password).toBeNull();
    expect(updateUserSchema.parse({ ...valid, password: undefined }).password).toBeNull();
  });

  it("a new password must be valid and confirmed", () => {
    expect(errors(updateUserSchema, { ...valid, password: "curta", passwordConfirm: "curta" }).password).toBeDefined();
    expect(errors(updateUserSchema, { ...valid, passwordConfirm: "x" }).passwordConfirm).toBeDefined();
    expect(updateUserSchema.parse(valid).password).toBe("senha segura");
  });
});

describe("loginSchema", () => {
  it("normalizes the email and only checks password presence", () => {
    expect(loginSchema.parse({ email: " A@B.com ", password: "x" })).toEqual({ email: "a@b.com", password: "x" });
    expect(loginSchema.safeParse({ email: "a@b.com", password: "" }).success).toBe(false);
  });
});

describe("userFormToObject", () => {
  it("maps checkbox presence to active", () => {
    const form = new FormData();
    form.set("name", "Ana");
    expect(userFormToObject(form)).toMatchObject({ name: "Ana", active: false, role: undefined });
    form.set("active", "on");
    expect(userFormToObject(form).active).toBe(true);
  });
});

describe("profile", () => {
  it("EMPRESA requires a company; GLOBAL drops any company", () => {
    expect(errors(createUserSchema, { ...valid, companyId: "" }).companyId).toEqual(["Selecione a empresa do usuário"]);
    expect(createUserSchema.parse({ ...valid, role: "GLOBAL" }).companyId).toBeNull();
    expect(errors(createUserSchema, { ...valid, role: "ADMIN" }).role).toBeDefined();
  });
});
