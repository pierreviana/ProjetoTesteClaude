import type { TextareaHTMLAttributes } from "react";
import { fieldClassName } from "./fieldClassName";
import { uppercaseOnInput } from "./uppercase";

export interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  invalid?: boolean;
  /** Uppercase while typing (registry text fields). Use inside Client Components. */
  uppercase?: boolean;
}

export function Textarea({ invalid = false, uppercase = false, className = "", onInput, ...props }: TextareaProps) {
  return (
    <textarea
      aria-invalid={invalid || undefined}
      className={fieldClassName(invalid, className)}
      onInput={
        uppercase
          ? (event) => {
              uppercaseOnInput(event);
              onInput?.(event);
            }
          : onInput
      }
      {...props}
    />
  );
}
