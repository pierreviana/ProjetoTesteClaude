export interface ListSkeletonProps {
  label: string;
}

export function ListSkeleton({ label }: ListSkeletonProps) {
  return (
    <div className="flex animate-pulse flex-col gap-4" aria-busy="true" aria-label={label}>
      <div className="h-10 max-w-md rounded-md bg-zinc-200" />
      <div className="h-64 rounded-lg bg-zinc-200" />
    </div>
  );
}
