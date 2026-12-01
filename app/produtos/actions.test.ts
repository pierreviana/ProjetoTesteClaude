import { beforeEach, describe, expect, it, vi } from "vitest";
import { ProductNotFoundError } from "@/lib/products/errors";

// Server Actions tested as plain async functions; repository and Next.js APIs mocked.

const repo = vi.hoisted(() => ({ createProduct: vi.fn(), updateProduct: vi.fn(), deleteProduct: vi.fn() }));
const updateTag = vi.hoisted(() => vi.fn());

class RedirectSignal extends Error {
  constructor(public url: string) {
    super(`redirect:${url}`);
  }
}

vi.mock("@/lib/products/repository", () => repo);
const requireSession = vi.hoisted(() => vi.fn());
// Multi-company: actions get the session + server-resolved active company.
const COMPANY = "ccompanyactive00000000001";
vi.mock("@/lib/auth/company", () => ({
  requireCompanyContext: async () => ({ session: await requireSession(), company: { id: COMPANY, name: "Empresa" } }),
  isGlobal: (session: { user: { role?: string } }) => session.user.role === "GLOBAL",
  userScopeFor: (context: { session: { user: { role?: string } }; company: { id: string } }) => ({
    kind: context.session.user.role === "GLOBAL" ? "global" : "company",
    companyId: context.company.id,
  }),
}));
vi.mock("next/cache", () => ({ updateTag }));
// Single URL: actions finish with navigate() (nav-state cookie + redirect to "/").
vi.mock("@/lib/navigation/server", () => ({
  navigate: (update: (state: { screen: string; lists: object }) => { screen: string }) => {
    const next = update({ screen: "home", lists: {} });
    throw Object.assign(new Error("navigate"), { url: "/", screen: next.screen });
  },
}));

vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new RedirectSignal(url);
  },
}));

const { createProductAction, updateProductAction, deleteProductAction } = await import("./actions");

const VALID_ID = "cmigx1q2w0000abcd1234efgh";
const idle = { ok: true } as const;
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2]);
const SVG = new TextEncoder().encode("<svg></svg>");

function form(fields: Record<string, string | File>): FormData {
  const data = new FormData();
  for (const [key, value] of Object.entries(fields)) data.set(key, value);
  // Untouched file inputs are still submitted as empty files.
  for (const slot of [0, 1, 2]) if (!data.has(`image_${slot}`)) data.set(`image_${slot}`, new File([], ""));
  return data;
}

const validFields = { name: " Café ", description: "", price: "1.234,50", unit: "KG" };

beforeEach(() => {
  vi.clearAllMocks();
  requireSession.mockResolvedValue({ sessionId: "s", user: { id: "u" } });
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("authentication", () => {
  it("redirects to / (login screen) without a session before validating or writing", async () => {
    requireSession.mockImplementation(() => {
      throw new RedirectSignal("/");
    });
    await expect(createProductAction(idle, form(validFields))).rejects.toMatchObject({ url: "/" });
    expect(Object.values(repo).some((fn) => fn.mock.calls.length > 0)).toBe(false);
  });
});

describe("createProductAction", () => {
  it("returns field errors for invalid text fields and never saves", async () => {
    const result = await createProductAction(idle, form({ name: "", price: "abc", unit: "TON" }));
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(Object.keys(result.fieldErrors ?? {}).sort()).toEqual(["name", "price", "unit"]);
    expect(repo.createProduct).not.toHaveBeenCalled();
  });

  it("rejects a disguised SVG in an image slot and warns that files must be re-selected", async () => {
    const result = await createProductAction(
      idle,
      form({ ...validFields, image_1: new File([SVG], "foto.png", { type: "image/png" }) }),
    );
    expect(result).toMatchObject({
      ok: false,
      fieldErrors: { image_1: ["Use uma imagem JPEG, PNG ou WebP"] },
      message: "Selecione as imagens novamente antes de salvar.",
    });
    expect(repo.createProduct).not.toHaveBeenCalled();
  });

  it("new images over 4 MB in total are refused (Vercel 4.5 MB body limit), each 2 MB file valid", async () => {
    const big = () => {
      const bytes = new Uint8Array(1_500_000);
      bytes.set(PNG);
      return new File([bytes], "grande.png");
    };
    const result = await createProductAction(idle, form({ ...validFields, image_0: big(), image_1: big(), image_2: big() }));
    expect(result).toMatchObject({ ok: false, fieldErrors: { image_0: [expect.stringContaining("4 MB")], image_2: [expect.stringContaining("4 MB")] } });
    expect(repo.createProduct).not.toHaveBeenCalled();
  });

  it("returns a generic message for unexpected errors without leaking details", async () => {
    repo.createProduct.mockRejectedValue(new Error("password authentication failed"));
    const result = await createProductAction(idle, form(validFields));
    expect(result).toMatchObject({ ok: false, message: expect.stringContaining("Não foi possível") });
    expect(JSON.stringify(result)).not.toContain("password");
  });

  it("saves normalized data with validated images, invalidates the list and redirects", async () => {
    repo.createProduct.mockResolvedValue("new-id");
    await expect(
      createProductAction(idle, form({ ...validFields, image_2: new File([PNG], "a.png") })),
    ).rejects.toMatchObject({ url: "/", screen: "produtos" });

    const [companyId, data, changes] = repo.createProduct.mock.calls[0];
    expect(companyId).toBe(COMPANY);
    expect(data).toEqual({ name: "CAFÉ", code: null, description: null, price: "1234.50", unit: "KG" });
    expect(changes.map((c: { position: number; image: unknown }) => [c.position, c.image !== null])).toEqual([
      [0, false],
      [1, false],
      [2, true],
    ]);
    expect(changes[2].image).toMatchObject({ mimeType: "image/png", size: PNG.length });
    expect(updateTag).toHaveBeenCalledWith("products");
  });
});

describe("updateProductAction", () => {
  it("rejects a malformed id before anything else", async () => {
    const result = await updateProductAction("1 OR 1=1", idle, form(validFields));
    expect(result).toMatchObject({ ok: false, message: expect.stringContaining("não encontrado") });
    expect(repo.updateProduct).not.toHaveBeenCalled();
  });

  it("returns a not-found message for a nonexistent product", async () => {
    repo.updateProduct.mockRejectedValue(new ProductNotFoundError(VALID_ID));
    const result = await updateProductAction(VALID_ID, idle, form(validFields));
    expect(result).toMatchObject({ ok: false, message: expect.stringContaining("não encontrado") });
    expect(updateTag).not.toHaveBeenCalled();
  });

  it("passes remove flags, invalidates list + detail and redirects", async () => {
    repo.updateProduct.mockResolvedValue(undefined);
    await expect(
      updateProductAction(VALID_ID, idle, form({ ...validFields, remove_0: "on" })),
    ).rejects.toMatchObject({ url: "/", screen: "produtos" });
    const [companyId, id, , changes] = repo.updateProduct.mock.calls[0];
    expect(companyId).toBe(COMPANY);
    expect(id).toBe(VALID_ID);
    expect(changes[0]).toEqual({ position: 0, remove: true, image: null });
    expect(updateTag).toHaveBeenCalledWith("products");
    expect(updateTag).toHaveBeenCalledWith(`product:${VALID_ID}`);
  });
});

describe("deleteProductAction", () => {
  it("rejects malformed ids", async () => {
    for (const id of [undefined, 1, "", "nope!"]) expect(await deleteProductAction(id)).toMatchObject({ ok: false });
    expect(repo.deleteProduct).not.toHaveBeenCalled();
  });

  it("returns a not-found message for a nonexistent product", async () => {
    repo.deleteProduct.mockRejectedValue(new ProductNotFoundError(VALID_ID));
    expect(await deleteProductAction(VALID_ID)).toMatchObject({ ok: false, message: expect.stringContaining("não encontrado") });
  });

  it("deletes, invalidates list + detail and redirects", async () => {
    repo.deleteProduct.mockResolvedValue(undefined);
    await expect(deleteProductAction(VALID_ID)).rejects.toMatchObject({ url: "/", screen: "produtos" });
    expect(updateTag).toHaveBeenCalledWith("products");
    expect(updateTag).toHaveBeenCalledWith(`product:${VALID_ID}`);
  });
});
