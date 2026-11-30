import type { InputHTMLAttributes, Ref } from "react";
import { fieldClassName } from "./fieldClassName";

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  invalid?: boolean;
  /** React 19: ref is a regular prop (e.g. to move focus). */
  ref?: Ref<HTMLInputElement>;
}

export function Input({ invalid = false, className = "", ...props }: InputProps) {
  return <input aria-invalid={invalid || undefined} className={fieldClassName(invalid, className)} {...props} />;
}
