import { CONDICOES_PADRAO, type CondicoesPagamento } from "./orcamento";

export interface Empresa {
  id: "empresa";
  razaoSocial: string;
  nomeFantasia: string;
  cnpj: string;
  endereco: string;
  cidadeForo: string;
  telefone: string;
  email: string;
  site: string;
  responsavel: string;
  /** Contato do encarregado/canal de privacidade (LGPD, art. 41). */
  emailPrivacidade: string;
  /** Anos de retenção de contratos assinados (obrigações legais e defesa em disputas). */
  retencaoContratosAnos: number;
  /** Condições que todo orçamento novo já recebe (entrada, parcelas, forma, prazos). Ajustáveis em cada orçamento. */
  condicoesPadrao?: CondicoesPagamento;
}

/** Valores iniciais: o dono preenche os dados reais na tela "Empresa". */
export const EMPRESA_PADRAO: Empresa = {
  id: "empresa",
  razaoSocial: "Elitech Tecnologia e Segurança",
  nomeFantasia: "Elitech",
  cnpj: "00.000.000/0000-00",
  endereco: "Maricá, RJ",
  cidadeForo: "Maricá/RJ",
  telefone: "(00) 00000-0000",
  email: "contato@seudominio.com.br",
  site: "",
  responsavel: "Responsável Elitech",
  emailPrivacidade: "privacidade@seudominio.com.br",
  retencaoContratosAnos: 5,
  condicoesPadrao: { ...CONDICOES_PADRAO },
};
