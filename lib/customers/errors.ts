// Domain errors raised by the customer repository, so callers (Server Actions)
// can map them to user-facing messages without knowing Prisma error codes.

export const DUPLICATE_EMAIL_MESSAGE = "Já existe um cliente com este e-mail";

export class DuplicateEmailError extends Error {
  constructor() {
    super(DUPLICATE_EMAIL_MESSAGE);
    this.name = "DuplicateEmailError";
  }
}

export class CustomerNotFoundError extends Error {
  constructor(id: string) {
    super(`Customer ${id} not found`);
    this.name = "CustomerNotFoundError";
  }
}
