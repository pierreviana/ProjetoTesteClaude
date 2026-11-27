import { describe, expect, it } from "vitest";
import { detectImageType, isEmptyFile, MAX_IMAGE_BYTES, validateImageFile } from "./images";

const JPEG = [0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0];
const PNG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0];
const WEBP = [0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50];
const SVG = Array.from(new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg"></svg>'));

function file(bytes: number[], name = "x.png", type = "image/png"): File {
  return new File([new Uint8Array(bytes)], name, { type });
}

describe("detectImageType", () => {
  it("detects JPEG, PNG and WebP by magic bytes", () => {
    expect(detectImageType(new Uint8Array(JPEG))).toBe("image/jpeg");
    expect(detectImageType(new Uint8Array(PNG))).toBe("image/png");
    expect(detectImageType(new Uint8Array(WEBP))).toBe("image/webp");
  });

  it("rejects SVG, truncated and unknown content", () => {
    expect(detectImageType(new Uint8Array(SVG))).toBeNull();
    expect(detectImageType(new Uint8Array([0xff, 0xd8]))).toBeNull();
    expect(detectImageType(new Uint8Array([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x41, 0x56, 0x49, 0x20]))).toBeNull();
  });
});

describe("validateImageFile", () => {
  it("uses the real content, not the declared type or extension", async () => {
    const disguisedSvg = await validateImageFile(file(SVG, "photo.png", "image/png"));
    expect(disguisedSvg).toEqual({ ok: false, error: "Use uma imagem JPEG, PNG ou WebP" });

    const realJpegNamedTxt = await validateImageFile(file(JPEG, "notes.txt", "text/plain"));
    expect(realJpegNamedTxt).toMatchObject({ ok: true, image: { mimeType: "image/jpeg", size: JPEG.length } });
  });

  it("rejects files over 2 MB and empty files", async () => {
    const big = new File([new Uint8Array(MAX_IMAGE_BYTES + 1)], "big.png");
    expect(await validateImageFile(big)).toEqual({ ok: false, error: "A imagem deve ter no máximo 2 MB" });
    expect(await validateImageFile(file([]))).toMatchObject({ ok: false });
  });

  it("accepts exactly 2 MB", async () => {
    const bytes = new Uint8Array(MAX_IMAGE_BYTES);
    bytes.set(PNG);
    expect(await validateImageFile(new File([bytes], "max.png"))).toMatchObject({ ok: true });
  });
});

describe("isEmptyFile", () => {
  it("treats an untouched file input as empty", () => {
    expect(isEmptyFile(new File([], ""))).toBe(true);
    // Real browsers may send a name (e.g. "blob") for an empty input.
    expect(isEmptyFile(new File([], "blob"))).toBe(true);
    expect(isEmptyFile(null)).toBe(true);
    expect(isEmptyFile("text")).toBe(true);
    expect(isEmptyFile(file(PNG))).toBe(false);
  });
});
