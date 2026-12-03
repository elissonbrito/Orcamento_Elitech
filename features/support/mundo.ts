import { defineParameterType, setWorldConstructor, World } from "@cucumber/cucumber";
import { criarServicos, type Servicos } from "../../src/application/servicos";
import type { Repositorios } from "../../src/application/portas";
import { ArmazenamentoEmMemoria, criarRepositorios } from "../../src/infra/repositorioArmazenamento";
import { ErroDeDominio } from "../../src/domain/erros";
import { textoParaCentavos } from "../../src/domain/dinheiro";
import type { Cliente } from "../../src/domain/cliente";

defineParameterType({
  name: "dinheiro",
  regexp: /R\$ ?[\d.]+,\d{2}/,
  transformer: (texto: string) => textoParaCentavos(texto.replace("R$", "")),
});

export class Mundo extends World {
  agora = new Date("2026-12-02T12:00:00Z");
  contadorId = 0;
  repos: Repositorios = criarRepositorios(new ArmazenamentoEmMemoria());
  servicos: Servicos = criarServicos({
    repos: this.repos,
    relogio: () => new Date(this.agora),
    gerarId: () => `id-${++this.contadorId}`,
  });
  clientes = new Map<string, Cliente>();
  ultimoClienteId = "";
  orcamentoId = "";
  contratoId = "";
  erro: ErroDeDominio | undefined;
  exportacao: { orcamentos: unknown[]; cliente: Cliente } | undefined;

  /** Executa uma ação guardando o erro de domínio (se houver) para os passos "Então". */
  async tentar(acao: () => Promise<unknown>): Promise<void> {
    this.erro = undefined;
    try {
      await acao();
    } catch (e) {
      if (e instanceof ErroDeDominio) this.erro = e;
      else throw e;
    }
  }
}

setWorldConstructor(Mundo);
