import type { InputHTMLAttributes } from "react";

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  invalid?: boolean;
}

export function Input({ invalid = false, className = "", ...props }: InputProps) {
  const border = invalid
    ? "border-red-500 focus:outline-red-500"
    : "border-zinc-300 focus:outline-zinc-900";
  return (
    <input
      aria-invalid={invalid || undefined}
      className={`block w-full rounded-md border bg-white px-3 py-2 text-sm text-zinc-900 placeholder:text-zinc-400 focus:outline-2 focus:outline-offset-1 ${border} ${className}`.trim()}
      {...props}
    />
  );
}
