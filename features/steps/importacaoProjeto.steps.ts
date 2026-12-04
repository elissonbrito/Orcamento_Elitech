import { Given, Then, When, type DataTable } from "@cucumber/cucumber";
import assert from "node:assert/strict";
import type { Mundo } from "../support/mundo";

type ComLista = Mundo & { listaJson?: string };

function montarLista(numero: string, versao: number, cliente: Record<string, string>, tabela: DataTable) {
  return JSON.stringify({
    formato: "elitech.lista-orcamento",
    versaoFormato: 1,
    projeto: { numero, titulo: `Projeto ${numero}` },
    cliente: { nome: "Cliente do projeto", ...cliente },
    local: { nome: "Sede", tipo: "comercial" },
    documento: { versao, emitidoEm: "2026-12-01T10:00:00.000Z", hash: `hash-${numero}-v${versao}`, escopo: "Instalação conforme levantamento." },
    itens: tabela.hashes().map((l) => ({ ...l, quantidade: Number(l.quantidade), origem: "manual", observacao: "" })),
  });
}

Given("que existe a empresa cliente {string} com CNPJ {string}", async function (this: Mundo, nome: string, cnpj: string) {
  const c = await this.servicos.clientes.cadastrar({ tipo: "PJ", nome, documento: cnpj, baseLegal: "execucao_contrato" });
  this.clientes.set(nome, c);
});

Given(
  "uma lista do projeto {string} versão {int} para o CNPJ {string} com os itens:",
  function (this: ComLista, numero: string, versao: number, cnpj: string, tabela: DataTable) {
    this.listaJson = montarLista(numero, versao, { cnpj, razaoSocial: "Empresa" }, tabela);
  },
);

Given("uma lista do projeto {string} versão {int} sem CNPJ com os itens:", function (this: ComLista, numero: string, versao: number, tabela: DataTable) {
  this.listaJson = montarLista(numero, versao, {}, tabela);
});

Given(
  "uma lista do projeto {string} versão {int} vinculada a {string} com os itens:",
  function (this: ComLista, numero: string, versao: number, cliente: string, tabela: DataTable) {
    this.listaJson = montarLista(numero, versao, { idNoOrcamento: this.clientes.get(cliente)!.id }, tabela);
  },
);

Given("que a lista do projeto já foi importada", async function (this: ComLista) {
  await this.servicos.orcamentos.importarDoProjeto(this.listaJson!, {});
});

When("importo a lista do projeto", async function (this: ComLista) {
  await this.tentar(async () => (this.orcamentoId = (await this.servicos.orcamentos.importarDoProjeto(this.listaJson!, {})).id));
});

When("importo a lista do projeto colocando os itens novos em {string}", async function (this: ComLista, categoria: string) {
  await this.tentar(
    async () => (this.orcamentoId = (await this.servicos.orcamentos.importarDoProjeto(this.listaJson!, { categoriaNovosId: categoria })).id),
  );
});

When("importo o arquivo {string}", async function (this: Mundo, json: string) {
  await this.tentar(() => this.servicos.orcamentos.importarDoProjeto(json, {}));
});

Then("o orçamento importado deve ser do cliente {string}", async function (this: Mundo, nome: string) {
  assert.equal(this.erro, undefined, this.erro?.message);
  const o = await this.servicos.orcamentos.obter(this.orcamentoId);
  assert.equal(o.clienteId, this.clientes.get(nome)!.id);
});

Then("o orçamento deve indicar o projeto {string} versão {int}", async function (this: Mundo, numero: string, versao: number) {
  const o = await this.servicos.orcamentos.obter(this.orcamentoId);
  assert.equal(o.origemProjeto?.numero, numero);
  assert.equal(o.origemProjeto?.versaoDocumento, versao);
  assert.match(o.observacoes, new RegExp(numero));
});

Then(
  "o catálogo deve ter o item {string} em {string} com preço {dinheiro}",
  async function (this: Mundo, nome: string, categoria: string, preco: number) {
    const item = (await this.servicos.catalogo.todosOsItens()).find((i) => i.nome === nome);
    assert.ok(item, `item "${nome}" não foi criado`);
    assert.equal(item.categoriaId, categoria);
    assert.equal(item.precoMaterial + item.precoMaoDeObra, preco);
  },
);

Then("a quantidade de {string} no orçamento deve ser {int}", async function (this: Mundo, nome: string, quantidade: number) {
  const o = await this.servicos.orcamentos.obter(this.orcamentoId);
  assert.equal(o.itens.find((i) => i.nome === nome)?.quantidade, quantidade);
});

Then("o catálogo deve ter {int} item com o nome {string}", async function (this: Mundo, n: number, nome: string) {
  assert.equal(this.erro, undefined, this.erro?.message);
  assert.equal((await this.servicos.catalogo.todosOsItens()).filter((i) => i.nome === nome).length, n);
});
