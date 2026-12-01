export class ProductNotFoundError extends Error {
  constructor(id: string) {
    super(`Product ${id} not found`);
    this.name = "ProductNotFoundError";
  }
}

export const DUPLICATE_PRODUCT_CODE_MESSAGE = "Já existe um produto com este código";

export class DuplicateProductCodeError extends Error {
  constructor() {
    super(DUPLICATE_PRODUCT_CODE_MESSAGE);
    this.name = "DuplicateProductCodeError";
  }
}
