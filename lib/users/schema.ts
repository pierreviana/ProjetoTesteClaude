import { z } from "zod";
import { PASSWORD_MAX_LENGTH } from "../auth/password";

// Runtime validation for users and login. Rules: agent_docs/business-rules.md → User.

export const PASSWORD_MIN_LENGTH = 8;

const nameSchema = z
  .string({ error: "Informe o nome" })
  .trim()
  .toUpperCase() // text fields are stored in uppercase (business-rules.md → Text in uppercase)
  .min(2, "O nome deve ter ao menos 2 caracteres")
  .max(120, "O nome deve ter no máximo 120 caracteres");

export const emailSchema = z
  .string({ error: "Informe o e-mail" })
  .trim()
  .toLowerCase()
  .min(1, "Informe o e-mail")
  .pipe(z.email("E-mail inválido"));

// Passwords are NOT trimmed: spaces are legitimate characters.
const passwordSchema = z
  .string({ error: "Informe a senha" })
  .min(PASSWORD_MIN_LENGTH, `A senha deve ter ao menos ${PASSWORD_MIN_LENGTH} caracteres`)
  .max(PASSWORD_MAX_LENGTH, `A senha deve ter no máximo ${PASSWORD_MAX_LENGTH} caracteres`);

const CONFIRM_MESSAGE = "As senhas não conferem";

// Profile (business-rules.md → Companies → Users and profiles). The server
// still decides what an actor may set (company users can only create EMPRESA
// users of their own company) — see app/usuarios/actions.ts.
const profileFields = {
  role: z.enum(["GLOBAL", "EMPRESA"], { error: "Selecione o perfil" }).default("EMPRESA"),
  companyId: z
    .string()
    .optional()
    .transform((value) => (value ? value : null))
    .pipe(z.cuid("Selecione a empresa").nullable()),
};

function checkProfile(data: { role: "GLOBAL" | "EMPRESA"; companyId: string | null }, ctx: z.RefinementCtx): void {
  if (data.role === "EMPRESA" && !data.companyId) {
    ctx.addIssue({ code: "custom", path: ["companyId"], message: "Selecione a empresa do usuário" });
  }
}

export const createUserSchema = z
  .object({
    name: nameSchema,
    email: emailSchema,
    password: passwordSchema,
    passwordConfirm: z.string().optional(),
    active: z.boolean().default(true),
    ...profileFields,
  })
  .refine((data) => data.password === data.passwordConfirm, {
    path: ["passwordConfirm"],
    error: CONFIRM_MESSAGE,
  })
  .superRefine(checkProfile)
  .transform(({ name, email, password, active, role, companyId }) => ({
    name,
    email,
    password,
    active,
    role,
    // A global user never has a company (DB CHECK).
    companyId: role === "GLOBAL" ? null : companyId,
  }));

// On edit an empty password means "keep the current one".
export const updateUserSchema = z
  .object({
    name: nameSchema,
    email: emailSchema,
    password: z.union([z.literal(""), passwordSchema]).optional(),
    passwordConfirm: z.string().optional(),
    active: z.boolean().default(true),
    ...profileFields,
  })
  .refine((data) => !data.password || data.password === data.passwordConfirm, {
    path: ["passwordConfirm"],
    error: CONFIRM_MESSAGE,
  })
  .superRefine(checkProfile)
  .transform(({ name, email, password, active, role, companyId }) => ({
    name,
    email,
    active,
    password: password ? password : null,
    role,
    companyId: role === "GLOBAL" ? null : companyId,
  }));

export const loginSchema = z.object({
  email: emailSchema,
  // Only presence/length here: the real check is the hash comparison.
  password: z.string({ error: "Informe a senha" }).min(1, "Informe a senha").max(PASSWORD_MAX_LENGTH, "Senha inválida"),
});

export const userIdSchema = z.cuid("Usuário inválido");

export type CreateUserInput = z.output<typeof createUserSchema>;
export type UpdateUserInput = z.output<typeof updateUserSchema>;

export function userFormToObject(formData: FormData): Record<string, unknown> {
  const text = (key: string): string | undefined => {
    const value = formData.get(key);
    return typeof value === "string" ? value : undefined;
  };
  return {
    name: text("name"),
    email: text("email"),
    password: text("password"),
    passwordConfirm: text("passwordConfirm"),
    active: formData.get("active") === "on",
    role: text("role") || undefined,
    companyId: text("companyId"),
  };
}

export function toFieldErrors(error: z.ZodError): Record<string, string[]> {
  return z.flattenError(error).fieldErrors as Record<string, string[]>;
}
