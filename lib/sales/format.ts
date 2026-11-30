// Server-rendered only, explicit locale + time zone (gotcha #8).
const dateTime = new Intl.DateTimeFormat("pt-BR", {
  timeZone: "America/Sao_Paulo",
  dateStyle: "short",
  timeStyle: "short",
});

export function formatSaleDate(date: Date | null): string {
  return date ? dateTime.format(date) : "—";
}

export function formatSaleNumber(number: number): string {
  return String(number).padStart(6, "0");
}

export const SALE_STATUS_LABELS = { FINALIZADA: "Finalizada", CANCELADA: "Cancelada" } as const;
