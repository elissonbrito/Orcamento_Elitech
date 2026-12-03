/** Erro de regra de negócio. O código é estável (usado nos testes e na UI). */
export class ErroDeDominio extends Error {
  constructor(
    public readonly codigo: string,
    mensagem: string,
  ) {
    super(mensagem);
    this.name = "ErroDeDominio";
  }
}
