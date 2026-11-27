// Result shape returned by product Server Actions to the form.
// Outside actions.ts because a "use server" file may only export async functions.

export type ProductFormState =
  | { ok: true }
  | {
      ok: false;
      fieldErrors?: Record<string, string[]>;
      message?: string;
      /** Submitted text values (files cannot be re-filled by the browser). */
      values?: Record<string, string>;
    };

export const initialProductFormState: ProductFormState = { ok: true };
