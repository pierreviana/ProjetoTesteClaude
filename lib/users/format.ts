// Server-rendered only (Server Components), with an explicit locale and time
// zone so the output does not depend on the machine's settings (gotcha #8).
const formatter = new Intl.DateTimeFormat("pt-BR", {
  timeZone: "America/Sao_Paulo",
  dateStyle: "short",
  timeStyle: "short",
});

export function formatLastLogin(date: Date | null): string {
  return date ? formatter.format(date) : "Nunca";
}
