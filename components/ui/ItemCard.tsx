import type { ReactNode } from "react";

export interface ItemCardProps {
  title: string;
  /** Secondary text under the title (clamped to 2 lines). */
  description?: ReactNode;
  /** Square media on the left (image, initials...). */
  media?: ReactNode;
  /** Label/value rows, e.g. phone, price. */
  details?: { label: string; value: ReactNode }[];
  chips?: ReactNode;
  /** Edit/delete links and buttons. */
  actions?: ReactNode;
}

/** Rounded marketplace card: media on the left, text, details, chips and actions below. */
export function ItemCard({ title, description, media, details, chips, actions }: ItemCardProps) {
  return (
    <article className="flex flex-col gap-4 rounded-2xl bg-white p-4 ring-1 ring-gray-100 transition-shadow hover:shadow-lg hover:shadow-gray-200/60">
      <div className="flex gap-4">
        {media ? <div className="size-20 shrink-0 overflow-hidden rounded-xl bg-gray-100">{media}</div> : null}
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <h3 className="truncate text-base font-semibold text-ink">{title}</h3>
          {description ? <p className="line-clamp-2 text-sm leading-snug text-gray-500">{description}</p> : null}
          {details?.length ? (
            <dl className="mt-1 flex flex-col gap-0.5 text-sm">
              {details.map((detail) => (
                <div key={detail.label} className="flex items-baseline justify-between gap-3">
                  <dt className="text-gray-500">{detail.label}</dt>
                  <dd className="text-right font-display font-semibold text-ink">{detail.value}</dd>
                </div>
              ))}
            </dl>
          ) : null}
        </div>
      </div>
      {chips || actions ? (
        <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-gray-100 pt-3">
          <div className="flex flex-wrap gap-1.5">{chips}</div>
          {actions ? <div className="flex items-center gap-3">{actions}</div> : null}
        </div>
      ) : null}
    </article>
  );
}
