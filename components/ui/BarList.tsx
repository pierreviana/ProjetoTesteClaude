export interface BarListItem {
  key: string;
  label: string;
  value: number;
  /** Formatted value shown at the bar tip. */
  display: string;
  /** Secondary text under the label. */
  hint?: string;
}

export interface BarListProps {
  title: string;
  items: BarListItem[];
  emptyText: string;
}

// Ranked horizontal bars (single series): thin bars, 4px rounded data-end,
// value at the tip in text color (never the bar color), label above.
export function BarList({ title, items, emptyText }: BarListProps) {
  const max = Math.max(0, ...items.map((item) => item.value));
  return (
    <section className="flex min-w-0 flex-col gap-3 rounded-2xl bg-white p-5 ring-1 ring-gray-100">
      <h2 className="font-display text-base font-semibold text-ink">{title}</h2>
      {items.length === 0 ? (
        <p className="text-sm text-gray-400">{emptyText}</p>
      ) : (
        <ol className="flex flex-col gap-3">
          {items.map((item, index) => (
            <li key={item.key} className="flex flex-col gap-1">
              <div className="flex items-baseline justify-between gap-3 text-sm">
                <span className="min-w-0 truncate text-ink">
                  <span className="mr-1.5 text-gray-400 tabular-nums">{index + 1}.</span>
                  {item.label}
                  {item.hint ? <span className="ml-1.5 text-xs text-gray-400">{item.hint}</span> : null}
                </span>
                <span className="shrink-0 font-display font-medium tabular-nums text-ink">{item.display}</span>
              </div>
              <div className="h-2 w-full rounded-r-[4px] bg-gray-100" aria-hidden="true">
                <div className="h-2 rounded-r-[4px] bg-brand" style={{ width: `${max > 0 ? Math.max(2, (item.value / max) * 100) : 0}%` }} />
              </div>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
