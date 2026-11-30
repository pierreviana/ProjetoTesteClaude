import Image from "next/image";

// Rendered inside ProductForm (a Client Component); has no state of its own.

export interface ImageSlotInputProps {
  position: number;
  existingImageId: string | null;
  errors?: string[];
}

export function ImageSlotInput({ position, existingImageId, errors }: ImageSlotInputProps) {
  const id = `image_${position}`;
  const hasError = Boolean(errors?.length);
  return (
    <fieldset className={`flex flex-col gap-2 rounded-2xl p-3 ring-1 ${hasError ? "ring-red-300" : "ring-gray-100"}`}>
      <legend className="px-1 font-display text-sm font-medium text-ink">Imagem {position + 1}</legend>

      {existingImageId ? (
        <Image
          src={`/api/product-images/${existingImageId}`}
          alt={`Imagem ${position + 1} atual`}
          width={160}
          height={160}
          unoptimized
          className="aspect-square w-full rounded-lg object-cover"
        />
      ) : (
        <div className="flex aspect-square w-full items-center justify-center rounded-md bg-gray-100 text-xs text-gray-400">
          Vazio
        </div>
      )}

      <label htmlFor={id} className="text-xs text-gray-500">
        {existingImageId ? "Substituir por:" : "Enviar imagem:"}
      </label>
      <input
        id={id}
        name={id}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        aria-invalid={hasError || undefined}
        aria-describedby={hasError ? `${id}-error` : undefined}
        className="block w-full text-xs text-gray-700 file:mr-2 file:rounded file:border-0 file:bg-gray-100 file:px-2 file:py-1 file:text-xs file:font-medium hover:file:bg-gray-100"
      />

      {existingImageId ? (
        <label className="flex items-center gap-2 text-xs text-gray-700">
          <input type="checkbox" name={`remove_${position}`} className="size-3.5 accent-red-600" />
          Remover esta imagem
        </label>
      ) : null}

      {hasError ? (
        <ul id={`${id}-error`} className="text-xs text-red-600" aria-live="polite">
          {errors!.map((message) => (
            <li key={message}>{message}</li>
          ))}
        </ul>
      ) : null}
    </fieldset>
  );
}
