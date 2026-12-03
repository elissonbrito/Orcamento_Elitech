import { ErroDeDominio } from "./erros";
import { validarDocumento } from "./documento";

export type TipoPessoa = "PF" | "PJ";

/** Bases legais da LGPD (art. 7º) que fazem sentido para a atividade da Elitech. */
export type BaseLegal =
  | "execucao_contrato" // art. 7º, V — contrato e procedimentos preliminares
  | "consentimento" // art. 7º, I
  | "legitimo_interesse"; // art. 7º, IX

export interface Consentimento {
  baseLegal: BaseLegal;
  finalidade: string;
  registradoEm: string; // ISO
  canal: string; // ex.: "presencial", "whatsapp", "formulário"
}

export interface Cliente {
  id: string;
  tipo: TipoPessoa;
  nome: string;
  documento: string;
  email: string;
  telefone: string;
  endereco: string;
  observacoes: string;
  consentimento: Consentimento;
  criadoEm: string;
  anonimizadoEm?: string;
}

export interface DadosNovoCliente {
  tipo: TipoPessoa;
  nome: string;
  documento?: string;
  email?: string;
  telefone?: string;
  endereco?: string;
  observacoes?: string;
  baseLegal?: BaseLegal;
  finalidade?: string;
  canal?: string;
}

export const FINALIDADE_PADRAO =
  "Elaboração de orçamentos, execução e cobrança de serviços de tecnologia e segurança contratados.";

export function criarCliente(dados: DadosNovoCliente, id: string, agora: Date): Cliente {
  if (!dados.nome?.trim()) throw new ErroDeDominio("CLIENTE_NOME", "Informe o nome do cliente.");
  if (!dados.baseLegal)
    throw new ErroDeDominio(
      "CLIENTE_BASE_LEGAL",
      "Informe a base legal (LGPD) para tratar os dados deste cliente.",
    );
  const documento = dados.documento?.trim() ?? "";
  if (documento && !validarDocumento(documento, dados.tipo))
    throw new ErroDeDominio("CLIENTE_DOCUMENTO", `${dados.tipo === "PF" ? "CPF" : "CNPJ"} inválido.`);

  return {
    id,
    tipo: dados.tipo,
    nome: dados.nome.trim(),
    documento,
    email: dados.email?.trim() ?? "",
    telefone: dados.telefone?.trim() ?? "",
    endereco: dados.endereco?.trim() ?? "",
    observacoes: dados.observacoes?.trim() ?? "",
    consentimento: {
      baseLegal: dados.baseLegal,
      finalidade: dados.finalidade?.trim() || FINALIDADE_PADRAO,
      registradoEm: agora.toISOString(),
      canal: dados.canal?.trim() || "presencial",
    },
    criadoEm: agora.toISOString(),
  };
}

/** Direito de eliminação (art. 18, VI): remove dados pessoais, preservando só o vínculo. */
export function anonimizarCliente(cliente: Cliente, agora: Date): Cliente {
  return {
    ...cliente,
    nome: "Titular anonimizado",
    documento: "",
    email: "",
    telefone: "",
    endereco: "",
    observacoes: "",
    anonimizadoEm: agora.toISOString(),
  };
}
