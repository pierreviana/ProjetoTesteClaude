export type SaleErrorCode =
  | "product_not_found"
  | "customer_not_found"
  | "seller_invalid"
  | "item_not_found"
  | "empty_sale"
  | "no_open_sale"
  | "both_discounts"
  | "discount_too_high"
  | "percent_too_high";

export const SALE_ERROR_MESSAGES: Record<SaleErrorCode, string> = {
  product_not_found: "Produto não encontrado. Ele pode ter sido excluído.",
  customer_not_found: "Cliente não encontrado. Ele pode ter sido excluído.",
  seller_invalid: "Selecione um vendedor ativo.",
  item_not_found: "Item não encontrado na venda.",
  empty_sale: "Adicione ao menos um item antes de finalizar.",
  no_open_sale: "Não há venda em andamento.",
  both_discounts: "Informe o desconto em % ou em R$, não os dois.",
  discount_too_high: "O desconto não pode ser maior que o valor do item.",
  percent_too_high: "O desconto não pode passar de 100%.",
};

export class SaleError extends Error {
  constructor(public readonly code: SaleErrorCode) {
    super(SALE_ERROR_MESSAGES[code]);
    this.name = "SaleError";
  }
}
