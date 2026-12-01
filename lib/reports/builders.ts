import { formatPhone } from "../customers/format";
import { formatPrice } from "../products/price";
import { PRODUCT_UNIT_LABELS, type ProductUnitCode } from "../products/units";
import { formatLastLogin } from "../users/format";
import { maskCpf } from "../sales/cpf";
import { formatCnpj } from "../companies/cnpj";
import { scaledToString, stringToScaled } from "../sales/decimal";
import { formatSaleDate, formatSaleNumber, SALE_STATUS_LABELS } from "../sales/format";
import { givesChange, PAYMENT_KIND_LABELS, type PaymentKindCode } from "../payment-methods/kinds";
import type { TableReport } from "./table-pdf";

// Pure mapping from records to report tables (testable without PDF or DB).

export interface ReportContext {
  /** Human description of search + filters (undefined = no filter). */
  filterLabel?: string;
  generatedBy: string;
  generatedAt: string;
  total: number;
}

function base(title: string, context: ReportContext): Omit<TableReport, "columns" | "rows"> {
  return {
    title,
    filter: context.filterLabel,
    generatedBy: context.generatedBy,
    generatedAt: context.generatedAt,
    total: context.total,
  };
}

export function buildCustomersReport(
  customers: { name: string; email: string; phone: string | null; active: boolean }[],
  context: ReportContext,
): TableReport {
  return {
    ...base("Relatório de clientes", context),
    columns: [
      { header: "Nome", width: 3 },
      { header: "E-mail", width: 3.4 },
      { header: "Telefone", width: 1.8 },
      { header: "Status", width: 1.1 },
    ],
    rows: customers.map((customer) => [
      customer.name,
      customer.email,
      formatPhone(customer.phone) || "-",
      customer.active ? "Ativo" : "Inativo",
    ]),
  };
}

export function buildProductsReport(
  products: { name: string; code?: string | null; unit: ProductUnitCode; price: string }[],
  context: ReportContext,
): TableReport {
  return {
    ...base("Relatório de produtos", context),
    columns: [
      { header: "Nome", width: 4 },
      { header: "Código", width: 2 },
      { header: "Unidade", width: 2 },
      { header: "Valor", width: 1.6, align: "right" },
    ],
    rows: products.map((product) => [product.name, product.code || "-", PRODUCT_UNIT_LABELS[product.unit], formatPrice(product.price)]),
  };
}

export function buildUsersReport(
  users: { name: string; email: string; active: boolean; lastLoginAt: Date | null }[],
  context: ReportContext,
): TableReport {
  return {
    ...base("Relatório de usuários", context),
    columns: [
      { header: "Nome", width: 2.8 },
      { header: "E-mail", width: 3.2 },
      { header: "Status", width: 1.1 },
      { header: "Último acesso", width: 2 },
    ],
    rows: users.map((user) => [user.name, user.email, user.active ? "Ativo" : "Inativo", formatLastLogin(user.lastLoginAt)]),
  };
}

export function buildSalesReport(
  sales: {
    number: number;
    status: "FINALIZADA" | "CANCELADA";
    customerName: string | null;
    sellerName: string;
    cpf: string | null;
    total: string;
    closedAt: Date | null;
  }[],
  context: ReportContext,
): TableReport {
  // Sum of finalized sales only (cancelled ones are listed, not added up). Exact cents.
  const finalizedCents = sales
    .filter((sale) => sale.status === "FINALIZADA")
    .reduce((sum, sale) => sum + stringToScaled(sale.total, 2), 0n);

  return {
    ...base("Relatório de vendas", context),
    columns: [
      { header: "Nº", width: 1 },
      { header: "Data", width: 1.6 },
      { header: "Cliente", width: 2.6 },
      { header: "Vendedor", width: 2 },
      { header: "Status", width: 1.2 },
      { header: "Total", width: 1.5, align: "right" },
    ],
    rows: [
      ...sales.map((sale) => [
        formatSaleNumber(sale.number),
        formatSaleDate(sale.closedAt),
        // CPF masked (security.md → CPF).
        sale.cpf ? `${sale.customerName ?? "Consumidor final"} (CPF ${maskCpf(sale.cpf)})` : (sale.customerName ?? "Consumidor final"),
        sale.sellerName,
        SALE_STATUS_LABELS[sale.status],
        formatPrice(sale.total),
      ]),
      ["", "", "", "", "Total finalizadas", formatPrice(scaledToString(finalizedCents, 2))],
    ],
  };
}

export function buildCompaniesReport(
  companies: { cnpj: string; legalName: string; tradeName: string | null; city: string; state: string; active: boolean; userCount: number }[],
  context: ReportContext,
): TableReport {
  return {
    ...base("Relatório de empresas", context),
    columns: [
      { header: "Empresa", width: 3 },
      { header: "CNPJ", width: 2 },
      { header: "Cidade/UF", width: 2 },
      { header: "Usuários", width: 1, align: "right" },
      { header: "Status", width: 1 },
    ],
    rows: companies.map((company) => [
      company.tradeName ? `${company.tradeName} (${company.legalName})` : company.legalName,
      formatCnpj(company.cnpj),
      `${company.city}/${company.state}`,
      String(company.userCount),
      company.active ? "Ativa" : "Inativa",
    ]),
  };
}

export function buildPaymentMethodsReport(
  methods: { name: string; kind: PaymentKindCode; active: boolean }[],
  context: ReportContext,
): TableReport {
  return {
    ...base("Relatório de formas de pagamento", context),
    columns: [
      { header: "Nome", width: 3.5 },
      { header: "Tipo", width: 2.5 },
      { header: "Troco", width: 2 },
      { header: "Status", width: 1.2 },
    ],
    rows: methods.map((method) => [
      method.name,
      PAYMENT_KIND_LABELS[method.kind],
      givesChange(method.kind) ? "Calcula troco" : "Valor exato",
      method.active ? "Ativa" : "Inativa",
    ]),
  };
}
