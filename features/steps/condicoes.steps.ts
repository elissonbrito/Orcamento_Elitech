import { Given, Then, When } from "@cucumber/cucumber";
import assert from "node:assert/strict";
import {
  calcularTotais,
  CONDICOES_PADRAO,
  descreverEntrada,
  previaCondicoes,
  previaDesconto,
  simularPagamento,
} from "../../src/domain/orcamento";
import type { Mundo } from "../support/mundo";

type ComDigitado = Mundo & { descontoDigitado?: number };

const definirPadrao = async (m: Mundo, entrada: number, parcelas: number) => {
  const e = await m.servicos.empresa.obter();
  await m.servicos.empresa.salvar({ ...e, condicoesPadrao: { ...CONDICOES_PADRAO, entradaPercentual: entrada, parcelas } });
};

Given("que defini como padrão entrada de {int}% e {int} parcelas", async function (this: Mundo, entrada: number, parcelas: number) {
  await definirPadrao(this, entrada, parcelas);
});

When("tento definir como padrão entrada de {int}% e {int} parcelas", async function (this: Mundo, entrada: number, parcelas: number) {
  await this.tentar(() => definirPadrao(this, entrada, parcelas));
});

When("defino a entrada deste orçamento em {int}%", async function (this: Mundo, entrada: number) {
  await this.servicos.orcamentos.definirCondicoes(this.orcamentoId, { entradaPercentual: entrada, entradaValor: undefined });
});

When("defino a entrada deste orçamento em {dinheiro}", async function (this: Mundo, valor: number) {
  await this.servicos.orcamentos.definirCondicoes(this.orcamentoId, { entradaValor: valor });
});

When("tento definir a entrada deste orçamento em {dinheiro}", async function (this: Mundo, valor: number) {
  await this.tentar(() => this.servicos.orcamentos.definirCondicoes(this.orcamentoId, { entradaValor: valor }));
});

When("defino as parcelas deste orçamento em {int}", async function (this: Mundo, parcelas: number) {
  await this.servicos.orcamentos.definirCondicoes(this.orcamentoId, { parcelas });
});

Then("o PDF e o contrato devem descrever a entrada como {string}", async function (this: Mundo, texto: string) {
  const o = await this.servicos.orcamentos.obter(this.orcamentoId);
  assert.equal(descreverEntrada(calcularTotais(o.itens, o.desconto).total, o.condicoes).replace(/\s/g, " "), texto);
});

When("digito {int} no campo de desconto", function (this: ComDigitado, valor: number) {
  this.descontoDigitado = valor;
});

Then("o orçamento deve ter entrada de {int}% e {int} parcelas", async function (this: Mundo, entrada: number, parcelas: number) {
  const o = await this.servicos.orcamentos.obter(this.orcamentoId);
  assert.equal(o.condicoes.entradaPercentual, entrada);
  assert.equal(o.condicoes.parcelas, parcelas);
});

Then("a entrada deve ser {dinheiro} e o restante {dinheiro}", async function (this: Mundo, entrada: number, restante: number) {
  const o = await this.servicos.orcamentos.obter(this.orcamentoId);
  const r = simularPagamento(calcularTotais(o.itens, o.desconto).total, o.condicoes);
  assert.equal(r.entrada, entrada);
  assert.equal(r.restante, restante);
});

Then("o total da prévia com desconto deve ser {dinheiro}", async function (this: ComDigitado, total: number) {
  const o = await this.servicos.orcamentos.obter(this.orcamentoId);
  // "aplico desconto de 0%" deixa o tipo percentual salvo, como na tela ao escolher "Percentual (%)"
  const d = previaDesconto(o.desconto, this.descontoDigitado);
  assert.equal(calcularTotais(o.itens, d).total, total);
});

Then("com a entrada salva em {int}% e {int} digitado, a prévia usa {int}%", function (salva: number, digitado: number, esperado: number) {
  assert.equal(previaCondicoes({ ...CONDICOES_PADRAO, entradaPercentual: salva }, { entradaPercentual: digitado }).entradaPercentual, esperado);
});

Then("com a entrada salva em {int}% e {int} digitado, a prévia continua {int}%", function (salva: number, digitado: number, esperado: number) {
  assert.equal(previaCondicoes({ ...CONDICOES_PADRAO, entradaPercentual: salva }, { entradaPercentual: digitado }).entradaPercentual, esperado);
});
