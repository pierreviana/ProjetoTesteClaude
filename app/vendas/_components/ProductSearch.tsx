"use client";

import { useMemo, useState, type KeyboardEvent, type Ref } from "react";
import { fieldClassName } from "@/components/ui/fieldClassName";
import { formatPrice } from "@/lib/products/price";
import type { PdvProduct } from "@/lib/sales/repository";
import { findByExactCode, searchProducts } from "@/lib/sales/product-search";

// Type-ahead product field for the PDV: filters by name or code while typing;
// ↑/↓ move, Enter picks (an exact code — e.g. from a barcode reader — wins),
// Esc closes the list. Picking a product hands focus to the quantity field.

export interface ProductSearchProps {
  products: PdvProduct[];
  onSelect: (product: PdvProduct | null) => void;
  invalid?: boolean;
  ref?: Ref<HTMLInputElement>;
}

const LISTBOX_ID = "pdv-product-options";

export function ProductSearch({ products, onSelect, invalid = false, ref }: ProductSearchProps) {
  const [text, setText] = useState("");
  const [open, setOpen] = useState(false);
  const [highlight, setHighlight] = useState(0);
  const [notFound, setNotFound] = useState(false);
  const results = useMemo(() => searchProducts(products, text), [products, text]);

  function pick(product: PdvProduct): void {
    setText(product.code ? `${product.name} (${product.code})` : product.name);
    setOpen(false);
    setNotFound(false);
    onSelect(product);
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>): void {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (!results.length) return;
      setOpen(true);
      setHighlight((current) => (current + (event.key === "ArrowDown" ? 1 : results.length - 1)) % results.length);
    } else if (event.key === "Enter") {
      event.preventDefault(); // never submit the item form from here
      const exact = findByExactCode(products, text);
      const chosen = exact ?? (open ? results[highlight] : undefined) ?? (results.length === 1 ? results[0] : undefined);
      if (chosen) pick(chosen);
      else if (text.trim()) setNotFound(results.length === 0);
    } else if (event.key === "Escape" && open) {
      event.preventDefault();
      event.stopPropagation(); // Esc closes the list instead of leaving the PDV
      setOpen(false);
    }
  }

  const activeId = open && results[highlight] ? `pdv-product-option-${results[highlight]!.id}` : undefined;

  return (
    <div className="relative">
      <input
        ref={ref}
        id="pdv-product"
        data-autofocus
        type="text"
        role="combobox"
        aria-expanded={open && results.length > 0}
        aria-controls={LISTBOX_ID}
        aria-autocomplete="list"
        aria-activedescendant={activeId}
        aria-invalid={invalid || undefined}
        autoComplete="off"
        placeholder="Nome ou código de barras"
        value={text}
        onChange={(event) => {
          setText(event.target.value);
          setOpen(true);
          setHighlight(0);
          setNotFound(false);
          onSelect(null);
        }}
        onFocus={(event) => event.currentTarget.select()}
        onBlur={() => setOpen(false)}
        onKeyDown={onKeyDown}
        className={fieldClassName(invalid || notFound, "text-base")}
      />
      {notFound ? <p className="mt-1 text-xs text-red-600">Nenhum produto com esse nome ou código.</p> : null}
      {open && results.length > 0 ? (
        <ul id={LISTBOX_ID} role="listbox" aria-label="Produtos encontrados" className="absolute z-30 mt-1 max-h-80 w-full min-w-[320px] overflow-auto rounded-xl bg-white py-1 shadow-lg ring-1 ring-gray-200">
          {results.map((product, index) => (
            <li
              key={product.id}
              id={`pdv-product-option-${product.id}`}
              role="option"
              aria-selected={index === highlight}
              // mousedown (not click) so the input keeps focus.
              onMouseDown={(event) => {
                event.preventDefault();
                pick(product);
              }}
              onMouseEnter={() => setHighlight(index)}
              className={`flex cursor-pointer items-center justify-between gap-3 px-4 py-2 text-sm ${index === highlight ? "bg-brand-soft text-brand" : "text-ink"}`}
            >
              <span className="min-w-0">
                <span className="block truncate font-display font-medium">{product.name}</span>
                {product.code ? <span className="block text-xs text-gray-500 tabular-nums">{product.code}</span> : null}
              </span>
              <span className="shrink-0 tabular-nums text-gray-600">{formatPrice(product.price)}</span>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
