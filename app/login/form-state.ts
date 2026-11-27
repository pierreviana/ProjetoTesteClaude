// Login result. Never carries the password back.
export type LoginFormState =
  | { ok: true }
  | { ok: false; message?: string; fieldErrors?: Record<string, string[]>; values?: { email: string } };

export const initialLoginFormState: LoginFormState = { ok: true };
