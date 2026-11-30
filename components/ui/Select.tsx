import type { SelectHTMLAttributes } from "react";
import { fieldClassName } from "./fieldClassName";

export interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  invalid?: boolean;
}

export function Select({ invalid = false, className = "", ...props }: SelectProps) {
  return <select aria-invalid={invalid || undefined} className={fieldClassName(invalid, className)} {...props} />;
}
