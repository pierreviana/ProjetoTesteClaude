import { describe, expect, it } from "vitest";
import { nextSort, resolveOrderBy } from "./sorting";

const allowed = {
  nome: (dir: "asc" | "desc") => [{ name: dir }],
  telefone: (dir: "asc" | "desc") => [{ phone: { sort: dir, nulls: "last" } }],
};
const fallback = [{ createdAt: "desc" }, { id: "desc" }];

describe("resolveOrderBy", () => {
  it("uses the allowlisted column plus a stable tiebreaker", () => {
    expect(resolveOrderBy<object>(allowed, { field: "nome", dir: "desc" }, fallback, { id: "asc" })).toEqual([{ name: "desc" }, { id: "asc" }]);
  });

  it("falls back to the default order for no sort or unknown/forged keys", () => {
    expect(resolveOrderBy<object>(allowed, undefined, fallback, { id: "asc" })).toBe(fallback);
    expect(resolveOrderBy<object>(allowed, { field: "passwordHash", dir: "asc" }, fallback, { id: "asc" })).toBe(fallback);
    expect(resolveOrderBy<object>(allowed, { field: "__proto__", dir: "asc" }, fallback, { id: "asc" })).toBe(fallback);
    expect(resolveOrderBy<object>(allowed, { field: "toString", dir: "asc" }, fallback, { id: "asc" })).toBe(fallback);
  });
});

describe("nextSort", () => {
  it("new column starts ascending; same column flips", () => {
    expect(nextSort(undefined, "nome")).toEqual({ field: "nome", dir: "asc" });
    expect(nextSort({ field: "nome", dir: "asc" }, "nome")).toEqual({ field: "nome", dir: "desc" });
    expect(nextSort({ field: "nome", dir: "desc" }, "nome")).toEqual({ field: "nome", dir: "asc" });
    expect(nextSort({ field: "nome", dir: "desc" }, "email")).toEqual({ field: "email", dir: "asc" });
  });
});
