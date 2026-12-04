import { ErroDeDominio } from "./erros";
import type { Centavos } from "./dinheiro";
import type { Cliente } from "./cliente";
import type { Empresa } from "./empresa";
import {
  calcularTotais,
  type CondicoesPagamento,
  type GarantiaServico,
  type ItemOrcamento,
  type Orcamento,
  type Totais,
} from "./orcamento";
import { montarClausulas, type Clausula } from "./contratoTexto";

export type StatusContrato = "aguardando_assinatura" | "assinado" | "cancelado";
export type MetodoAssinatura = "desenho" | "aceite_digital";

export interface Assinatura {
  signatarioNome: string;
  signatarioDocumento: string;
  assinadoEm: string;
  metodo: MetodoAssinatura;
  /** PNG (data URL) quando a assinatura foi desenhada na tela. */
  imagemPng?: string;
  /** Hash do conteúdo no momento da assinatura: prova que nada mudou depois. */
  hashConteudo: string;
  userAgent?: string;
}

/**
 * Registro feito pelo próprio banco no momento da assinatura (o navegador não consegue escrever).
 * Contratos restaurados de backup não têm carimbo.
 */
export interface CarimboServidor {
  assinadoNoServidorEm: string;
  usuarioId: string;
  papel: "dono" | "cliente" | null;
  ip: string | null;
  navegador: string | null;
  /** SHA-256 do documento completo (conteúdo + assinatura) como foi gravado. */
  hashDocumento: string;
}

export interface Parte {
  nome: string;
  documento: string;
  endereco: string;
  contato: string;
}

export interface Contrato {
  id: string;
  numero: string;
  orcamentoId: string;
  orcamentoNumero: string;
  clienteId: string;
  contratada: Parte;
  contratante: Parte;
  titulo: string;
  itens: ItemOrcamento[];
  totais: Totais;
  condicoes: CondicoesPagamento;
  garantias: GarantiaServico[];
  categoriasIds: string[];
  clausulas: Clausula[];
  hashConteudo: string;
  status: StatusContrato;
  geradoEm: string;
  assinatura?: Assinatura;
  cidadeForo: string;
  /** Só no modo nuvem: preenchido pelo banco ao assinar. */
  carimboServidor?: CarimboServidor;
}

export interface Pagamento {
  id: string;
  contratoId: string;
  valor: Centavos;
  forma: string;
  registradoEm: string;
  observacao: string;
}

export type SituacaoPagamento = "pendente" | "parcial" | "quitado";

const parteEmpresa = (e: Empresa): Parte => ({
  nome: e.razaoSocial,
  documento: e.cnpj,
  endereco: e.endereco,
  contato: `${e.telefone} · ${e.email}`,
});

const parteCliente = (c: Cliente): Parte => ({
  nome: c.nome,
  documento: c.documento,
  endereco: c.endereco,
  contato: [c.telefone, c.email].filter(Boolean).join(" · "),
});

type ConteudoContrato = Pick<
  Contrato,
  | "numero"
  | "orcamentoNumero"
  | "contratada"
  | "contratante"
  | "itens"
  | "totais"
  | "condicoes"
  | "garantias"
  | "clausulas"
>;

/** Representação canônica do que está sendo contratado — é o que o hash protege. */
export const conteudoCanonico = (c: ConteudoContrato): string =>
  JSON.stringify({
    numero: c.numero,
    orcamento: c.orcamentoNumero,
    contratada: c.contratada,
    contratante: c.contratante,
    itens: c.itens,
    totais: c.totais,
    condicoes: c.condicoes,
    garantias: c.garantias,
    clausulas: c.clausulas,
  });

export async function sha256Hex(texto: string): Promise<string> {
  const bytes = new TextEncoder().encode(texto);
  const digest = await globalThis.crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export async function gerarContrato(
  p: { id: string; numero: string; orcamento: Orcamento; cliente: Cliente; empresa: Empresa },
  agora: Date,
): Promise<Contrato> {
  const { orcamento, cliente, empresa } = p;
  if (orcamento.status !== "aprovado")
    throw new ErroDeDominio(
      "CONTRATO_SEM_APROVACAO",
      "O contrato só pode ser gerado a partir de um orçamento aprovado.",
    );
  if (cliente.anonimizadoEm)
    throw new ErroDeDominio("CLIENTE_ANONIMIZADO", "Cliente anonimizado não pode receber contrato.");
  if (!cliente.documento)
    throw new ErroDeDominio("CONTRATO_SEM_DOCUMENTO", "Informe o CPF/CNPJ do cliente para gerar o contrato.");

  const totais = calcularTotais(orcamento.itens, orcamento.desconto);
  const contratada = parteEmpresa(empresa);
  const contratante = parteCliente(cliente);
  const clausulas = montarClausulas({
    orcamentoNumero: orcamento.numero,
    empresa,
    enderecoServico: cliente.endereco,
    totais,
    condicoes: orcamento.condicoes,
    garantias: orcamento.garantias,
    categoriasIds: orcamento.categoriasIds,
  });
  const conteudo: ConteudoContrato = {
    numero: p.numero,
    orcamentoNumero: orcamento.numero,
    contratada,
    contratante,
    itens: orcamento.itens,
    totais,
    condicoes: orcamento.condicoes,
    garantias: orcamento.garantias,
    clausulas,
  };
  return {
    id: p.id,
    ...conteudo,
    orcamentoId: orcamento.id,
    clienteId: cliente.id,
    titulo: orcamento.titulo,
    categoriasIds: orcamento.categoriasIds,
    cidadeForo: empresa.cidadeForo,
    hashConteudo: await sha256Hex(conteudoCanonico(conteudo)),
    status: "aguardando_assinatura",
    geradoEm: agora.toISOString(),
  };
}

export interface DadosAssinatura {
  signatarioNome: string;
  signatarioDocumento: string;
  metodo: MetodoAssinatura;
  imagemPng?: string;
  aceitouTermos: boolean;
  userAgent?: string;
}

export async function assinarContrato(c: Contrato, d: DadosAssinatura, agora: Date): Promise<Contrato> {
  if (c.status === "assinado") throw new ErroDeDominio("CONTRATO_JA_ASSINADO", "Este contrato já foi assinado.");
  if (c.status === "cancelado")
    throw new ErroDeDominio("CONTRATO_CANCELADO", "Contrato cancelado não pode ser assinado.");
  if (!d.aceitouTermos)
    throw new ErroDeDominio("ASSINATURA_SEM_ACEITE", "É necessário aceitar os termos do contrato para assinar.");
  if (!d.signatarioNome.trim() || !d.signatarioDocumento.trim())
    throw new ErroDeDominio("ASSINATURA_SEM_IDENTIFICACAO", "Informe nome e CPF/CNPJ de quem está assinando.");
  if (d.metodo === "desenho" && !d.imagemPng)
    throw new ErroDeDominio("ASSINATURA_SEM_DESENHO", "Desenhe a assinatura no espaço indicado.");

  // Reconfere a integridade: o texto que o cliente leu é o texto que está sendo assinado.
  const hashAtual = await sha256Hex(conteudoCanonico(c));
  if (hashAtual !== c.hashConteudo)
    throw new ErroDeDominio("CONTRATO_ADULTERADO", "O conteúdo do contrato foi alterado após a geração.");

  return {
    ...c,
    status: "assinado",
    assinatura: {
      signatarioNome: d.signatarioNome.trim(),
      signatarioDocumento: d.signatarioDocumento.trim(),
      assinadoEm: agora.toISOString(),
      metodo: d.metodo,
      imagemPng: d.imagemPng,
      hashConteudo: hashAtual,
      userAgent: d.userAgent,
    },
  };
}

// ---------- pagamentos: só depois da assinatura ----------

export const totalPago = (pagamentos: Pagamento[]): Centavos => pagamentos.reduce((s, p) => s + p.valor, 0);

export function situacaoPagamento(c: Contrato, pagamentos: Pagamento[]): SituacaoPagamento {
  const pago = totalPago(pagamentos);
  if (pago <= 0) return "pendente";
  return pago >= c.totais.total ? "quitado" : "parcial";
}

export function registrarPagamento(
  c: Contrato,
  existentes: Pagamento[],
  p: { id: string; valor: Centavos; forma: string; observacao?: string },
  agora: Date,
): Pagamento {
  if (c.status !== "assinado")
    throw new ErroDeDominio(
      "PAGAMENTO_SEM_CONTRATO_ASSINADO",
      "O pagamento só é liberado depois que o contrato for assinado.",
    );
  if (p.valor <= 0) throw new ErroDeDominio("PAGAMENTO_INVALIDO", "O valor do pagamento deve ser maior que zero.");
  if (totalPago(existentes) + p.valor > c.totais.total)
    throw new ErroDeDominio("PAGAMENTO_EXCEDE_TOTAL", "O pagamento ultrapassa o valor do contrato.");
  return {
    id: p.id,
    contratoId: c.id,
    valor: p.valor,
    forma: p.forma,
    registradoEm: agora.toISOString(),
    observacao: p.observacao ?? "",
  };
}
