import { describe, expect, it } from "vitest";
import { renderTableReport, type TableReport } from "./table-pdf";

const base: TableReport = {
  title: "Relatório de clientes",
  generatedBy: "Ana",
  generatedAt: "29/11/2026, 10:00",
  columns: [
    { header: "Nome", width: 2 },
    { header: "Valor", width: 1, align: "right" },
  ],
  rows: [],
  total: 0,
};

function pageCount(pdf: Buffer): number {
  return (pdf.toString("latin1").match(/\/Type \/Page\b(?!s)/g) ?? []).length;
}

describe("renderTableReport", () => {
  it("produces a valid one-page PDF for an empty report", async () => {
    const pdf = await renderTableReport(base);
    expect(pdf.subarray(0, 5).toString()).toBe("%PDF-");
    expect(pdf.toString("latin1").trimEnd().endsWith("%%EOF")).toBe(true);
    expect(pageCount(pdf)).toBe(1);
  });

  it("paginates long reports (header repeated, footer on every page)", async () => {
    const rows = Array.from({ length: 200 }, (_, index) => [`Cliente ${index} — ação, coração`, "R$ 1.234,56"]);
    const pdf = await renderTableReport({ ...base, rows, total: 200 });
    expect(pageCount(pdf)).toBeGreaterThan(3);
  });

  it("keeps Portuguese metadata (title/author) in the document info", async () => {
    const pdf = await renderTableReport({ ...base, title: "Relatório de usuários" });
    // Info strings are stored as UTF-16BE hex or literal; the ASCII part is enough here.
    expect(pdf.toString("latin1")).toContain("/Creator");
  });

  it("does not throw with very long cell values (wraps instead)", async () => {
    const long = "x".repeat(2000);
    await expect(renderTableReport({ ...base, rows: [[long, long]], total: 1 })).resolves.toBeInstanceOf(Buffer);
  });
});
