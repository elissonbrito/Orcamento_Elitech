import type { Repositorio, Repositorios } from "../application/portas";

/** Subconjunto de Storage (localStorage) — permite trocar por um Map nos testes. */
export interface ArmazenamentoChaveValor {
  getItem(chave: string): string | null;
  setItem(chave: string, valor: string): void;
}

export class RepositorioArmazenamento<T extends { id: string }> implements Repositorio<T> {
  constructor(
    private readonly armazenamento: ArmazenamentoChaveValor,
    private readonly chave: string,
  ) {}

  private ler(): T[] {
    const bruto = this.armazenamento.getItem(this.chave);
    return bruto ? (JSON.parse(bruto) as T[]) : [];
  }

  private gravar(itens: T[]): void {
    this.armazenamento.setItem(this.chave, JSON.stringify(itens));
  }

  async obter(id: string) {
    return this.ler().find((e) => e.id === id);
  }

  async listar() {
    return this.ler();
  }

  async salvar(entidade: T) {
    const todos = this.ler();
    const i = todos.findIndex((e) => e.id === entidade.id);
    if (i >= 0) todos[i] = entidade;
    else todos.push(entidade);
    this.gravar(todos);
  }

  async remover(id: string) {
    this.gravar(this.ler().filter((e) => e.id !== id));
  }
}

export function criarRepositorios(armazenamento: ArmazenamentoChaveValor, prefixo = "elitech"): Repositorios {
  const repo = <T extends { id: string }>(nome: string) =>
    new RepositorioArmazenamento<T>(armazenamento, `${prefixo}:${nome}`);
  return {
    clientes: repo("clientes"),
    categorias: repo("categorias"),
    itensCatalogo: repo("itens"),
    orcamentos: repo("orcamentos"),
    contratos: repo("contratos"),
    pagamentos: repo("pagamentos"),
    empresa: repo("empresa"),
    auditoria: repo("auditoria"),
  };
}

export class ArmazenamentoEmMemoria implements ArmazenamentoChaveValor {
  private readonly dados = new Map<string, string>();
  getItem(chave: string) {
    return this.dados.get(chave) ?? null;
  }
  setItem(chave: string, valor: string) {
    this.dados.set(chave, valor);
  }
}
