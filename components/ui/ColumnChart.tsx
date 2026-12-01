export interface ColumnPoint {
  /** Short label under the column (e.g. "29/11"). */
  label: string;
  /** Long label for tooltip/table (e.g. "29/11/2026 (sáb)"). */
  fullLabel: string;
  value: number;
  /** Formatted value (e.g. "R$ 1.234,50"). */
  display: string;
  /** Extra tooltip line (e.g. "3 vendas"). */
  detail?: string;
}

export interface ColumnChartProps {
  title: string;
  points: ColumnPoint[];
  /** Compact axis label formatter (e.g. "R$ 1,2 mil"). */
  formatTick: (value: number) => string;
}

// Single-series column chart, server-rendered SVG (no client JS):
// columns <= 24px with a 2px gap, 4px rounded data-end and square baseline,
// hairline solid gridlines, the maximum labeled at its cap, a native tooltip
// per column on a full-height hit area, and a table view (dataviz skill).
const HEIGHT = 220;
const PAD_TOP = 24;
const PAD_BOTTOM = 28;
const PAD_LEFT = 64;
const SLOT_MAX = 26; // 24px column + 2px gap
const COLOR = "var(--color-brand)";

function niceMax(max: number): number {
  if (max <= 0) return 1;
  const exp = 10 ** Math.floor(Math.log10(max));
  const step = [1, 2, 2.5, 5, 10].find((candidate) => candidate * exp >= max / 4)! * exp;
  return Math.ceil(max / step) * step;
}

export function ColumnChart({ title, points, formatTick }: ColumnChartProps) {
  const max = niceMax(Math.max(0, ...points.map((point) => point.value)));
  const plotHeight = HEIGHT - PAD_TOP - PAD_BOTTOM;
  const slot = Math.min(SLOT_MAX, Math.max(6, Math.floor(640 / Math.max(points.length, 1))));
  const barWidth = Math.max(2, Math.min(24, slot - 2));
  const width = PAD_LEFT + points.length * slot + 8;
  // No data: just the baseline (no fake "R$ 0,3" ticks).
  const ticks = points.some((point) => point.value > 0) ? [0, max / 4, max / 2, (3 * max) / 4, max] : [0];
  const peak = points.reduce((best, point, index) => (point.value > (points[best]?.value ?? -1) ? index : best), 0);
  const labelEvery = Math.ceil(points.length / 10); // ~10 x-labels max

  return (
    <figure className="flex min-w-0 flex-col gap-3 rounded-2xl bg-white p-5 ring-1 ring-gray-100">
      <figcaption className="font-display text-base font-semibold text-ink">{title}</figcaption>
      <div className="overflow-x-auto">
        <svg viewBox={`0 0 ${width} ${HEIGHT}`} width={width} height={HEIGHT} role="img" aria-label={title} className="max-w-none">
          {ticks.map((tick) => {
            const y = PAD_TOP + plotHeight - (tick / max) * plotHeight;
            return (
              <g key={tick}>
                <line x1={PAD_LEFT} x2={width - 4} y1={y} y2={y} stroke="#eceae6" strokeWidth={1} />
                <text x={PAD_LEFT - 8} y={y + 4} textAnchor="end" className="fill-gray-500 text-[11px] tabular-nums">
                  {formatTick(tick)}
                </text>
              </g>
            );
          })}
          {points.map((point, index) => {
            const x = PAD_LEFT + index * slot + (slot - barWidth) / 2;
            const h = max > 0 ? (point.value / max) * plotHeight : 0;
            const y = PAD_TOP + plotHeight - h;
            const r = Math.min(4, barWidth / 2, h);
            // Rounded data-end (top), square at the baseline.
            const path =
              h > 0
                ? `M${x},${y + h} V${y + r} Q${x},${y} ${x + r},${y} H${x + barWidth - r} Q${x + barWidth},${y} ${x + barWidth},${y + r} V${y + h} Z`
                : "";
            return (
              <g key={point.fullLabel} className="group">
                {/* Hit area: the whole slot height, bigger than the mark. */}
                <rect x={PAD_LEFT + index * slot} y={PAD_TOP} width={slot} height={plotHeight} fill="transparent">
                  <title>{`${point.fullLabel}: ${point.display}${point.detail ? ` · ${point.detail}` : ""}`}</title>
                </rect>
                {path ? <path d={path} fill={COLOR} className="pointer-events-none transition-opacity group-hover:opacity-70" /> : null}
                {index === peak && point.value > 0 ? (
                  <text x={x + barWidth / 2} y={y - 6} textAnchor="middle" className="pointer-events-none fill-ink text-[11px] font-medium">
                    {point.display}
                  </text>
                ) : null}
                {index % labelEvery === 0 ? (
                  <text x={x + barWidth / 2} y={HEIGHT - 8} textAnchor="middle" className="fill-gray-500 text-[11px]">
                    {point.label}
                  </text>
                ) : null}
              </g>
            );
          })}
          <line x1={PAD_LEFT} x2={width - 4} y1={PAD_TOP + plotHeight} y2={PAD_TOP + plotHeight} stroke="#d6d3cd" strokeWidth={1} />
        </svg>
      </div>
      {/* Table view: the values are never gated behind hover or color. */}
      <details className="text-sm text-gray-600">
        <summary className="cursor-pointer font-display text-sm text-brand">Ver dados em tabela</summary>
        <table className="mt-2 w-full max-w-md text-sm">
          <thead>
            <tr className="text-left text-xs uppercase text-gray-500">
              <th className="py-1 font-medium">Período</th>
              <th className="py-1 text-right font-medium">Valor</th>
              <th className="py-1 text-right font-medium">Detalhe</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {points.map((point) => (
              <tr key={point.fullLabel}>
                <td className="py-1">{point.fullLabel}</td>
                <td className="py-1 text-right tabular-nums">{point.display}</td>
                <td className="py-1 text-right text-gray-500">{point.detail ?? ""}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}
