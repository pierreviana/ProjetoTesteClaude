import { beforeEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_NAV_STATE, type NavState } from "@/lib/navigation/state";

// Navigation actions: validate every argument, require a session and update
// the server-side navigation state (the address bar stays "/").

const mocks = vi.hoisted(() => ({ requireSession: vi.fn(), saved: [] as NavState[], current: null as NavState | null }));

vi.mock("@/lib/auth/current-user", () => ({ requireSession: mocks.requireSession }));
vi.mock("@/lib/navigation/server", () => ({
  navigate: async (update: (state: NavState) => NavState) => {
    const next = update(mocks.current ?? DEFAULT_NAV_STATE);
    mocks.saved.push(next);
    throw Object.assign(new Error("navigate"), { url: "/" });
  },
}));

const { goToScreenAction, applyListFiltersAction, clearListFiltersAction, setListPageAction, setListViewAction, setListSortAction } =
  await import("./navigation");

const ID = "cmigx1q2w0000abcd1234efgh";
const last = () => mocks.saved.at(-1)!;

beforeEach(() => {
  vi.clearAllMocks();
  mocks.saved = [];
  mocks.current = null;
  mocks.requireSession.mockResolvedValue({ user: { id: "u" } });
});

function form(fields: Record<string, string>): FormData {
  const data = new FormData();
  for (const [key, value] of Object.entries(fields)) data.set(key, value);
  return data;
}

describe("goToScreenAction", () => {
  it("requires a session before changing anything", async () => {
    mocks.requireSession.mockRejectedValue(Object.assign(new Error("redirect"), { url: "/" }));
    await expect(goToScreenAction("clientes")).rejects.toMatchObject({ url: "/" });
    expect(mocks.saved).toHaveLength(0);
  });

  it("goes to a screen; edit screens keep a valid id", async () => {
    await expect(goToScreenAction("produtos-editar", ID)).rejects.toMatchObject({ url: "/" });
    expect(last()).toMatchObject({ screen: "produtos-editar", id: ID });
  });

  it("unknown screens fall back to home; a FormData in the id slot is ignored", async () => {
    await goToScreenAction("admin").catch(() => {});
    expect(last().screen).toBe("home");
    await goToScreenAction("clientes", new FormData()).catch(() => {});
    expect(last()).toMatchObject({ screen: "clientes", id: undefined });
  });
});

describe("list actions", () => {
  it("applying filters validates them, resets to page 1 and keeps the view", async () => {
    mocks.current = { screen: "clientes", lists: { clientes: { q: "", page: 5, view: "tabela", filters: {} } } };
    await applyListFiltersAction("clientes", form({ q: "  ana  ", status: "ativos", telefone: "talvez", extra: "x" })).catch(() => {});
    expect(last().lists.clientes).toEqual({ q: "ana", page: 1, view: "tabela", filters: { status: "ativos" } });
  });

  it("product price filters are normalized", async () => {
    await applyListFiltersAction("produtos", form({ q: "", precoMin: "1.234,5" })).catch(() => {});
    expect(last().lists.produtos?.filters).toEqual({ precoMin: "1234,50" });
  });

  it("clear, page and view actions", async () => {
    mocks.current = { screen: "usuarios", lists: { usuarios: { q: "x", page: 2, view: "cartoes", filters: { acesso: "nunca" } } } };
    await clearListFiltersAction("usuarios").catch(() => {});
    expect(last().lists.usuarios).toEqual({ q: "", page: 1, view: "cartoes", filters: {} });

    await setListPageAction("usuarios", 7).catch(() => {});
    expect(last().lists.usuarios?.page).toBe(7);
    await setListPageAction("usuarios", -3).catch(() => {});
    expect(last().lists.usuarios?.page).toBe(1);

    await setListViewAction("usuarios", "tabela").catch(() => {});
    expect(last().lists.usuarios?.view).toBe("tabela");
    await setListViewAction("usuarios", "grid").catch(() => {});
    expect(last().lists.usuarios?.view).toBe("cartoes");
  });

  it("rejects an unknown entity", async () => {
    await expect(clearListFiltersAction("pedidos")).rejects.toThrow();
    expect(mocks.saved).toHaveLength(0);
  });
});

describe("setListSortAction", () => {
  it("toggles the column direction and goes back to page 1", async () => {
    mocks.current = { screen: "clientes", lists: { clientes: { q: "", page: 3, view: "tabela", filters: {}, sort: { field: "nome", dir: "asc" } } } };
    await setListSortAction("clientes", "nome").catch(() => {});
    expect(last().lists.clientes).toMatchObject({ page: 1, sort: { field: "nome", dir: "desc" } });
  });

  it("ignores malformed fields (nothing saved)", async () => {
    await setListSortAction("clientes", "name; drop").catch(() => {});
    await setListSortAction("clientes", 42).catch(() => {});
    expect(mocks.saved).toHaveLength(0);
  });
});
