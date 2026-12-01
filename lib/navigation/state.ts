import { z } from "zod";

// Single-URL navigation (agent_docs/architecture.md → Single URL): the address
// bar always shows "/", and the current screen + per-list state (search,
// filters, page, view) live in an httpOnly cookie. This module is pure
// (schema + encode/decode) so it can be tested and used anywhere.

export const ENTITIES = ["clientes", "produtos", "usuarios", "vendas", "empresas", "dashboard", "pagamentos"] as const;
export type Entity = (typeof ENTITIES)[number];

export const SCREENS = [
  "home",
  "dashboard", // sales dashboard (filters kept in lists.dashboard)
  "clientes",
  "clientes-novo",
  "clientes-editar",
  "produtos",
  "produtos-novo",
  "produtos-editar",
  "usuarios",
  "usuarios-novo",
  "usuarios-editar",
  "pagamentos", // payment methods
  "pagamentos-novo",
  "pagamentos-editar",
  "vendas", // sales listing
  "pdv", // "Realizar venda" (point of sale form)
  "empresas", // global users only
  "empresas-novo",
  "empresas-editar",
  "selecionar-empresa", // global users: choose the active company
] as const;
export type Screen = (typeof SCREENS)[number];

export const LIST_VIEWS = ["cartoes", "tabela"] as const;
export type ListView = (typeof LIST_VIEWS)[number];

const listStateSchema = z.object({
  q: z.string().max(120).catch(""),
  page: z.number().int().min(1).max(100_000).catch(1),
  view: z.enum(LIST_VIEWS).catch("cartoes"),
  // Serialized entity filters, parsed again by each entity's filter schema.
  filters: z.record(z.string().max(20), z.string().max(40)).catch({}),
  // Column sort (allowlisted per registry in its repository).
  sort: z
    .object({ field: z.string().regex(/^[a-z]{1,30}$/), dir: z.enum(["asc", "desc"]) })
    .optional()
    .catch(undefined),
});
export type ListState = z.output<typeof listStateSchema>;

export const DEFAULT_LIST_STATE: ListState = { q: "", page: 1, view: "cartoes", filters: {} };

const navStateSchema = z
  .object({
    screen: z.enum(SCREENS).catch("home"),
    id: z.cuid().optional().catch(undefined),
    lists: z.partialRecord(z.enum(ENTITIES), listStateSchema).catch({}),
  })
  // An edit screen without a valid id falls back to that entity's list.
  .transform((state) => {
    if (state.screen.endsWith("-editar") && !state.id) {
      return { ...state, screen: state.screen.replace("-editar", "") as Screen, id: undefined };
    }
    return state.screen.endsWith("-editar") ? state : { ...state, id: undefined };
  });

export type NavState = { screen: Screen; id?: string; lists: Partial<Record<Entity, ListState>> };

export const DEFAULT_NAV_STATE: NavState = { screen: "home", lists: {} };

export function encodeNavState(state: NavState): string {
  return Buffer.from(JSON.stringify(state), "utf8").toString("base64url");
}

/** Never throws: missing, tampered or outdated cookies fall back to defaults. */
export function decodeNavState(raw: string | undefined): NavState {
  if (!raw || raw.length > 4000) return DEFAULT_NAV_STATE;
  try {
    const json: unknown = JSON.parse(Buffer.from(raw, "base64url").toString("utf8"));
    const parsed = navStateSchema.safeParse(json);
    return parsed.success ? parsed.data : DEFAULT_NAV_STATE;
  } catch {
    return DEFAULT_NAV_STATE;
  }
}

export function listStateOf(state: NavState, entity: Entity): ListState {
  return state.lists[entity] ?? DEFAULT_LIST_STATE;
}

export function withScreen(state: NavState, screen: Screen, id?: string): NavState {
  return { ...state, screen, id: screen.endsWith("-editar") ? id : undefined };
}

export function withList(state: NavState, entity: Entity, patch: Partial<ListState>): NavState {
  return { ...state, lists: { ...state.lists, [entity]: { ...listStateOf(state, entity), ...patch } } };
}

/** Which entity a screen belongs to (null for home). */
export function entityOfScreen(screen: Screen): Entity | null {
  const entity = screen.split("-")[0];
  return (ENTITIES as readonly string[]).includes(entity!) ? (entity as Entity) : null;
}
