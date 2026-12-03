import { Given, Then, When } from "@cucumber/cucumber";
import assert from "node:assert/strict";
import type { ItemCatalogo } from "../../src/domain/catalogo";
import {
  aplicarPrevia,
  calcularTotais,
  CONDICOES_PADRAO,
  simularPagamento,
  type ItemOrcamento,
  type PreviaItem,
} from "../../src/domain/orcamento";
import type { Mundo } from "../support/mundo";

type ComPrevia = Mundo & { catalogoPrevia: ItemCatalogo[]; itensSalvos: ItemOrcamento[]; previa: Record<string, PreviaItem> };

const garantir = (m: ComPrevia) => {
  m.catalogoPrevia ??= [];
  m.itensSalvos ??= [];
  m.previa ??= {};
};

Given(
  "o item de catálogo {string} {string} com material {dinheiro} e mão de obra {dinheiro}",
  function (this: ComPrevia, id: string, nome: string, material: number, maoDeObra: number) {
    garantir(this);
    this.catalogoPrevia.push({ id, nome, categoriaId: "seguranca", grupo: "CFTV", unidade: "un", precoMaterial: material, precoMaoDeObra: maoDeObra } as ItemCatalogo);
  },
);

Given("o orçamento em edição tem {int} {string}", function (this: ComPrevia, qtd: number, id: string) {
  garantir(this);
  const c = this.catalogoPrevia.find((i) => i.id === id)!;
  this.itensSalvos.push({ itemCatalogoId: c.id, categoriaId: c.categoriaId, grupo: c.grupo, nome: c.nome, unidade: c.unidade, quantidade: qtd, precoMaterial: c.precoMaterial, precoMaoDeObra: c.precoMaoDeObra });
});

When("digito a quantidade {int} em {string}", function (this: ComPrevia, qtd: number, id: string) {
  this.previa[id] = { ...this.previa[id], quantidade: qtd };
});

When("digito o preço de material {dinheiro} em {string}", function (this: ComPrevia, valor: number, id: string) {
  this.previa[id] = { ...this.previa[id], precoMaterial: valor };
});

Then("o total da prévia deve ser {dinheiro}", function (this: ComPrevia, esperado: number) {
  const itens = aplicarPrevia(this.itensSalvos, this.catalogoPrevia, this.previa);
  assert.equal(calcularTotais(itens, { tipo: "nenhum" }).total, esperado);
});

Then(
  "com entrada de {int}% e {int} parcelas, um total de {dinheiro} fica entrada {dinheiro} e parcelas de {dinheiro}",
  function (this: ComPrevia, pct: number, parcelas: number, total: number, entrada: number, parcela: number) {
    const r = simularPagamento(total, { ...CONDICOES_PADRAO, entradaPercentual: pct, parcelas });
    assert.equal(r.entrada, entrada);
    assert.equal(r.valorParcela, parcela);
  },
);
