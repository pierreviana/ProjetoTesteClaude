import { Icon } from "./Icon";
import { NavButton } from "./NavButton";

export type ViewMode = "cartoes" | "tabela";

export interface ViewToggleProps {
  view: ViewMode;
  /** Bound Server Actions switching to each view. */
  cardsAction: () => Promise<void>;
  tableAction: () => Promise<void>;
}

/** Segmented control to switch a list between cards and table. */
export function ViewToggle({ view, cardsAction, tableAction }: ViewToggleProps) {
  const options = [
    { mode: "cartoes" as const, label: "Cartões", action: cardsAction, icon: "M3 3h6v6H3V3Zm8 0h6v6h-6V3ZM3 11h6v6H3v-6Zm8 0h6v6h-6v-6Z" },
    { mode: "tabela" as const, label: "Tabela", action: tableAction, icon: "M3 4h14v12H3V4Zm0 4h14M3 12h14M8 4v12" },
  ];
  return (
    <div role="group" aria-label="Forma de visualização" className="inline-flex shrink-0 rounded-full bg-white p-1 ring-1 ring-gray-200">
      {options.map((option) => {
        const active = option.mode === view;
        return (
          <NavButton
            key={option.mode}
            action={option.action}
            current={active}
            className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 font-display text-sm transition-colors ${
              active ? "bg-brand text-white" : "text-ink hover:text-brand"
            }`}
          >
            <Icon d={option.icon} className="size-4" />
            {option.label}
          </NavButton>
        );
      })}
    </div>
  );
}
