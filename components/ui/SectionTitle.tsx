export interface SectionTitleProps {
  children: string;
}

/** Medium section heading. */
export function SectionTitle({ children }: SectionTitleProps) {
  return <h2 className="text-lg font-semibold text-ink">{children}</h2>;
}
