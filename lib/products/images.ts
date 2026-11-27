// Product image rules (agent_docs/business-rules.md → Product images).
// The type is decided by magic bytes, never by the browser-declared MIME type
// or the file extension — a renamed .svg/.html must not be stored as an image.

export const IMAGE_SLOTS = 3;
export const MAX_IMAGE_BYTES = 2 * 1024 * 1024; // 2 MB
export const ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
export type AllowedImageType = (typeof ALLOWED_IMAGE_TYPES)[number];

export interface ValidImage {
  mimeType: AllowedImageType;
  size: number;
  data: Uint8Array<ArrayBuffer>;
}

export type ImageValidation = { ok: true; image: ValidImage } | { ok: false; error: string };

function startsWith(bytes: Uint8Array, signature: number[], offset = 0): boolean {
  if (bytes.length < offset + signature.length) return false;
  return signature.every((byte, index) => bytes[offset + index] === byte);
}

export function detectImageType(bytes: Uint8Array): AllowedImageType | null {
  if (startsWith(bytes, [0xff, 0xd8, 0xff])) return "image/jpeg";
  if (startsWith(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return "image/png";
  // "RIFF" .... "WEBP"
  if (startsWith(bytes, [0x52, 0x49, 0x46, 0x46]) && startsWith(bytes, [0x57, 0x45, 0x42, 0x50], 8)) {
    return "image/webp";
  }
  return null;
}

/**
 * A file input left empty still submits a zero-byte File (its name varies by
 * browser/encoding, so only the size is reliable). A 0-byte upload carries no
 * image either, so both mean "no file in this slot".
 */
export function isEmptyFile(value: FormDataEntryValue | null): boolean {
  return !(value instanceof File) || value.size === 0;
}

export async function validateImageFile(file: File): Promise<ImageValidation> {
  if (file.size === 0) return { ok: false, error: "Arquivo vazio" };
  if (file.size > MAX_IMAGE_BYTES) return { ok: false, error: "A imagem deve ter no máximo 2 MB" };
  const data = new Uint8Array(await file.arrayBuffer());
  const mimeType = detectImageType(data);
  if (!mimeType) return { ok: false, error: "Use uma imagem JPEG, PNG ou WebP" };
  return { ok: true, image: { mimeType, size: data.byteLength, data } };
}
