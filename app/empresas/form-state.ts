// Result shape returned by company Server Actions.
export type CompanyFormState =
  | { ok: true }
  | { ok: false; fieldErrors?: Record<string, string[]>; message?: string; values?: Record<string, string> };

export const initialCompanyFormState: CompanyFormState = { ok: true };
