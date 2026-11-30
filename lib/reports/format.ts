// Server-side only, explicit locale + time zone (independent of the machine).
const dateTime = new Intl.DateTimeFormat("pt-BR", {
  timeZone: "America/Sao_Paulo",
  dateStyle: "short",
  timeStyle: "short",
});

const fileDate = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }); // YYYY-MM-DD

export function formatReportDate(date: Date): string {
  return dateTime.format(date);
}

/** "clientes-2026-11-29.pdf" */
export function reportFileName(prefix: string, date: Date): string {
  return `${prefix}-${fileDate.format(date)}.pdf`;
}

/** Hard cap of rows per report (business rule). */
export const REPORT_MAX_ROWS = 5000;
