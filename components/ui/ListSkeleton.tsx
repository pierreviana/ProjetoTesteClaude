export interface ListSkeletonProps {
  label: string;
}

export function ListSkeleton({ label }: ListSkeletonProps) {
  return (
    <div className="flex animate-pulse flex-col gap-5" aria-busy="true" aria-label={label}>
      <div className="h-12 max-w-xl rounded-full bg-gray-100" />
      <div className="grid gap-4 md:grid-cols-2">
        {Array.from({ length: 4 }, (_, index) => (
          <div key={index} className="h-36 rounded-2xl bg-gray-100" />
        ))}
      </div>
    </div>
  );
}
