import type { InputHTMLAttributes } from "react";
import type { MaskKind } from "@/lib/masks";
import { fieldClassName } from "./fieldClassName";
import { MaskedInput } from "./MaskedInput";

export interface FilterInputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "id" | "className"> {
  name: string;
  label: string;
  /** Formats while typing (e.g. "money" for price bounds). */
  mask?: MaskKind;
}

/** Labeled text input for a list filter (e.g. price bounds). */
export function FilterInput({ name, label, defaultValue, mask, ...props }: FilterInputProps) {
  const id = `filter-${name}`;
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="font-display text-xs font-medium text-gray-500">
        {label}
      </label>
      {mask ? (
        <MaskedInput key={String(defaultValue ?? "")} id={id} name={name} mask={mask} defaultValue={defaultValue == null ? "" : String(defaultValue)} className="py-2.5" {...props} />
      ) : (
        <input key={String(defaultValue ?? "")} id={id} name={name} defaultValue={defaultValue} className={fieldClassName(false, "py-2.5")} {...props} />
      )}
    </div>
  );
}
