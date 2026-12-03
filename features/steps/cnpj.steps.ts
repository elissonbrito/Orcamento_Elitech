import { Given, Then, When } from "@cucumber/cucumber";
import assert from "node:assert/strict";
import type { DadosCnpj } from "../../src/application/portas";
import { criarConsultaCnpjBrasilApi, type RespostaBrasilApi } from "../../src/infra/consultaCnpjBrasilApi";
import type { Mundo } from "../support/mundo";

type ComCnpj = Mundo & { respostaFalsa?: () => Promise<Response>; chamadas?: number; dadosCnpj?: DadosCnpj };

const json = (corpo: unknown, status = 200) =>
  new Response(JSON.stringify(corpo), { status, headers: { "content-type": "application/json" } });

Given("que a Receita responde para o CNPJ {string} com a empresa {string}", function (this: ComCnpj, cnpj: string, razao: string) {
  const corpo: RespostaBrasilApi = {
    cnpj: cnpj.replace(/\D/g, ""),
    razao_social: razao,
    nome_fantasia: "PETROBRAS - EDISE",
    descricao_situacao_cadastral: "ATIVA",
    descricao_tipo_de_logradouro: "AVENIDA",
    logradouro: "REPUBLICA DO CHILE",
    numero: "65",
    complemento: "",
    bairro: "CENTRO",
    municipio: "RIO DE JANEIRO",
    uf: "RJ",
    cep: "20031170",
    ddd_telefone_1: "2121660000",
    email: null,
    cnae_fiscal_descricao: "Extração de petróleo e gás natural",
  };
  this.respostaFalsa = async () => json(corpo);
});

Given("que a Receita não conhece o CNPJ {string}", function (this: ComCnpj, _cnpj: string) {
  this.respostaFalsa = async () => json({ message: "CNPJ não encontrado" }, 404);
});

Given("que o serviço de CNPJ está fora do ar", function (this: ComCnpj) {
  this.respostaFalsa = async () => {
    throw new TypeError("fetch failed");
  };
});

When("consulto o CNPJ {string}", async function (this: ComCnpj, cnpj: string) {
  this.chamadas = 0;
  const consulta = criarConsultaCnpjBrasilApi((async () => {
    this.chamadas!++;
    return (this.respostaFalsa ?? (async () => json({}, 500)))();
  }) as typeof fetch);
  await this.tentar(async () => {
    this.dadosCnpj = await consulta.consultar(cnpj);
  });
});

Then("a razão social deve ser {string}", function (this: ComCnpj, v: string) {
  assert.equal(this.dadosCnpj?.razaoSocial, v);
});
Then("o endereço deve ser {string}", function (this: ComCnpj, v: string) {
  assert.equal(this.dadosCnpj?.endereco, v);
});
Then("a cidade deve ser {string}", function (this: ComCnpj, v: string) {
  assert.equal(this.dadosCnpj?.cidadeUf, v);
});
Then("o telefone deve ser {string}", function (this: ComCnpj, v: string) {
  assert.equal(this.dadosCnpj?.telefone, v);
});
Then("a empresa deve constar como ativa", function (this: ComCnpj) {
  assert.equal(this.dadosCnpj?.ativa, true);
});
Then("nenhuma consulta deve ter sido feita na internet", function (this: ComCnpj) {
  assert.equal(this.chamadas, 0);
});
