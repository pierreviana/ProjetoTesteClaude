import type { ReactNode } from "react";

export interface FormFieldProps {
  id: string;
  label: string;
  errors?: string[];
  hint?: string;
  /** Shows the required marker (*) next to the label. */
  required?: boolean;
  children: ReactNode;
}

/**
 * Label + control + hint/errors. Give the control `aria-describedby` pointing to
 * `${id}-error` (or `${id}-hint`) so screen readers announce the messages.
 */
export function FormField({ id, label, errors, hint, required = false, children }: FormFieldProps) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="font-display text-sm font-medium text-ink">
        {label}
        {required ? (
          <>
            <span aria-hidden="true" className="ml-0.5 font-semibold text-red-600">
              *
            </span>
            <span className="sr-only"> (obrigatório)</span>
          </>
        ) : null}
      </label>
      {children}
      {hint && !errors?.length ? (
        <p id={`${id}-hint`} className="text-xs text-gray-500">
          {hint}
        </p>
      ) : null}
      {errors?.length ? (
        <ul id={`${id}-error`} className="text-xs text-red-600" aria-live="polite">
          {errors.map((message) => (
            <li key={message}>{message}</li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
