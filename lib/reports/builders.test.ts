import { describe, expect, it } from "vitest";
import { buildCustomersReport, buildPaymentMethodsReport, buildProductsReport, buildSalesReport, buildUsersReport } from "./builders";

const context = { generatedBy: "Ana", generatedAt: "29/11/2026, 10:00", total: 1 };

describe("report builders", () => {
  it("customers: formatted phone, status, and no filter label by default", () => {
    const report = buildCustomersReport(
      [{ name: "Maria", email: "maria@example.com", phone: "11987654321", active: false }],
      context,
    );
    expect(report.filter).toBeUndefined();
    expect(report.columns.map((c) => c.header)).toEqual(["Nome", "E-mail", "Telefone", "Status"]);
    expect(report.rows).toEqual([["Maria", "maria@example.com", "(11) 98765-4321", "Inativo"]]);
  });

  it("products: unit label and Brazilian price, price column right-aligned", () => {
    const report = buildProductsReport(
      [{ name: "Café", code: "789123", unit: "KG", price: "1234.50" }, { name: "Chá", code: null, unit: "UN", price: "7.00" }],
      { ...context, filterLabel: 'Busca: "caf"' },
    );
    expect(report.filter).toBe('Busca: "caf"');
    expect(report.rows).toEqual([["Café", "789123", "Quilograma (kg)", "R$ 1.234,50"], ["Chá", "-", "Unidade (un)", "R$ 7,00"]]);
    expect(report.columns[3]).toMatchObject({ header: "Valor", align: "right" });
  });

  it("payment methods: kind label and change rule", () => {
    const report = buildPaymentMethodsReport(
      [{ name: "Dinheiro", kind: "DINHEIRO", active: true }, { name: "Vale", kind: "OUTRO", active: false }],
      context,
    );
    expect(report.rows).toEqual([
      ["Dinheiro", "Dinheiro", "Calcula troco", "Ativa"],
      ["Vale", "Outro", "Valor exato", "Inativa"],
    ]);
  });

  it("users: last login formatted and never any password field", () => {
    const report = buildUsersReport(
      [{ name: "Ana", email: "ana@example.com", active: true, lastLoginAt: null }],
      context,
    );
    expect(report.rows).toEqual([["Ana", "ana@example.com", "Ativo", "Nunca"]]);
    expect(JSON.stringify(report)).not.toMatch(/password|hash/i);
  });
});

describe("buildSalesReport", () => {
  const closedAt = new Date("2026-11-30T15:00:00Z");

  it("masks CPF, labels status and sums only finalized sales (exact cents)", () => {
    const report = buildSalesReport(
      [
        { number: 12, status: "FINALIZADA", customerName: "José J.", sellerName: "João", cpf: "12345678909", total: "0.10", closedAt },
        { number: 13, status: "FINALIZADA", customerName: null, sellerName: "João", cpf: null, total: "0.20", closedAt },
        { number: 14, status: "CANCELADA", customerName: null, sellerName: "Ana", cpf: null, total: "99.00", closedAt },
      ],
      { ...context, total: 3 },
    );
    expect(report.rows[0]).toEqual(["000012", "30/11/2026, 12:00", "José J. (CPF ***.456.789-**)", "João", "Finalizada", "R$ 0,10"]);
    expect(report.rows[2]?.[4]).toBe("Cancelada");
    expect(report.rows.at(-1)).toEqual(["", "", "", "", "Total finalizadas", "R$ 0,30"]);
    expect(JSON.stringify(report)).not.toContain("12345678909");
  });
});
