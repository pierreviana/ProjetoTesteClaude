export class DuplicateCnpjError extends Error {
  constructor() {
    super("Já existe uma empresa com este CNPJ");
    this.name = "DuplicateCnpjError";
  }
}

export class CompanyNotFoundError extends Error {
  constructor(id: string) {
    super(`Company ${id} not found`);
    this.name = "CompanyNotFoundError";
  }
}

export class CompanyInUseError extends Error {
  constructor() {
    super("A empresa tem usuários, clientes, produtos ou vendas e não pode ser excluída. Desative-a.");
    this.name = "CompanyInUseError";
  }
}
