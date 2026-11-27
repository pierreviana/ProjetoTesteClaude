import type { ProductUnit } from "../generated/prisma/enums";

// Units of measure with pt-BR labels. Kept as plain data (no Prisma runtime) so
// Client Components can import it. Must match `enum ProductUnit` in schema.prisma
// (checked at compile time below).

export const PRODUCT_UNITS = [
  "UN",
  "KG",
  "G",
  "L",
  "ML",
  "M",
  "CM",
  "M2",
  "M3",
  "CX",
  "PCT",
  "DZ",
] as const;

export type ProductUnitCode = (typeof PRODUCT_UNITS)[number];

export const PRODUCT_UNIT_LABELS: Record<ProductUnitCode, string> = {
  UN: "Unidade (un)",
  KG: "Quilograma (kg)",
  G: "Grama (g)",
  L: "Litro (L)",
  ML: "Mililitro (mL)",
  M: "Metro (m)",
  CM: "Centímetro (cm)",
  M2: "Metro quadrado (m²)",
  M3: "Metro cúbico (m³)",
  CX: "Caixa (cx)",
  PCT: "Pacote (pct)",
  DZ: "Dúzia (dz)",
};

export const PRODUCT_UNIT_SHORT: Record<ProductUnitCode, string> = {
  UN: "un",
  KG: "kg",
  G: "g",
  L: "L",
  ML: "mL",
  M: "m",
  CM: "cm",
  M2: "m²",
  M3: "m³",
  CX: "cx",
  PCT: "pct",
  DZ: "dz",
};

// Compile-time guard: fails `tsc` if this list and the Prisma enum diverge.
type Same<A, B> = [A] extends [B] ? ([B] extends [A] ? true : false) : false;
const unitsMatchPrismaEnum: Same<ProductUnitCode, ProductUnit> = true;
void unitsMatchPrismaEnum;
