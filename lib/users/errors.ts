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

export class UserHasSalesError extends Error {
  constructor() {
    super("Este usuário tem vendas registradas e não pode ser excluído. Desative-o.");
    this.name = "UserHasSalesError";
  }
}

export class CompanyNotFoundForUserError extends Error {
  constructor() {
    super("Empresa não encontrada. Selecione outra empresa.");
    this.name = "CompanyNotFoundForUserError";
  }
}
