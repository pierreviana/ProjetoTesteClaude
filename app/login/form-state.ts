// Login result. Never carries the e-mail or password back: on any failure both
// fields come back empty (developer's rule).
export type LoginFormState =
  | { ok: true }
  | {
      ok: false;
      message?: string;
      /** Set while attempts are blocked (server-enforced); the form counts down. */
      retryAfterMs?: number;
    };

export const initialLoginFormState: LoginFormState = { ok: true };
