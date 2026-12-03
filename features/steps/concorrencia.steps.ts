import { Given, Then, When } from "@cucumber/cucumber";
import assert from "node:assert/strict";
import { criarServicos, type Servicos } from "../../src/application/servicos";
import type { ItemCatalogo } from "../../src/domain/catalogo";
import { calcularTotais } from "../../src/domain/orcamento";
import { ArmazenamentoEmMemoria, criarRepositorios } from "../../src/infra/repositorioArmazenamento";
import { comAtraso } from "../../src/infra/repositorioComAtraso";
import type { Mundo } from "../support/mundo";

type ComNuvem = Mundo & { atrasoMs: number; nuvem: Servicos; orcNuvem: string; itensNuvem: Map<string, string> };

Given("que o banco demora {int} ms para responder", function (this: ComNuvem, ms: number) {
  this.atrasoMs = ms;
  let n = 0;
  this.nuvem = criarServicos({
    repos: comAtraso(criarRepositorios(new ArmazenamentoEmMemoria()), ms),
    relogio: () => new Date("2026-12-02T12:00:00Z"),
    gerarId: () => `n-${++n}`,
  });
});

Given(
  "que o catálogo da nuvem tem {string} a {dinheiro} e {string} a {dinheiro}",
  async function (this: ComNuvem, a: string, pa: number, b: string, pb: number) {
    await this.nuvem.catalogo.carregarPadraoSeVazio();
    this.itensNuvem = new Map();
    for (const [nome, preco] of [[a, pa], [b, pb]] as [string, number][]) {
      const item = { id: `cat-${nome}`, categoriaId: "seguranca", grupo: "Teste", nome, unidade: "un", precoMaterial: preco, precoMaoDeObra: 0, ativo: true } as unknown as ItemCatalogo;
      await this.nuvem.catalogo.salvarItem(item);
      this.itensNuvem.set(nome, item.id);
    }
  },
);

Given("um orçamento na nuvem", async function (this: ComNuvem) {
  const c = await this.nuvem.clientes.cadastrar({ tipo: "PJ", nome: "Cliente", baseLegal: "execucao_contrato" });
  const o = await this.nuvem.orcamentos.criar({ clienteId: c.id, titulo: "T", categoriasIds: ["seguranca"] });
  this.orcNuvem = o.id;
});

When(
  "altero ao mesmo tempo a quantidade de {string} para {int} e de {string} para {int}",
  async function (this: ComNuvem, a: string, qa: number, b: string, qb: number) {
    await Promise.all([
      this.nuvem.orcamentos.definirQuantidade(this.orcNuvem, this.itensNuvem.get(a)!, qa),
      this.nuvem.orcamentos.definirQuantidade(this.orcNuvem, this.itensNuvem.get(b)!, qb),
    ]);
  },
);

When(
  "faço sem esperar: quantidade de {string} {int}, desconto {int}%, entrada {int}% e quantidade de {string} {int}",
  async function (this: ComNuvem, a: string, qa: number, desc: number, entrada: number, b: string, qb: number) {
    const s = this.nuvem.orcamentos;
    const id = this.orcNuvem;
    const o = await s.obter(id);
    await Promise.all([
      s.definirQuantidade(id, this.itensNuvem.get(a)!, qa),
      s.definirDesconto(id, { tipo: "percentual", valor: desc }),
      s.definirCondicoes(id, { ...o.condicoes, entradaPercentual: entrada }),
      s.definirQuantidade(id, this.itensNuvem.get(b)!, qb),
    ]);
  },
);

Then("o orçamento salvo na nuvem deve ter {int} itens", async function (this: ComNuvem, n: number) {
  assert.equal((await this.nuvem.orcamentos.obter(this.orcNuvem)).itens.length, n);
});

Then("o total salvo na nuvem deve ser {dinheiro}", async function (this: ComNuvem, total: number) {
  const o = await this.nuvem.orcamentos.obter(this.orcNuvem);
  assert.equal(calcularTotais(o.itens, o.desconto).total, total);
});

Then("a entrada salva na nuvem deve ser {int}%", async function (this: ComNuvem, e: number) {
  assert.equal((await this.nuvem.orcamentos.obter(this.orcNuvem)).condicoes.entradaPercentual, e);
});
