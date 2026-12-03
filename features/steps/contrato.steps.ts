import { Given, Then, When } from "@cucumber/cucumber";
import assert from "node:assert/strict";
import type { Mundo } from "../support/mundo";

const assinarContrato = async (mundo: Mundo, aceitouTermos: boolean) => {
  const cliente = [...mundo.clientes.values()].at(-1)!;
  await mundo.servicos.contratos.assinar(mundo.contratoId, {
    signatarioNome: cliente.nome,
    signatarioDocumento: cliente.documento,
    metodo: "desenho",
    imagemPng: "data:image/png;base64,AAAA",
    aceitouTermos,
  });
};

Given("que gero o contrato", async function (this: Mundo) {
  this.contratoId = (await this.servicos.contratos.gerarDoOrcamento(this.orcamentoId)).id;
});

When("gero o contrato", async function (this: Mundo) {
  await this.tentar(async () => {
    this.contratoId = (await this.servicos.contratos.gerarDoOrcamento(this.orcamentoId)).id;
  });
});

Given("que o cliente assina o contrato", async function (this: Mundo) {
  await assinarContrato(this, true);
});

When("o cliente assina o contrato", async function (this: Mundo) {
  await this.tentar(() => assinarContrato(this, true));
});

When("o cliente assina sem aceitar os termos", async function (this: Mundo) {
  await this.tentar(() => assinarContrato(this, false));
});

Given("que o conteúdo do contrato é adulterado", async function (this: Mundo) {
  const contrato = await this.repos.contratos.obter(this.contratoId);
  assert.ok(contrato);
  const itens = contrato.itens.map((i) => ({ ...i, quantidade: i.quantidade + 1 }));
  await this.repos.contratos.salvar({ ...contrato, itens });
});

Given("que registro um pagamento de {dinheiro}", async function (this: Mundo, valor: number) {
  await this.servicos.contratos.registrarPagamento(this.contratoId, { valor, forma: "PIX" });
});

When("registro um pagamento de {dinheiro}", async function (this: Mundo, valor: number) {
  await this.tentar(() => this.servicos.contratos.registrarPagamento(this.contratoId, { valor, forma: "PIX" }));
});

Then("o contrato deve ter {int} itens", async function (this: Mundo, quantidade: number) {
  assert.equal((await this.servicos.contratos.obter(this.contratoId)).itens.length, quantidade);
});

Then("o valor do contrato deve ser {dinheiro}", async function (this: Mundo, valor: number) {
  assert.equal((await this.servicos.contratos.obter(this.contratoId)).totais.total, valor);
});

Then("o contrato deve conter a cláusula {string}", async function (this: Mundo, titulo: string) {
  const contrato = await this.servicos.contratos.obter(this.contratoId);
  assert.ok(contrato.clausulas.some((c) => c.titulo === titulo));
});

Then("o orçamento deve estar {string}", async function (this: Mundo, status: string) {
  assert.equal((await this.servicos.orcamentos.obter(this.orcamentoId)).status, status);
});

Then("a situação do pagamento deve ser {string}", async function (this: Mundo, situacao: string) {
  assert.equal((await this.servicos.contratos.resumoFinanceiro(this.contratoId)).situacao, situacao);
});

Then("o valor restante deve ser {dinheiro}", async function (this: Mundo, valor: number) {
  assert.equal((await this.servicos.contratos.resumoFinanceiro(this.contratoId)).restante, valor);
});
