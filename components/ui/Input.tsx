import type { InputHTMLAttributes, Ref } from "react";
import { fieldClassName } from "./fieldClassName";
import { uppercaseOnInput } from "./uppercase";

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  invalid?: boolean;
  /** Uppercase while typing (registry text fields). Use inside Client Components. */
  uppercase?: boolean;
  /** React 19: ref is a regular prop (e.g. to move focus). */
  ref?: Ref<HTMLInputElement>;
}

export function Input({ invalid = false, uppercase = false, className = "", onInput, ...props }: InputProps) {
  return (
    <input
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
