import { z } from "zod";
import { parseScaled } from "./decimal";
import { MAX_PAYMENTS } from "./payments";

// Server-side input schema of the finalize action (kept apart from the pure
// rules so the PDV client bundle does not ship Zod).

// Input of the finalize action: [{ methodId, amount: "1.234,56" }, ...]
const amountSchema = z
  .string()
  .transform((value, ctx) => {
    const cents = parseScaled(value, 2);
    if (cents === null || cents <= 0n) {
      ctx.addIssue({ code: "custom", message: "Valor de pagamento inválido" });
      return z.NEVER;
    }
    return cents;
  });

export const finalizePaymentsSchema = z
  .array(z.object({ methodId: z.cuid("Forma de pagamento inválida"), amount: amountSchema }))
  .min(1, "Informe a forma de pagamento")
  .max(MAX_PAYMENTS, `No máximo ${MAX_PAYMENTS} pagamentos`);

export type FinalizePaymentsInput = z.output<typeof finalizePaymentsSchema>;
