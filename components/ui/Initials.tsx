export interface InitialsProps {
  name: string;
}

/** Square placeholder with the name's initials (for records without images). */
export function Initials({ name }: InitialsProps) {
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]!.toUpperCase())
    .join("");
  return (
    <div className="flex size-full items-center justify-center bg-brand-soft font-display text-xl font-semibold text-brand" aria-hidden="true">
      {initials}
    </div>
  );
}
