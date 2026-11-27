export const DUPLICATE_USER_EMAIL_MESSAGE = "Já existe um usuário com este e-mail";

export class DuplicateUserEmailError extends Error {
  constructor() {
    super(DUPLICATE_USER_EMAIL_MESSAGE);
    this.name = "DuplicateUserEmailError";
  }
}

export class UserNotFoundError extends Error {
  constructor(id: string) {
    super(`User ${id} not found`);
    this.name = "UserNotFoundError";
  }
}
