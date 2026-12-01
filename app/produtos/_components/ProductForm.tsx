"use client";

import { useActionState, useState, type FormEvent } from "react";
import { ActionButton } from "@/components/ui/ActionButton";
import { Button, buttonClassName } from "@/components/ui/Button";
import { FormField } from "@/components/ui/FormField";
import { RequiredNote } from "@/components/ui/RequiredNote";
import { Input } from "@/components/ui/Input";
import { MaskedInput } from "@/components/ui/MaskedInput";
import { Select } from "@/components/ui/Select";
import { Textarea } from "@/components/ui/Textarea";
import { IMAGE_SLOTS, UPLOAD_TOTAL_MESSAGE, uploadTotalTooLarge } from "@/lib/products/images";
import { PRODUCT_UNITS, PRODUCT_UNIT_LABELS } from "@/lib/products/units";
import { goToScreenAction } from "../../_actions/navigation";
import { initialProductFormState, type ProductFormState } from "../form-state";
import { ImageSlotInput } from "./ImageSlotInput";

// Client Component: needs useActionState for pending state and server errors.

export interface ProductFormValues {
  name: string;
  code: string;
  description: string;
  price: string;
  unit: string;
}

export interface ProductFormProps {
  action: (state: ProductFormState, formData: FormData) => Promise<ProductFormState>;
  defaultValues?: ProductFormValues;
  /** Image id per slot (index = position) for the edit form. */
  existingImages?: (string | null)[];
  submitLabel: string;
}

const EMPTY: ProductFormValues = { name: "", code: "", description: "", price: "", unit: "" };

export function ProductForm({ action, defaultValues = EMPTY, existingImages = [], submitLabel }: ProductFormProps) {
  const [state, formAction, pending] = useActionState(action, initialProductFormState);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const errors = state.ok ? undefined : state.fieldErrors;
  const message = uploadError ?? (state.ok ? undefined : state.message);

  // Too-large uploads never reach the server on Vercel (413 before the
  // action runs), so check the total here; the action re-checks it.
  function checkUploadSize(event: FormEvent<HTMLFormElement>): void {
    const sizes = Array.from(event.currentTarget.querySelectorAll<HTMLInputElement>('input[type="file"]'), (input) => input.files?.[0]?.size ?? 0);
    const tooLarge = uploadTotalTooLarge(sizes);
    setUploadError(tooLarge ? UPLOAD_TOTAL_MESSAGE : null);
    if (tooLarge) event.preventDefault();
  }
  // After a failed submit React resets the form; re-fill the text fields.
  const values: ProductFormValues =
    !state.ok && state.values
      ? {
          name: state.values.name ?? "",
          code: state.values.code ?? "",
          description: state.values.description ?? "",
          price: state.values.price ?? "",
          unit: state.values.unit ?? "",
        }
      : defaultValues;

  return (
    <form action={formAction} onSubmit={checkUploadSize} noValidate className="flex max-w-3xl flex-col gap-5 rounded-2xl bg-white p-6 ring-1 ring-gray-100 sm:p-8">
      <RequiredNote />
      {message ? (
        <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm font-semibold text-red-700 ring-1 ring-red-100">
          {message}
        </p>
      ) : null}

      <FormField id="name" label="Nome" required errors={errors?.name}>
        <Input
          uppercase
          id="name"
          name="name"
          required
          maxLength={120}
          defaultValue={values.name}
          invalid={Boolean(errors?.name)}
          aria-describedby={errors?.name ? "name-error" : undefined}
        />
      </FormField>

      <FormField id="code" label="Código / código de barras (opcional)" hint="Usado na busca do caixa e no leitor de código de barras" errors={errors?.code}>
        <Input
          uppercase
          id="code"
          name="code"
          maxLength={50}
          autoComplete="off"
          defaultValue={values.code}
          invalid={Boolean(errors?.code)}
          aria-describedby={errors?.code ? "code-error" : "code-hint"}
        />
      </FormField>

      <FormField id="description" label="Descrição (opcional)" hint="Até 2000 caracteres" errors={errors?.description}>
        <Textarea
          uppercase
          id="description"
          name="description"
          rows={4}
          maxLength={2000}
          defaultValue={values.description}
          invalid={Boolean(errors?.description)}
          aria-describedby={errors?.description ? "description-error" : "description-hint"}
        />
      </FormField>

      <div className="grid gap-5 sm:grid-cols-2">
        <FormField id="price" label="Valor (R$)" required hint="Digite só os números: 123456 vira 1.234,56" errors={errors?.price}>
          <MaskedInput
            mask="money"
            id="price"
            name="price"
            required
            placeholder="0,00"
            defaultValue={values.price}
            invalid={Boolean(errors?.price)}
            aria-describedby={errors?.price ? "price-error" : "price-hint"}
          />
        </FormField>

        <FormField id="unit" label="Unidade de medida" required errors={errors?.unit}>
          {/* key: a <select> only applies defaultValue on mount, and React resets
              the form after a failed submit — remount so the sent unit sticks. */}
          <Select
            key={values.unit}
            id="unit"
            name="unit"
            required
            defaultValue={values.unit}
            invalid={Boolean(errors?.unit)}
            aria-describedby={errors?.unit ? "unit-error" : undefined}
          >
            <option value="" disabled>
              Selecione…
            </option>
            {PRODUCT_UNITS.map((unit) => (
              <option key={unit} value={unit}>
                {PRODUCT_UNIT_LABELS[unit]}
              </option>
            ))}
          </Select>
        </FormField>
      </div>

      <div className="flex flex-col gap-2">
        <p className="text-sm font-medium text-gray-700">Imagens (opcional)</p>
        <p className="text-xs text-gray-500">Até 3 imagens JPEG, PNG ou WebP, com no máximo 2 MB cada (até 4 MB de imagens novas por vez).</p>
        <div className="grid gap-4 sm:grid-cols-3">
          {Array.from({ length: IMAGE_SLOTS }, (_, position) => (
            <ImageSlotInput
              key={position}
              position={position}
              existingImageId={existingImages[position] ?? null}
              errors={errors?.[`image_${position}`]}
            />
          ))}
        </div>
      </div>

      <div className="flex gap-3">
        <Button type="submit" disabled={pending}>
          {pending ? "Salvando…" : submitLabel}
        </Button>
        <ActionButton action={goToScreenAction.bind(null, "produtos")} className={buttonClassName("secondary")}>
          Cancelar
        </ActionButton>
      </div>
    </form>
  );
}
