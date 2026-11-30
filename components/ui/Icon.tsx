export interface IconProps {
  /** SVG path data on a 20×20 grid (stroke icons). */
  d: string;
  className?: string;
}

export function Icon({ d, className = "size-5" }: IconProps) {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d={d} />
    </svg>
  );
}
