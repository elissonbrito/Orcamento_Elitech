import { Given, Then, When } from "@cucumber/cucumber";
import assert from "node:assert/strict";
import { copiarDados } from "../../src/application/copiarDados";
import type { Repositorios } from "../../src/application/portas";
import { ArmazenamentoEmMemoria, criarRepositorios } from "../../src/infra/repositorioArmazenamento";
import type { Mundo } from "../support/mundo";

type ComCopia = Mundo & { origem?: Repositorios; destino?: Repositorios };
const novo = () => criarRepositorios(new ArmazenamentoEmMemoria());
// Registros mínimos: a cópia é genérica e só depende de `id` (e `status` nos contratos).
const qualquer = <T>(o: object) => o as T;

Given(
  "que a origem tem 2 clientes, 1 contrato assinado com 1 pagamento e 1 evento de auditoria",
  async function (this: ComCopia) {
    const o = (this.origem = novo());
    await o.clientes.salvar(qualquer({ id: "c1", nome: "A" }));
    await o.clientes.salvar(qualquer({ id: "c2", nome: "B" }));
    await o.contratos.salvar(qualquer({ id: "k1", status: "assinado" }));
    await o.pagamentos.salvar(qualquer({ id: "p1", contratoId: "k1" }));
    await o.auditoria.salvar(qualquer({ id: "a1", acao: "x", quando: "2026-12-02T10:00:00.000Z" }));
  },
);

Given("que o destino tem o contrato {string} assinado com valor {int}", async function (this: ComCopia, id: string, valor: number) {
  this.destino = novo();
  await this.destino.contratos.salvar(qualquer({ id, status: "assinado", valor }));
});

Given("que a origem tem o contrato {string} assinado com valor {int}", async function (this: ComCopia, id: string, valor: number) {
  this.origem = novo();
  await this.origem.contratos.salvar(qualquer({ id, status: "assinado", valor }));
});

When("copio os dados da origem para um destino vazio", async function (this: ComCopia) {
  this.destino = novo();
  await copiarDados(this.origem!, this.destino);
});

When(/^copio os dados da origem para (?:o destino|o mesmo destino outra vez)$/, async function (this: ComCopia) {
  await copiarDados(this.origem!, this.destino!);
});

Then(
  "o destino deve ter {int} clientes, {int} contrato, {int} pagamento e {int} evento de auditoria",
  async function (this: ComCopia, cli: number, con: number, pag: number, aud: number) {
    const d = this.destino!;
    assert.equal((await d.clientes.listar()).length, cli);
    assert.equal((await d.contratos.listar()).length, con);
    assert.equal((await d.pagamentos.listar()).length, pag);
    assert.equal((await d.auditoria.listar()).length, aud);
  },
);

Then("o contrato {string} no destino deve continuar com valor {int}", async function (this: ComCopia, id: string, valor: number) {
  const c = (await this.destino!.contratos.obter(id)) as unknown as { valor: number };
  assert.equal(c.valor, valor);
});
