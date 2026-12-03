import { Given, Then, When, type DataTable } from "@cucumber/cucumber";
import assert from "node:assert/strict";
import { CATEGORIAS_PADRAO } from "../../src/data/catalogoPadrao";
import { textoParaCentavos } from "../../src/domain/dinheiro";
import type { Unidade } from "../../src/domain/catalogo";
import type { Mundo } from "../support/mundo";

const slug = (t: string) => t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-");

async function itemPorNome(mundo: Mundo, nome: string) {
  const item = (await mundo.servicos.catalogo.todosOsItens()).find((i) => i.nome === nome);
  assert.ok(item, `Item "${nome}" não existe no catálogo do cenário`);
  return item;
}

async function criarOrcamento(mundo: Mundo, categorias: string) {
  const ids = categorias.split(",").map((c) => c.trim());
  const o = await mundo.servicos.orcamentos.criar({
    clienteId: mundo.ultimoClienteId,
    titulo: "Orçamento de teste",
    categoriasIds: ids,
  });
  mundo.orcamentoId = o.id;
  return o;
}

const orcamentoAtual = (mundo: Mundo) => mundo.servicos.orcamentos.obter(mundo.orcamentoId);

// ---------- Dado ----------

Given("que o catálogo contém os itens:", async function (this: Mundo, tabela: DataTable) {
  for (const categoria of CATEGORIAS_PADRAO) await this.servicos.catalogo.salvarCategoria(categoria);
  for (const linha of tabela.hashes()) {
    await this.servicos.catalogo.salvarItem({
      id: `${linha.categoria}-${slug(linha.nome)}`,
      categoriaId: linha.categoria,
      grupo: linha.grupo,
      nome: linha.nome,
      unidade: linha.unidade as Unidade,
      precoMaterial: textoParaCentavos(linha.material),
      precoMaoDeObra: textoParaCentavos(linha["mão de obra"]),
      ativo: true,
    });
  }
});

Given(
  "que existe o cliente {string} com base legal {string}",
  async function (this: Mundo, nome: string, baseLegal: string) {
    const c = await this.servicos.clientes.cadastrar({ tipo: "PF", nome, baseLegal: baseLegal as never });
    this.clientes.set(nome, c);
    this.ultimoClienteId = c.id;
  },
);

Given(
  "que existe o cliente {string} com documento {string} e base legal {string}",
  async function (this: Mundo, nome: string, documento: string, baseLegal: string) {
    const c = await this.servicos.clientes.cadastrar({ tipo: "PF", nome, documento, baseLegal: baseLegal as never });
    this.clientes.set(nome, c);
    this.ultimoClienteId = c.id;
  },
);

Given(
  "um orçamento de {string} com {int} de {string}",
  async function (this: Mundo, categorias: string, quantidade: number, nome: string) {
    const o = await criarOrcamento(this, categorias);
    const item = await itemPorNome(this, nome);
    await this.servicos.orcamentos.definirQuantidade(o.id, item.id, quantidade);
  },
);

Given("um orçamento de {string} sem itens", async function (this: Mundo, categorias: string) {
  await criarOrcamento(this, categorias);
});

Given("(que )o orçamento foi aprovado", async function (this: Mundo) {
  await this.servicos.orcamentos.aprovar(this.orcamentoId);
});

// ---------- Quando ----------

When(
  "crio um orçamento de {string} para {string}",
  async function (this: Mundo, categorias: string, cliente: string) {
    this.ultimoClienteId = this.clientes.get(cliente)!.id;
    await criarOrcamento(this, categorias);
  },
);

When("adiciono {int} de {string}", async function (this: Mundo, quantidade: number, nome: string) {
  const item = await itemPorNome(this, nome);
  await this.tentar(() => this.servicos.orcamentos.definirQuantidade(this.orcamentoId, item.id, quantidade));
});

When("aplico desconto de {int}%", async function (this: Mundo, percentual: number) {
  await this.tentar(() =>
    this.servicos.orcamentos.definirDesconto(this.orcamentoId, { tipo: "percentual", valor: percentual }),
  );
});

When("aplico desconto de {dinheiro}", async function (this: Mundo, valor: number) {
  await this.tentar(() => this.servicos.orcamentos.definirDesconto(this.orcamentoId, { tipo: "valor", valor }));
});

When(
  "altero o preço de material de {string} para {dinheiro} neste orçamento",
  async function (this: Mundo, nome: string, valor: number) {
    const item = await itemPorNome(this, nome);
    await this.servicos.orcamentos.alterarPreco(this.orcamentoId, item.id, { material: valor });
  },
);

When("defino a garantia de {string} em {int} dias", async function (this: Mundo, categoria: string, dias: number) {
  await this.servicos.orcamentos.definirGarantia(this.orcamentoId, categoria, dias);
});

When("envio o orçamento", async function (this: Mundo) {
  await this.tentar(() => this.servicos.orcamentos.enviar(this.orcamentoId));
});

// ---------- Então ----------

Then("o orçamento deve ter {int} itens", async function (this: Mundo, quantidade: number) {
  assert.equal((await orcamentoAtual(this)).itens.length, quantidade);
});

Then("o subtotal de material deve ser {dinheiro}", async function (this: Mundo, valor: number) {
  assert.equal(this.servicos.orcamentos.totais(await orcamentoAtual(this)).subtotalMaterial, valor);
});

Then("o subtotal de mão de obra deve ser {dinheiro}", async function (this: Mundo, valor: number) {
  assert.equal(this.servicos.orcamentos.totais(await orcamentoAtual(this)).subtotalMaoDeObra, valor);
});

Then("o desconto deve ser {dinheiro}", async function (this: Mundo, valor: number) {
  assert.equal(this.servicos.orcamentos.totais(await orcamentoAtual(this)).desconto, valor);
});

Then("o total deve ser {dinheiro}", async function (this: Mundo, valor: number) {
  assert.equal(this.servicos.orcamentos.totais(await orcamentoAtual(this)).total, valor);
});

Then(
  "o preço de material de {string} no catálogo continua {dinheiro}",
  async function (this: Mundo, nome: string, valor: number) {
    assert.equal((await itemPorNome(this, nome)).precoMaterial, valor);
  },
);

Then("a garantia de {string} deve ser {int} dias", async function (this: Mundo, categoria: string, dias: number) {
  const garantia = (await orcamentoAtual(this)).garantias.find((g) => g.categoriaId === categoria);
  assert.equal(garantia?.dias, dias);
});

Then("devo ver o erro {string}", function (this: Mundo, codigo: string) {
  assert.equal(this.erro?.codigo, codigo, `Esperava o erro ${codigo}, mas veio ${this.erro?.codigo ?? "nenhum"}`);
});
