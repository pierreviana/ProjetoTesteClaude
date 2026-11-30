import { describe, expect, it } from "vitest";
import {
  DEFAULT_NAV_STATE,
  decodeNavState,
  encodeNavState,
  entityOfScreen,
  listStateOf,
  withList,
  withScreen,
} from "./state";

const ID = "cmigx1q2w0000abcd1234efgh";

describe("nav state cookie", () => {
  it("round-trips a full state", () => {
    const state = withList(withScreen(DEFAULT_NAV_STATE, "produtos-editar", ID), "produtos", {
      q: "café",
      page: 3,
      view: "tabela",
      filters: { unidade: "KG" },
    });
    expect(decodeNavState(encodeNavState(state))).toEqual(state);
  });

  it("falls back to home for missing, garbage or oversized cookies", () => {
    for (const raw of [undefined, "", "not-base64!", Buffer.from("{bad json").toString("base64url"), "a".repeat(5000)]) {
      expect(decodeNavState(raw)).toEqual(DEFAULT_NAV_STATE);
    }
  });

  it("ignores invalid fields instead of failing (tampered cookie)", () => {
    const raw = Buffer.from(
      JSON.stringify({ screen: "admin", lists: { clientes: { q: "x".repeat(500), page: -1, view: "grid", filters: 5 } } }),
    ).toString("base64url");
    expect(decodeNavState(raw)).toEqual({
      screen: "home",
      id: undefined,
      lists: { clientes: { q: "", page: 1, view: "cartoes", filters: {} } },
    });
  });

  it("an edit screen without a valid id falls back to the list", () => {
    const raw = Buffer.from(JSON.stringify({ screen: "usuarios-editar", id: "../etc" })).toString("base64url");
    expect(decodeNavState(raw).screen).toBe("usuarios");
  });

  it("drops the id on non-edit screens", () => {
    expect(withScreen({ screen: "clientes-editar", id: ID, lists: {} }, "clientes").id).toBeUndefined();
  });
});

describe("helpers", () => {
  it("withList merges into the entity's previous list state", () => {
    const a = withList(DEFAULT_NAV_STATE, "clientes", { q: "ana" });
    const b = withList(a, "clientes", { page: 2 });
    expect(listStateOf(b, "clientes")).toEqual({ q: "ana", page: 2, view: "cartoes", filters: {} });
    expect(listStateOf(b, "produtos").q).toBe("");
  });

  it("entityOfScreen", () => {
    expect(entityOfScreen("home")).toBeNull();
    expect(entityOfScreen("produtos-novo")).toBe("produtos");
  });
});
