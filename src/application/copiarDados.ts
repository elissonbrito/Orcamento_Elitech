import type { Repositorios } from "./portas";

/**
 * Ordem importa: o banco só aceita pagamento de contrato já assinado,
 * então contratos entram antes dos pagamentos.
 */
const ORDEM: (keyof Repositorios)[] = [
  "empresa",
  "categorias",
  "itensCatalogo",
  "clientes",
  "orcamentos",
  "contratos",
  "pagamentos",
  "auditoria",
];

export interface ResumoCopia {
  copiados: number;
  mantidos: number;
}

/**
 * Copia todos os registros de `origem` para `destino` (ex.: navegador → Supabase, ou backup JSON → Supabase).
 * - Registros novos são criados; os existentes são atualizados com a versão da origem.
 * - Contrato já assinado no destino e eventos de auditoria existentes nunca são sobrescritos.
 * Pode ser executado mais de uma vez sem duplicar nada.
 */
export async function copiarDados(origem: Repositorios, destino: Repositorios): Promise<ResumoCopia> {
  const resumo: ResumoCopia = { copiados: 0, mantidos: 0 };
  for (const colecao of ORDEM) {
    const de = origem[colecao] as Repositorios["clientes"];
    const para = destino[colecao] as Repositorios["clientes"];
    for (const entidade of await de.listar()) {
      const existente = (await para.obter(entidade.id)) as { status?: string } | undefined;
      const intocavel =
        existente && (colecao === "auditoria" || (colecao === "contratos" && existente.status === "assinado"));
      if (intocavel) {
        resumo.mantidos++;
        continue;
      }
      await para.salvar(entidade);
      resumo.copiados++;
    }
  }
  return resumo;
}
