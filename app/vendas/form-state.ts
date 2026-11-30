// Result shape of the PDV Server Actions (outside actions.ts: "use server"
// files may only export async functions).
export type SaleActionState =
  | { ok: true; message?: string; at?: number }
  | { ok: false; message?: string; fieldErrors?: Record<string, string[]>; at?: number };

export const initialSaleActionState: SaleActionState = { ok: true };
