export type SaleErrorCode =
  | "product_not_found"
  | "customer_not_found"
  | "seller_invalid"
  | "item_not_found"
  | "empty_sale"
  | "no_open_sale"
  | "both_discounts"
  | "discount_too_high"
  | "percent_too_high"
  | "payment_required"
  | "payment_too_many"
  | "payment_noncash_over"
  | "payment_short"
  | "payment_method_invalid";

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
  payment_required: "Informe a forma de pagamento.",
  payment_too_many: "No máximo 10 pagamentos por venda.",
  payment_noncash_over: "Cartão, Pix e outras formas não podem passar do valor da venda — só dinheiro gera troco.",
  payment_short: "O valor pago não cobre o total da venda.",
  payment_method_invalid: "Forma de pagamento inválida ou inativa.",
};

export class SaleError extends Error {
  constructor(public readonly code: SaleErrorCode) {
    super(SALE_ERROR_MESSAGES[code]);
    this.name = "SaleError";
  }
}
