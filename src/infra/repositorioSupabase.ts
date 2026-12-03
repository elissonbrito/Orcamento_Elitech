import type { PostgrestError, SupabaseClient } from "@supabase/supabase-js";
import type { Repositorio, Repositorios } from "../application/portas";
import { ErroDeDominio } from "../domain/erros";

/** Erros levantados pelas travas do banco (RAISE ... errcode 'P0001') viram erro de regra de negócio. */
function traduzir(erro: PostgrestError): Error {
  console.error("[Elitech] Erro do Supabase:", erro.code, erro.message, erro.details ?? "", erro.hint ?? "");
  if (erro.code === "P0001") return new ErroDeDominio("BANCO_REGRA", erro.message);
  if (erro.code === "42501" || erro.code === "PGRST301")
    return new ErroDeDominio("SEM_PERMISSAO", "Sem permissão. Entre novamente no sistema.");
  return new Error(`${erro.code}: ${erro.message}`);
}

/**
 * Cada coleção é uma tabela com o documento em `dados` (jsonb). `owner_id` é preenchido pelo banco
 * (default auth.uid()) e o RLS garante que cada usuário só vê as próprias linhas.
 */
class RepositorioSupabase<T extends { id: string }> implements Repositorio<T> {
  constructor(
    private readonly db: SupabaseClient,
    private readonly tabela: string,
    /** Tabelas "só acrescenta" (auditoria) não têm permissão de update: usa insert simples. */
    private readonly soAcrescenta = false,
  ) {}

  async obter(id: string) {
    const { data, error } = await this.db.from(this.tabela).select("dados").eq("id", id).maybeSingle();
    if (error) throw traduzir(error);
    return (data?.dados as T | undefined) ?? undefined;
  }

  async listar() {
    const todos: T[] = [];
    const LOTE = 1000; // limite padrão de linhas por resposta da API
    for (let de = 0; ; de += LOTE) {
      const { data, error } = await this.db.from(this.tabela).select("dados").order("id").range(de, de + LOTE - 1);
      if (error) throw traduzir(error);
      todos.push(...(data ?? []).map((l) => l.dados as T));
      if (!data || data.length < LOTE) return todos;
    }
  }

  async salvar(entidade: T) {
    const linha = { id: entidade.id, dados: entidade };
    const { error } = this.soAcrescenta
      ? await this.db.from(this.tabela).insert(linha)
      : await this.db.from(this.tabela).upsert(linha);
    if (error) throw traduzir(error);
  }

  async remover(id: string) {
    const { error } = await this.db.from(this.tabela).delete().eq("id", id);
    if (error) throw traduzir(error);
  }
}

export function criarRepositoriosSupabase(db: SupabaseClient): Repositorios {
  const repo = <T extends { id: string }>(t: string, soAcrescenta = false) => new RepositorioSupabase<T>(db, t, soAcrescenta);
  return {
    clientes: repo("clientes"),
    categorias: repo("categorias"),
    itensCatalogo: repo("itens_catalogo"),
    orcamentos: repo("orcamentos"),
    contratos: repo("contratos"),
    pagamentos: repo("pagamentos"),
    empresa: repo("empresa"),
    auditoria: repo("auditoria", true),
  };
}
