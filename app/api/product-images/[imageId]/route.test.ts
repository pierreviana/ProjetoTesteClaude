import { beforeEach, describe, expect, it, vi } from "vitest";

const getProductImage = vi.hoisted(() => vi.fn());
const getCurrentSession = vi.hoisted(() => vi.fn());
vi.mock("@/lib/products/repository", () => ({ getProductImage }));
vi.mock("@/lib/auth/current-user", () => ({ getCurrentSession }));
const getActiveCompany = vi.hoisted(() => vi.fn());
vi.mock("@/lib/auth/company", () => ({ getActiveCompany }));
const CO = "ccompany00000000000000001";

const { GET } = await import("./route");

const call = (imageId: string) =>
  GET(new Request("http://localhost/api/product-images/x"), { params: Promise.resolve({ imageId }) });

beforeEach(() => {
  vi.clearAllMocks();
  getCurrentSession.mockResolvedValue({ sessionId: "s", user: { id: "u" } });
  getActiveCompany.mockResolvedValue({ id: CO, name: "Empresa" });
});

describe("GET /api/product-images/[imageId]", () => {
  it("returns 401 { error } without a valid session", async () => {
    getCurrentSession.mockResolvedValue(null);
    const response = await call("cmigx1q2w0000abcd1234efgh");
    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({ error: "Authentication required" });
    expect(getProductImage).not.toHaveBeenCalled();
  });

  it("only serves images of the active company's products", async () => {
    getProductImage.mockResolvedValue(null); // image of another company
    const response = await call("cmigx1q2w0000abcd1234efgh");
    expect(getProductImage).toHaveBeenCalledWith(CO, "cmigx1q2w0000abcd1234efgh");
    expect(response.status).toBe(404);
  });

  it("returns 404 when a global user has not chosen a company", async () => {
    getActiveCompany.mockResolvedValue(null);
    expect((await call("cmigx1q2w0000abcd1234efgh")).status).toBe(404);
    expect(getProductImage).not.toHaveBeenCalled();
  });

  it("returns 400 { error } for an invalid id without querying", async () => {
    const response = await call("../../secret");
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: "Invalid image id" });
    expect(getProductImage).not.toHaveBeenCalled();
  });

  it("returns 404 { error } when the image does not exist", async () => {
    getProductImage.mockResolvedValue(null);
    const response = await call("cmigx1q2w0000abcd1234efgh");
    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ error: "Image not found" });
  });

  it("serves the bytes with the stored type and safe, private immutable caching headers", async () => {
    const data = new Uint8Array([0xff, 0xd8, 0xff, 0xe0]);
    getProductImage.mockResolvedValue({ mimeType: "image/jpeg", size: 4, data });
    const response = await call("cmigx1q2w0000abcd1234efgh");
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("image/jpeg");
    expect(response.headers.get("cache-control")).toBe("private, max-age=31536000, immutable");
    expect(response.headers.get("x-content-type-options")).toBe("nosniff");
    expect(new Uint8Array(await response.arrayBuffer())).toEqual(data);
  });
});
