import type { TextareaHTMLAttributes } from "react";
import { fieldClassName } from "./fieldClassName";

export interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  invalid?: boolean;
}

export function Textarea({ invalid = false, className = "", ...props }: TextareaProps) {
  return <textarea aria-invalid={invalid || undefined} className={fieldClassName(invalid, className)} {...props} />;
}
