import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ requireGlobalSession: vi.fn(), setSessionActiveCompany: vi.fn(), findUnique: vi.fn(), saved: [] as unknown[] }));
vi.mock("@/lib/auth/company", () => ({ requireGlobalSession: mocks.requireGlobalSession }));
vi.mock("@/lib/auth/session", () => ({ setSessionActiveCompany: mocks.setSessionActiveCompany }));
vi.mock("@/lib/prisma", () => ({ prisma: { company: { findUnique: mocks.findUnique } } }));
vi.mock("@/lib/navigation/server", () => ({
  navigate: (update: (s: { screen: string; lists: object }) => unknown) => {
    mocks.saved.push(update({ screen: "clientes", lists: { clientes: { q: "x" } } }));
    throw Object.assign(new Error("navigate"), { url: "/" });
  },
}));

const { selectCompanyAction } = await import("./company");
const CO = "ccompany00000000000000001";

beforeEach(() => {
  vi.resetAllMocks();
  mocks.saved = [];
  mocks.requireGlobalSession.mockResolvedValue({ sessionId: "s1", user: { role: "GLOBAL" } });
});

describe("selectCompanyAction", () => {
  it("only global users can choose (company users are sent away first)", async () => {
    mocks.requireGlobalSession.mockRejectedValue(Object.assign(new Error("redirect"), { url: "/" }));
    await expect(selectCompanyAction(CO)).rejects.toMatchObject({ url: "/" });
    expect(mocks.setSessionActiveCompany).not.toHaveBeenCalled();
  });

  it("stores the company in the DB session and resets screens/list states", async () => {
    mocks.findUnique.mockResolvedValue({ id: CO });
    await expect(selectCompanyAction(CO)).rejects.toMatchObject({ url: "/" });
    expect(mocks.setSessionActiveCompany).toHaveBeenCalledWith("s1", CO);
    expect(mocks.saved.at(-1)).toEqual({ screen: "home", lists: {} });
  });

  it("an unknown or malformed id does not change the company", async () => {
    mocks.findUnique.mockResolvedValue(null);
    await selectCompanyAction(CO).catch(() => {});
    await selectCompanyAction("../x").catch(() => {});
    expect(mocks.setSessionActiveCompany).not.toHaveBeenCalled();
  });
});
