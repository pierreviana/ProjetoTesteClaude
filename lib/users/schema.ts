import { z } from "zod";
import { PASSWORD_MAX_LENGTH } from "../auth/password";

// Runtime validation for users and login. Rules: agent_docs/business-rules.md → User.

export const PASSWORD_MIN_LENGTH = 8;

const nameSchema = z
  .string({ error: "Informe o nome" })
  .trim()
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

export const createUserSchema = z
  .object({
    name: nameSchema,
    email: emailSchema,
    password: passwordSchema,
    passwordConfirm: z.string().optional(),
    active: z.boolean().default(true),
  })
  .refine((data) => data.password === data.passwordConfirm, {
    path: ["passwordConfirm"],
    error: CONFIRM_MESSAGE,
  })
  .transform(({ name, email, password, active }) => ({ name, email, password, active }));

// On edit an empty password means "keep the current one".
export const updateUserSchema = z
  .object({
    name: nameSchema,
    email: emailSchema,
    password: z.union([z.literal(""), passwordSchema]).optional(),
    passwordConfirm: z.string().optional(),
    active: z.boolean().default(true),
  })
  .refine((data) => !data.password || data.password === data.passwordConfirm, {
    path: ["passwordConfirm"],
    error: CONFIRM_MESSAGE,
  })
  .transform(({ name, email, password, active }) => ({
    name,
    email,
    active,
    password: password ? password : null,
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
  };
}

export function toFieldErrors(error: z.ZodError): Record<string, string[]> {
  return z.flattenError(error).fieldErrors as Record<string, string[]>;
}
