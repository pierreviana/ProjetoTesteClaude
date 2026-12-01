"use server";

import { updateTag } from "next/cache";
import { requireCompanyContext } from "@/lib/auth/company";
import { navigate } from "@/lib/navigation/server";
import { withScreen } from "@/lib/navigation/state";
import { DuplicateProductCodeError, ProductNotFoundError } from "@/lib/products/errors";
import { UPLOAD_TOTAL_MESSAGE, uploadTotalTooLarge, validateImageFile } from "@/lib/products/images";
import { createProduct, deleteProduct, updateProduct, type ImageSlotChange } from "@/lib/products/repository";
import {
  createProductSchema,
  imageSlotsFromForm,
  productFormToObject,
  productIdSchema,
  toFieldErrors,
  updateProductSchema,
  type ImageSlotRequest,
} from "@/lib/products/schema";
import { PRODUCTS_TAG, productTag } from "./cache-tags";
import type { ProductFormState } from "./form-state";

// Server Actions are public endpoints (gotchas #2/#11/#5): every action first
// requires a valid session and the server-resolved active company (every
// write is scoped to it — security.md → Multi-company isolation), then
// validates every input — id, text fields and each uploaded file.
// Request body size is capped by experimental.serverActions.bodySizeLimit
// (4.5 MB, same as Vercel) and new images by MAX_UPLOAD_TOTAL_BYTES.

const NOT_FOUND_MESSAGE = "Produto não encontrado. Ele pode ter sido excluído.";
const UNEXPECTED_MESSAGE = "Não foi possível salvar o produto. Tente novamente.";
const FILES_LOST_HINT = "Selecione as imagens novamente antes de salvar.";

function submittedValues(formData: FormData): Record<string, string> {
  const get = (key: string): string => {
    const value = formData.get(key);
    return typeof value === "string" ? value : "";
  };
  return { name: get("name"), code: get("code"), description: get("description"), price: get("price"), unit: get("unit") };
}

/** Validates every uploaded file; returns per-slot field errors or the changes to apply. */
async function validateImageSlots(
  slots: ImageSlotRequest[],
): Promise<{ ok: true; changes: ImageSlotChange[] } | { ok: false; fieldErrors: Record<string, string[]> }> {
  const fieldErrors: Record<string, string[]> = {};
  const changes: ImageSlotChange[] = [];
  const withFile = slots.filter((slot) => slot.file);
  if (uploadTotalTooLarge(withFile.map((slot) => slot.file!.size))) {
    for (const slot of withFile) fieldErrors[`image_${slot.position}`] = [UPLOAD_TOTAL_MESSAGE];
    return { ok: false, fieldErrors };
  }
  for (const slot of slots) {
    if (!slot.file) {
      changes.push({ position: slot.position, remove: slot.remove, image: null });
      continue;
    }
    const result = await validateImageFile(slot.file);
    if (result.ok) changes.push({ position: slot.position, remove: slot.remove, image: result.image });
    else fieldErrors[`image_${slot.position}`] = [result.error];
  }
  return Object.keys(fieldErrors).length ? { ok: false, fieldErrors } : { ok: true, changes };
}

function hasFiles(slots: ImageSlotRequest[]): boolean {
  return slots.some((slot) => slot.file !== null);
}

function failure(
  values: Record<string, string>,
  slots: ImageSlotRequest[],
  extra: { fieldErrors?: Record<string, string[]>; message?: string },
): ProductFormState {
  // Browsers cannot re-fill file inputs, so warn when chosen files were lost.
  const message = extra.message ?? (hasFiles(slots) ? FILES_LOST_HINT : undefined);
  return { ok: false, values, ...extra, message };
}

export async function createProductAction(
  _prevState: ProductFormState,
  formData: FormData,
): Promise<ProductFormState> {
  const { company } = await requireCompanyContext();
  const values = submittedValues(formData);
  const slots = imageSlotsFromForm(formData);

  const parsed = createProductSchema.safeParse(productFormToObject(formData));
  const images = await validateImageSlots(slots);
  if (!parsed.success || !images.ok) {
    return failure(values, slots, {
      fieldErrors: {
        ...(parsed.success ? {} : toFieldErrors(parsed.error)),
        ...(images.ok ? {} : images.fieldErrors),
      },
    });
  }

  try {
    await createProduct(company.id, parsed.data, images.changes);
  } catch (error) {
    if (error instanceof DuplicateProductCodeError) return failure(values, slots, { fieldErrors: { code: [error.message] } });
    console.error("[products] unexpected create error", error);
    return failure(values, slots, { message: UNEXPECTED_MESSAGE });
  }

  updateTag(PRODUCTS_TAG);
  // Back to the list (single URL: navigation state + redirect to "/"). Throws: keep outside try/catch.
  return navigate((state) => withScreen(state, "produtos"));
}

export async function updateProductAction(
  id: unknown,
  _prevState: ProductFormState,
  formData: FormData,
): Promise<ProductFormState> {
  const { company } = await requireCompanyContext();
  const values = submittedValues(formData);
  const slots = imageSlotsFromForm(formData);

  const parsedId = productIdSchema.safeParse(id);
  if (!parsedId.success) return failure(values, slots, { message: NOT_FOUND_MESSAGE });

  const parsed = updateProductSchema.safeParse(productFormToObject(formData));
  const images = await validateImageSlots(slots);
  if (!parsed.success || !images.ok) {
    return failure(values, slots, {
      fieldErrors: {
        ...(parsed.success ? {} : toFieldErrors(parsed.error)),
        ...(images.ok ? {} : images.fieldErrors),
      },
    });
  }

  try {
    await updateProduct(company.id, parsedId.data, parsed.data, images.changes);
  } catch (error) {
    if (error instanceof ProductNotFoundError) return failure(values, slots, { message: NOT_FOUND_MESSAGE });
    if (error instanceof DuplicateProductCodeError) return failure(values, slots, { fieldErrors: { code: [error.message] } });
    console.error("[products] unexpected update error", error);
    return failure(values, slots, { message: UNEXPECTED_MESSAGE });
  }

  updateTag(PRODUCTS_TAG);
  updateTag(productTag(parsedId.data));
  // Back to the list (single URL: navigation state + redirect to "/"). Throws: keep outside try/catch.
  return navigate((state) => withScreen(state, "produtos"));
}

export async function deleteProductAction(id: unknown): Promise<ProductFormState> {
  const { company } = await requireCompanyContext();
  const parsedId = productIdSchema.safeParse(id);
  if (!parsedId.success) return { ok: false, message: NOT_FOUND_MESSAGE };

  try {
    await deleteProduct(company.id, parsedId.data);
  } catch (error) {
    if (error instanceof ProductNotFoundError) return { ok: false, message: NOT_FOUND_MESSAGE };
    console.error("[products] unexpected delete error", error);
    return { ok: false, message: "Não foi possível excluir o produto. Tente novamente." };
  }

  updateTag(PRODUCTS_TAG);
  updateTag(productTag(parsedId.data));
  // Back to the list (single URL: navigation state + redirect to "/"). Throws: keep outside try/catch.
  return navigate((state) => withScreen(state, "produtos"));
}
