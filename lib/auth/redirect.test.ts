import { describe, expect, it } from "vitest";
import { safeNextPath } from "./redirect";

describe("safeNextPath", () => {
  it.each(["/clientes", "/produtos?q=caf&page=2", "/usuarios/abc/editar"])("keeps same-site path %s", (path) => {
    expect(safeNextPath(path)).toBe(path);
  });

  it.each([
    undefined,
    null,
    42,
    "",
    "https://evil.example",
    "//evil.example",
    "/\\evil.example",
    "/\t/evil.example",
    "javascript:alert(1)",
    "clientes",
    "/login",
    "/login?next=/x",
  ])("falls back to / for %s", (value) => {
    expect(safeNextPath(value)).toBe("/");
  });
});
