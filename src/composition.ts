import { copiarDados, type ResumoCopia } from "./application/copiarDados";
import type { Repositorios } from "./application/portas";
import { criarServicos } from "./application/servicos";
import { calcularTotais, novoOrcamento } from "./domain/orcamento";
import { criarAutenticacaoSupabase, criarClienteSupabase } from "./infra/autenticacaoSupabase";
import { ArmazenamentoEmMemoria, criarRepositorios } from "./infra/repositorioArmazenamento";
import { criarRepositoriosSupabase } from "./infra/repositorioSupabase";
import { comAtraso } from "./infra/repositorioComAtraso";
import { criarConsultaCnpjBrasilApi } from "./infra/consultaCnpjBrasilApi";

const PREFIXO = "elitech";

/**
 * Composition root do navegador.
 * - Com VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY no .env → dados no Supabase, com login.
 * - Sem eles → modo local (localStorage), sem login.
 */
const supabase = criarClienteSupabase();
export const modoNuvem = supabase !== null;
export const autenticacao = supabase ? criarAutenticacaoSupabase(supabase) : null;

const reposBase: Repositorios = supabase ? criarRepositoriosSupabase(supabase) : criarRepositorios(localStorage, PREFIXO);
/** Só em desenvolvimento: VITE_SIMULAR_ATRASO_MS=400 simula a demora de um banco remoto. */
const atraso = import.meta.env.DEV ? Number(import.meta.env.VITE_SIMULAR_ATRASO_MS ?? 0) : 0;
const repos: Repositorios = atraso > 0 ? comAtraso(reposBase, atraso) : reposBase;

export const servicos = criarServicos({
  repos,
  relogio: () => new Date(),
  gerarId: () => crypto.randomUUID(),
});

/** Consulta de dados abertos de CNPJ (BrasilAPI). */
export const consultaCnpj = criarConsultaCnpjBrasilApi();

// ---------- backup (formato JSON compatível entre modo local e nuvem) ----------

/** Nome de cada coleção no backup (o mesmo das chaves do localStorage). */
const CHAVES: Record<keyof Repositorios, string> = {
  clientes: "clientes",
  categorias: "categorias",
  itensCatalogo: "itens",
  orcamentos: "orcamentos",
  contratos: "contratos",
  pagamentos: "pagamentos",
  empresa: "empresa",
  auditoria: "auditoria",
};

export async function exportarBackup(): Promise<string> {
  const dados: Record<string, string> = {};
  for (const [colecao, chave] of Object.entries(CHAVES) as [keyof Repositorios, string][]) {
    dados[`${PREFIXO}:${chave}`] = JSON.stringify(await repos[colecao].listar());
  }
  return JSON.stringify({ versao: 1, geradoEm: new Date().toISOString(), dados }, null, 2);
}

/** Restaura um backup JSON. Na nuvem, mescla com o que já existe (não apaga nada). */
export async function importarBackup(json: string): Promise<ResumoCopia> {
  const { dados } = JSON.parse(json) as { dados: Record<string, string> };
  if (!dados || typeof dados !== "object") throw new Error("Backup inválido");
  const memoria = new ArmazenamentoEmMemoria();
  for (const [chave, valor] of Object.entries(dados)) {
    if (chave.startsWith(`${PREFIXO}:`)) memoria.setItem(chave, valor);
  }
  return copiarDados(criarRepositorios(memoria, PREFIXO), repos);
}

// ---------- migração: dados que ficaram no navegador (antes do Supabase) ----------

export function haDadosNoNavegador(): boolean {
  if (!modoNuvem) return false;
  for (let i = 0; i < localStorage.length; i++) {
    const chave = localStorage.key(i);
    if (chave?.startsWith(`${PREFIXO}:`) && chave !== `${PREFIXO}:migrado`) return true;
  }
  return false;
}

export async function enviarDadosDoNavegadorParaNuvem(): Promise<ResumoCopia> {
  const resumo = await copiarDados(criarRepositorios(localStorage, PREFIXO), repos);
  localStorage.setItem(`${PREFIXO}:migrado`, new Date().toISOString());
  return resumo;
}

/** Apaga a cópia local (só depois de enviada para a nuvem). */
export function limparDadosDoNavegador(): void {
  const chaves: string[] = [];
  for (let i = 0; i < localStorage.length; i++) {
    const chave = localStorage.key(i);
    if (chave?.startsWith(`${PREFIXO}:`)) chaves.push(chave);
  }
  chaves.forEach((c) => localStorage.removeItem(c));
}

export const dadosDoNavegadorJaEnviados = () => localStorage.getItem(`${PREFIXO}:migrado`) !== null;

// ---------- autoteste de gravação (diagnóstico na tela "Empresa") ----------

export interface EtapaTeste {
  etapa: string;
  ok: boolean;
  detalhe: string;
}

/**
 * Repete o caminho real de um orçamento (criar, definir quantidades, reler) num orçamento de teste,
 * mostrando o resultado de cada etapa. No fim apaga o orçamento de teste.
 */
export async function testarGravacao(): Promise<EtapaTeste[]> {
  const etapas: EtapaTeste[] = [];
  const passo = async <T>(etapa: string, acao: () => Promise<T>, descrever: (r: T) => string, conferir: (r: T) => boolean = () => true) => {
    try {
      const r = await acao();
      etapas.push({ etapa, ok: conferir(r), detalhe: descrever(r) });
      return r;
    } catch (e) {
      const err = e as { codigo?: string; code?: string; message?: string };
      etapas.push({ etapa, ok: false, detalhe: `${err.codigo ?? err.code ?? "erro"}: ${err.message ?? String(e)}` });
      return undefined;
    }
  };

  await passo("Modo", async () => (modoNuvem ? "Supabase" : "navegador (localStorage)"), (r) => r);
  if (autenticacao) await passo("Usuário logado", () => autenticacao.usuarioAtual(), (u) => u?.email ?? "nenhum", (u) => !!u);
  const categorias = await passo("Ler categorias", () => repos.categorias.listar(), (r) => `${r.length} categorias`, (r) => r.length > 0);
  const itens = await passo("Ler itens do catálogo", () => repos.itensCatalogo.listar(), (r) => `${r.length} itens`, (r) => r.length >= 2);
  const clientes = await passo("Ler clientes", () => repos.clientes.listar(), (r) => `${r.length} clientes`);
  if (!categorias?.length || !itens || itens.length < 2) return etapas;

  const id = `teste-${crypto.randomUUID()}`;
  const cat = categorias[0];
  const doCat = itens.filter((i) => i.categoriaId === cat.id);
  const [a, b] = doCat.length >= 2 ? doCat : itens;
  const o = novoOrcamento({ id, numero: "TESTE-DIAGNOSTICO", clienteId: clientes?.[0]?.id ?? "teste", titulo: "Teste de gravação", categorias: [cat] }, new Date());

  await passo("Criar orçamento de teste", () => repos.orcamentos.salvar(o), () => "gravado");
  await passo("Reler orçamento criado", () => repos.orcamentos.obter(id), (r) => (r ? `encontrado, ${r.itens.length} itens` : "NÃO encontrado"), (r) => !!r);
  await passo(`Quantidade 4 de "${a.nome}"`, () => servicos.orcamentos.definirQuantidade(id, a.id, 4), (r) => `serviço devolveu ${r.itens.length} item(ns)`, (r) => r.itens.length === 1);
  await passo("Reler do banco", () => repos.orcamentos.obter(id), (r) => (r ? `${r.itens.length} item(ns), atualizado ${r.atualizadoEm}` : "NÃO encontrado"), (r) => r?.itens.length === 1);
  await passo(`Quantidade 2 de "${b.nome}"`, () => servicos.orcamentos.definirQuantidade(id, b.id, 2), (r) => `serviço devolveu ${r.itens.length} item(ns)`, (r) => r.itens.length === 2);
  const final = await passo("Reler do banco", () => servicos.orcamentos.obter(id), (r) => `${r.itens.length} item(ns), total ${(calcularTotais(r.itens, r.desconto).total / 100).toFixed(2)}`, (r) => r.itens.length === 2);
  if (final) await passo("Quantidades gravadas", async () => final.itens.map((i) => `${i.quantidade}× ${i.nome}`).join("; "), (r) => r, () => final.itens.length === 2);
  await passo("Apagar orçamento de teste", () => repos.orcamentos.remover(id), () => "apagado");
  return etapas;
}
