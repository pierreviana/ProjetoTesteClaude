import type { SelectHTMLAttributes } from "react";

export interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  invalid?: boolean;
}

export function Select({ invalid = false, className = "", ...props }: SelectProps) {
  const border = invalid ? "border-red-500 focus:outline-red-500" : "border-zinc-300 focus:outline-zinc-900";
  return (
    <select
      aria-invalid={invalid || undefined}
      className={`block w-full rounded-md border bg-white px-3 py-2 text-sm text-zinc-900 focus:outline-2 focus:outline-offset-1 ${border} ${className}`.trim()}
      {...props}
    />
  );
}
