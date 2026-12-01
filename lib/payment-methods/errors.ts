export const DUPLICATE_PAYMENT_METHOD_MESSAGE = "Já existe uma forma de pagamento com este nome";

export class DuplicatePaymentMethodError extends Error {
  constructor() {
    super(DUPLICATE_PAYMENT_METHOD_MESSAGE);
    this.name = "DuplicatePaymentMethodError";
  }
}

export class PaymentMethodNotFoundError extends Error {
  constructor(id: string) {
    super(`Payment method ${id} not found`);
    this.name = "PaymentMethodNotFoundError";
  }
}
