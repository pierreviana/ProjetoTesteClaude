export interface StatTileProps {
  label: string;
  value: string;
  /** % change vs the previous period (null = no base to compare). */
  change?: number | null;
  /** Whether going up is good (revenue) or bad (cancellations). */
  upIsGood?: boolean;
  /** Small text under the value (e.g. "vs últimos 30 dias anteriores"). */
  hint?: string;
  /** The one headline number of the view (>= 48px). */
  hero?: boolean;
}

const pct = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 1, minimumFractionDigits: 1 });

/** Stat tile: label · value · signed delta colored by direction × good/bad. */
export function StatTile({ label, value, change, upIsGood = true, hint, hero = false }: StatTileProps) {
  let delta: { text: string; tone: string; arrow: string; noBase?: boolean } | null = null;
  if (change === null) {
    delta = { text: "sem base de comparação", tone: "text-gray-400", arrow: "", noBase: true };
  } else if (change !== undefined) {
    const up = change > 0;
    const flat = Math.abs(change) < 0.05;
    const good = flat ? null : up === upIsGood;
    delta = {
      text: `${up ? "+" : ""}${pct.format(change)}%`,
      tone: good === null ? "text-gray-500" : good ? "text-green-700" : "text-red-600",
      arrow: flat ? "■" : up ? "▲" : "▼",
    };
  }
  return (
    <section className={`flex flex-col gap-1.5 rounded-2xl bg-white p-5 ring-1 ring-gray-100 ${hero ? "col-span-full" : ""}`}>
      <h2 className="text-sm text-gray-500">{label}</h2>
      <p className={`font-display font-semibold text-ink ${hero ? "text-4xl sm:text-5xl" : "text-2xl"}`}>{value}</p>
      {delta ? (
        <p className={`text-sm ${delta.tone}`}>
          {delta.arrow ? <span aria-hidden="true">{delta.arrow} </span> : null}
          {delta.text}
          {hint && !delta.noBase ? <span className="text-gray-400"> · {hint}</span> : null}
        </p>
      ) : null}
    </section>
  );
}
