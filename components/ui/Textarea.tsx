import type { TextareaHTMLAttributes } from "react";

export interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  invalid?: boolean;
}

export function Textarea({ invalid = false, className = "", ...props }: TextareaProps) {
  const border = invalid ? "border-red-500 focus:outline-red-500" : "border-zinc-300 focus:outline-zinc-900";
  return (
    <textarea
      aria-invalid={invalid || undefined}
      className={`block w-full rounded-md border bg-white px-3 py-2 text-sm text-zinc-900 placeholder:text-zinc-400 focus:outline-2 focus:outline-offset-1 ${border} ${className}`.trim()}
      {...props}
    />
  );
}
