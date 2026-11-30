// Result shape returned by user Server Actions. `values` never contains the
// password or its confirmation (agent_docs/security.md).

export type UserFormState =
  | { ok: true }
  | {
      ok: false;
      fieldErrors?: Record<string, string[]>;
      message?: string;
      values?: { name: string; email: string; active: string; role: string; companyId: string };
    };

export const initialUserFormState: UserFormState = { ok: true };
