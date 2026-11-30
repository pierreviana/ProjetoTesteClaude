import { fieldClassName } from "./fieldClassName";

export interface FilterOption {
  value: string;
  label: string;
}

export interface FilterSelectProps {
  name: string;
  label: string;
  options: FilterOption[];
  /** Current value ("" = all). */
  value?: string;
  /** Label of the "no filter" option. */
  allLabel?: string;
}

/** Labeled select for a list filter; the empty option means "no filter". */
export function FilterSelect({ name, label, options, value = "", allLabel = "Todos" }: FilterSelectProps) {
  const id = `filter-${name}`;
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="font-display text-xs font-medium text-gray-500">
        {label}
      </label>
      {/* key: a <select> only applies defaultValue on mount; remount when the URL changes. */}
      <select key={value} id={id} name={name} defaultValue={value} className={fieldClassName(false, "py-2.5")}>
        <option value="">{allLabel}</option>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </div>
  );
}
