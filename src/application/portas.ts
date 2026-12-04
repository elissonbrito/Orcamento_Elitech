import type { Categoria, ItemCatalogo } from "../domain/catalogo";
import type { Cliente } from "../domain/cliente";
import type { Contrato, Pagamento } from "../domain/contrato";
import type { Empresa } from "../domain/empresa";
import type { Orcamento } from "../domain/orcamento";
import type { EventoAuditoria } from "../domain/auditoria";

/**
 * Porta de persistência. A UI e os serviços só conhecem esta interface;
 * hoje há uma implementação em localStorage/memória e depois entra a do Supabase.
 */
export interface Repositorio<T extends { id: string }> {
  obter(id: string): Promise<T | undefined>;
  listar(): Promise<T[]>;
  salvar(entidade: T): Promise<void>;
  remover(id: string): Promise<void>;
}

export interface Repositorios {
  clientes: Repositorio<Cliente>;
  categorias: Repositorio<Categoria>;
  itensCatalogo: Repositorio<ItemCatalogo>;
  orcamentos: Repositorio<Orcamento>;
  contratos: Repositorio<Contrato>;
  pagamentos: Repositorio<Pagamento>;
  empresa: Repositorio<Empresa>;
  auditoria: Repositorio<EventoAuditoria>;
}

export interface Dependencias {
  repos: Repositorios;
  relogio: () => Date;
  gerarId: () => string;
}

export type Papel = "dono" | "cliente";

/** Porta de autenticação. Só existe quando há backend (Supabase); no modo local é `null`. */
export interface Usuario {
  id: string;
  email: string;
  /** Definido no banco (tabela `perfis`). `null`: usuário sem acesso liberado. */
  papel: Papel | null;
}

export interface Autenticacao {
  usuarioAtual(): Promise<Usuario | null>;
  entrar(email: string, senha: string): Promise<Usuario>;
  sair(): Promise<void>;
  /** Avisa quando a sessão muda (login, logout, expiração). Retorna a função para parar de ouvir. */
  aoMudar(callback: (usuario: Usuario | null) => void): () => void;
}

/** Dados públicos de um CNPJ (cadastro da Receita Federal), já formatados para o sistema. */
export interface DadosCnpj {
  cnpj: string; // só dígitos
  razaoSocial: string;
  nomeFantasia: string;
  situacao: string; // ex.: "ATIVA", "BAIXADA"
  ativa: boolean;
  endereco: string; // logradouro, número, complemento, bairro, cidade/UF, CEP
  cidadeUf: string; // ex.: "Maricá/RJ"
  telefone: string;
  email: string;
  atividadePrincipal: string;
}

/** Porta para consultar CNPJ em uma fonte de dados abertos. */
export interface ConsultaCnpj {
  consultar(cnpj: string): Promise<DadosCnpj>;
}
