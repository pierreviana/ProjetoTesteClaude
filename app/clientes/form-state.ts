// Consistent result shape returned by customer Server Actions to the UI.
// Lives outside actions.ts because a "use server" file may only export async functions.

export type CustomerFormState =
  | { ok: true }
  | {
      ok: false;
      fieldErrors?: Record<string, string[]>;
      message?: string;
      /** Raw submitted values, so the form can be re-filled after a failed submit. */
      values?: Record<string, string>;
    };

export const initialCustomerFormState: CustomerFormState = { ok: true };
