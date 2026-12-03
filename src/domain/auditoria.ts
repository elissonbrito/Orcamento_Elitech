export interface EventoAuditoria {
  id: string;
  quando: string;
  acao: string;
  entidade: "cliente" | "orcamento" | "contrato" | "pagamento" | "catalogo" | "empresa";
  entidadeId: string;
  /** Nunca inclua dados pessoais aqui (minimização): use apenas códigos e números. */
  detalhe?: string;
}
