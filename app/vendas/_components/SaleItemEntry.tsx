"use client";

import { useActionState, useEffect, useMemo, useRef, useState } from "react";
import type { PdvProduct } from "@/lib/sales/repository";
import { itemAmounts, ITEM_AMOUNT_ERRORS } from "@/lib/sales/calc";
import { parseScaled, scaledToString, stringToScaled } from "@/lib/sales/decimal";
import { formatPrice } from "@/lib/products/price";
import { PRODUCT_UNIT_SHORT } from "@/lib/products/units";
import { fieldClassName } from "@/components/ui/fieldClassName";
import { maskDecimal, maskMoney } from "@/lib/masks";
import { addSaleItemAction } from "../actions";
import { ProductSearch } from "./ProductSearch";
import { initialSaleActionState, type SaleActionState } from "../form-state";

// Descrição + entry row (Produto, Quantidade, Tabela, Valor unit., Desc. %,
// Desc. R$, Valor total). The live total is a preview computed with the same
// pure functions as the server; the server recomputes from the database price.

export interface SaleItemEntryProps {
  products: PdvProduct[];
}

const labelClass = "font-display text-xs font-medium text-gray-500";
const readOnlyClass = "flex h-[46px] items-center rounded-xl bg-gray-50 px-4 font-display text-base text-ink ring-1 ring-gray-100";

export function SaleItemEntry({ products }: SaleItemEntryProps) {
  const [productId, setProductId] = useState("");
  const [quantity, setQuantity] = useState("1");
  const [discountPercent, setDiscountPercent] = useState("");
  const [discountAmount, setDiscountAmount] = useState("");
  const [searchKey, setSearchKey] = useState(0);
  const productRef = useRef<HTMLInputElement>(null);
  const quantityRef = useRef<HTMLInputElement>(null);

  // After an item is added, clear the row (inside the action transition — not in an effect).
  const [state, formAction, pending] = useActionState(async (prev: SaleActionState, formData: FormData) => {
    const result = await addSaleItemAction(prev, formData);
    if (result.ok) {
      setProductId("");
      setQuantity("1");
      setDiscountPercent("");
      setDiscountAmount("");
      setSearchKey((key) => key + 1); // remounts the search field empty
    }
    return result;
  }, initialSaleActionState);

  const product = useMemo(() => products.find((candidate) => candidate.id === productId), [products, productId]);
  const errors = state.ok ? undefined : state.fieldErrors;

  const preview = useMemo(() => {
    if (!product) return { total: "", error: "" };
    const quantityMilli = parseScaled(quantity, 3, 6);
    if (quantityMilli === null || quantityMilli <= 0n) return { total: "", error: "" };
    const amounts = itemAmounts({
      quantityMilli,
      unitPriceCents: stringToScaled(product.price, 2),
      discountPercentHundredths: discountPercent ? parseScaled(discountPercent, 2, 3) : null,
      discountCents: discountAmount ? parseScaled(discountAmount, 2) : null,
    });
    return amounts.ok
      ? { total: formatPrice(scaledToString(amounts.totalCents, 2)), error: "" }
      : { total: "", error: ITEM_AMOUNT_ERRORS[amounts.error] };
  }, [product, quantity, discountPercent, discountAmount]);

  // ...and go back to the product field.
  useEffect(() => {
    if (state.ok && state.at) productRef.current?.focus();
  }, [state]);

  return (
    <form action={formAction} noValidate className="flex flex-col gap-4">
      {/* Descrição */}
      <section aria-label="Descrição do produto" className="flex min-h-20 flex-col justify-center rounded-2xl bg-white px-5 py-3 ring-1 ring-gray-100">
        <p className={labelClass}>Descrição</p>
        <p className="truncate font-display text-2xl font-semibold text-ink sm:text-3xl">
          {product ? `${product.name}${product.description ? ` — ${product.description}` : ""}` : <span className="text-gray-300">Digite o nome ou o código do produto (F3)</span>}
        </p>
      </section>

      {/* Entry row */}
      <div className="grid grid-cols-2 gap-3 rounded-2xl bg-white p-4 ring-1 ring-gray-100 sm:grid-cols-4 lg:grid-cols-[2.2fr_1fr_0.8fr_1.1fr_0.9fr_1fr_1.3fr]">
        <div className="col-span-2 flex flex-col gap-1.5 sm:col-span-4 lg:col-span-1">
          <label htmlFor="pdv-product" className={labelClass}>Produto</label>
          <ProductSearch
            key={searchKey}
            ref={productRef}
            products={products}
            invalid={Boolean(errors?.productId)}
            onSelect={(picked) => {
              setProductId(picked?.id ?? "");
              if (picked) {
                setQuantity("1");
                // Quantity is next: edit it or just press Enter to add the item.
                requestAnimationFrame(() => {
                  quantityRef.current?.focus();
                  quantityRef.current?.select();
                });
              }
            }}
          />
          <input type="hidden" name="productId" value={productId} />
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="pdv-quantity" className={labelClass}>Quantidade</label>
          <input ref={quantityRef} id="pdv-quantity" name="quantity" onFocus={(event) => event.currentTarget.select()} inputMode="decimal" value={quantity} maxLength={10} onChange={(event) => setQuantity(maskDecimal(event.target.value, 3))} className={fieldClassName(Boolean(errors?.quantity), "text-base")} />
        </div>
        <div className="flex flex-col gap-1.5">
          <span className={labelClass}>Tabela</span>
          <span className={readOnlyClass}>{product ? PRODUCT_UNIT_SHORT[product.unit].toUpperCase() : "—"}</span>
        </div>
        <div className="flex flex-col gap-1.5">
          <span className={labelClass}>Valor unit.</span>
          <span className={`${readOnlyClass} justify-end tabular-nums`}>{product ? formatPrice(product.price) : "—"}</span>
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="pdv-discount-percent" className={labelClass}>Desc. %</label>
          <input id="pdv-discount-percent" name="discountPercent" inputMode="decimal" value={discountPercent} maxLength={6} onChange={(event) => setDiscountPercent(maskDecimal(event.target.value, 2, 3))} className={fieldClassName(Boolean(errors?.discountPercent), "text-base")} />
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="pdv-discount-amount" className={labelClass}>Desc. R$</label>
          <input id="pdv-discount-amount" name="discountAmount" inputMode="decimal" value={discountAmount} placeholder="0,00" onChange={(event) => setDiscountAmount(maskMoney(event.target.value))} className={fieldClassName(Boolean(errors?.discountAmount), "text-base")} />
        </div>
        <div className="flex flex-col gap-1.5">
          <span className={labelClass}>Valor total</span>
          <span className="flex h-[46px] items-center justify-end rounded-xl bg-brand-soft px-4 font-display text-xl font-semibold tabular-nums text-brand">
            {preview.total || "—"}
          </span>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p role="alert" className="text-sm font-medium text-red-600">
          {preview.error ||
            (!state.ok ? (state.message ?? Object.values(state.fieldErrors ?? {})[0]?.[0] ?? "") : "")}
        </p>
        <button
          type="submit"
          disabled={pending || !product || Boolean(preview.error)}
          className="inline-flex items-center gap-2 rounded-lg bg-brand px-6 py-2.5 font-display text-sm text-white transition-colors hover:bg-brand-hover disabled:cursor-not-allowed disabled:opacity-50"
        >
          {pending ? "Adicionando…" : "Adicionar item (Enter)"}
        </button>
      </div>
    </form>
  );
}
