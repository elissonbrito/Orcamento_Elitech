import { Given, Then, When } from "@cucumber/cucumber";
import assert from "node:assert/strict";
import { mascararDocumento } from "../../src/domain/documento";
import type { Mundo } from "../support/mundo";

const idDoCliente = (mundo: Mundo, nome: string) => {
  const c = mundo.clientes.get(nome);
  assert.ok(c, `Cliente "${nome}" não foi cadastrado no cenário`);
  return c.id;
};

When("tento cadastrar o cliente {string} sem base legal", async function (this: Mundo, nome: string) {
  await this.tentar(() => this.servicos.clientes.cadastrar({ tipo: "PF", nome }));
});

When(
  "tento cadastrar o cliente {string} com documento {string}",
  async function (this: Mundo, nome: string, documento: string) {
    await this.tentar(() =>
      this.servicos.clientes.cadastrar({ tipo: "PF", nome, documento, baseLegal: "execucao_contrato" }),
    );
  },
);

When(
  "cadastro o cliente {string} com base legal {string}",
  async function (this: Mundo, nome: string, baseLegal: string) {
    const c = await this.servicos.clientes.cadastrar({ tipo: "PF", nome, baseLegal: baseLegal as never });
    this.clientes.set(nome, c);
  },
);

Then(
  "o cliente {string} deve ter a base legal {string} e finalidade registrada",
  async function (this: Mundo, nome: string, baseLegal: string) {
    const c = await this.servicos.clientes.obter(idDoCliente(this, nome));
    assert.equal(c?.consentimento.baseLegal, baseLegal);
    assert.ok(c?.consentimento.finalidade.length);
    assert.ok(c?.consentimento.registradoEm);
  },
);

Then("o documento {string} aparece como {string}", function (this: Mundo, documento: string, mascara: string) {
  assert.equal(mascararDocumento(documento), mascara);
});

When("exporto os dados de {string}", async function (this: Mundo, nome: string) {
  this.exportacao = await this.servicos.clientes.exportarDados(idDoCliente(this, nome));
});

Then("a exportação contém o cadastro e {int} orçamentos", function (this: Mundo, quantidade: number) {
  assert.ok(this.exportacao?.cliente.nome);
  assert.equal(this.exportacao?.orcamentos.length, quantidade);
});

When("anonimizo o cliente {string}", async function (this: Mundo, nome: string) {
  await this.tentar(() => this.servicos.clientes.anonimizar(idDoCliente(this, nome)));
});

Then("os dados pessoais do cliente foram removidos", async function (this: Mundo) {
  assert.equal(this.erro, undefined);
  const cliente = await this.servicos.clientes.obter([...this.clientes.values()].at(-1)!.id);
  assert.equal(cliente?.nome, "Titular anonimizado");
  assert.equal(cliente?.documento, "");
  assert.ok(cliente?.anonimizadoEm);
});

Given("que se passaram {int} anos", function (this: Mundo, anos: number) {
  this.agora.setFullYear(this.agora.getFullYear() + anos);
});

Then("a auditoria não contém {string} nem {string}", async function (this: Mundo, a: string, b: string) {
  const texto = JSON.stringify(await this.servicos.auditoria.listar());
  assert.ok(!texto.includes(a) && !texto.includes(b));
});
