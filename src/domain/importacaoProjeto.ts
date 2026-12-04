import type { Categoria, ItemCatalogo, Unidade } from "./catalogo";
import type { Cliente } from "./cliente";
import { ErroDeDominio } from "./erros";

/**
 * Importação da "Lista para orçamento" gerada pelo sistema Elitech Projetos (arquivo JSON).
 * Os dois sistemas são independentes: nenhum lê o banco do outro. O projeto manda só o que o
 * orçamento precisa (itens SEM preço); o preço é definido aqui.
 *
 * Formato (versão 1), definido em Elitech_projetos/src/domain/exportacoes.ts:
 * { formato: "elitech.lista-orcamento", versaoFormato: 1, projeto, cliente, local, documento, itens[] }
 */
export const FORMATO_LISTA_PROJETO = "elitech.lista-orcamento";
export const VERSAO_MAXIMA_LISTA = 1;

export interface ItemListaProjeto {
  tipo: string; // equipamento | material | servico
  fabricante: string;
  codigo: string;
  descricao: string;
  unidade: string;
  quantidade: number;
  origem: string;
  observacao: string;
}

export interface ListaProjeto {
  versaoFormato: number;
  projeto: { numero: string; titulo: string };
  cliente: { nome: string; cnpj?: string; razaoSocial?: string; idNoOrcamento?: string };
  local: { nome: string; tipo: string };
  documento: { versao: number; emitidoEm: string; hash: string; escopo: string };
  itens: ItemListaProjeto[];
}

/** De onde veio o orçamento (guardado nele para conferência e para registrar a aprovação no projeto). */
export interface OrigemProjeto {
  numero: string;
  titulo: string;
  versaoDocumento: number;
  hash: string;
  emitidoEm: string;
  local: string;
}

const invalido = (detalhe: string) =>
  new ErroDeDominio("LISTA_PROJETO_INVALIDA", `Este arquivo não é uma Lista para orçamento do Elitech Projetos (${detalhe}).`);

const texto = (v: unknown) => (typeof v === "string" ? v.trim() : typeof v === "number" ? String(v) : "");
const objeto = (v: unknown): Record<string, unknown> =>
  v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {};

/** Lê e confere o JSON. Itens sem descrição ou com quantidade inválida tornam o arquivo inválido (nada é importado pela metade). */
export function lerListaProjeto(json: string): ListaProjeto {
  let bruto: unknown;
  try {
    bruto = JSON.parse(json.replace(/^﻿/, ""));
  } catch {
    throw invalido("não é JSON");
  }
  const r = objeto(bruto);
  if (r.formato !== FORMATO_LISTA_PROJETO) {
    if (r.versao !== undefined && r.dados !== undefined)
      throw new ErroDeDominio("LISTA_PROJETO_INVALIDA", "Este arquivo é um backup do orçamento. Use “Restaurar backup” na tela Empresa.");
    throw invalido("formato desconhecido");
  }
  const versaoFormato = Number(r.versaoFormato);
  if (!Number.isInteger(versaoFormato) || versaoFormato < 1) throw invalido("versão do formato ausente");
  if (versaoFormato > VERSAO_MAXIMA_LISTA)
    throw new ErroDeDominio(
      "LISTA_PROJETO_VERSAO",
      `A lista foi gerada numa versão mais nova do Elitech Projetos (formato ${versaoFormato}). Atualize o sistema de orçamentos.`,
    );

  const projeto = objeto(r.projeto);
  const cliente = objeto(r.cliente);
  const local = objeto(r.local);
  const documento = objeto(r.documento);
  if (!texto(projeto.numero)) throw invalido("sem número do projeto");
  const versaoDoc = Number(documento.versao);
  if (!Number.isInteger(versaoDoc) || versaoDoc < 1 || !texto(documento.hash)) throw invalido("sem versão ou código do documento");
  if (!Array.isArray(r.itens)) throw invalido("sem itens");

  const itens = r.itens.map((bruto, n): ItemListaProjeto => {
    const i = objeto(bruto);
    const quantidade = Number(i.quantidade);
    const descricao = texto(i.descricao);
    if (!descricao) throw invalido(`item ${n + 1} sem descrição`);
    if (!Number.isFinite(quantidade) || quantidade <= 0) throw invalido(`item ${n + 1} (“${descricao}”) com quantidade inválida`);
    return {
      tipo: texto(i.tipo),
      fabricante: texto(i.fabricante),
      codigo: texto(i.codigo),
      descricao,
      unidade: texto(i.unidade),
      quantidade,
      origem: texto(i.origem),
      observacao: texto(i.observacao),
    };
  });
  if (itens.length === 0)
    throw new ErroDeDominio("LISTA_PROJETO_VAZIA", "A lista do projeto não tem itens. Confira o levantamento no Elitech Projetos.");

  const opcional = (v: unknown) => texto(v) || undefined;
  return {
    versaoFormato,
    projeto: { numero: texto(projeto.numero), titulo: texto(projeto.titulo) },
    cliente: {
      nome: texto(cliente.nome),
      ...(opcional(cliente.cnpj) ? { cnpj: texto(cliente.cnpj) } : {}),
      ...(opcional(cliente.razaoSocial) ? { razaoSocial: texto(cliente.razaoSocial) } : {}),
      ...(opcional(cliente.idNoOrcamento) ? { idNoOrcamento: texto(cliente.idNoOrcamento) } : {}),
    },
    local: { nome: texto(local.nome), tipo: texto(local.tipo) },
    documento: { versao: versaoDoc, emitidoEm: texto(documento.emitidoEm), hash: texto(documento.hash), escopo: texto(documento.escopo) },
    itens,
  };
}

// ---------- cliente ----------

/** CNPJ só com letras e números, em maiúsculas (aceita o CNPJ alfanumérico da Receita). */
const chaveCnpj = (v: string) => v.toUpperCase().replace(/[^0-9A-Z]/g, "");

/**
 * Cliente do orçamento que corresponde ao da lista: primeiro pelo vínculo (id que o projeto
 * recebeu daqui), depois pelo CNPJ. Pessoa física sem vínculo não é reconhecida (homônimos).
 */
export function encontrarClienteDaLista(lista: ListaProjeto, clientes: Cliente[]): Cliente | undefined {
  const ativos = clientes.filter((c) => !c.anonimizadoEm);
  const { idNoOrcamento, cnpj } = lista.cliente;
  const peloVinculo = idNoOrcamento ? ativos.find((c) => c.id === idNoOrcamento) : undefined;
  if (peloVinculo) return peloVinculo;
  if (!cnpj || chaveCnpj(cnpj).length !== 14) return undefined;
  return ativos.find((c) => c.tipo === "PJ" && chaveCnpj(c.documento) === chaveCnpj(cnpj));
}

// ---------- itens ----------

const UNIDADES: Record<string, Unidade> = {
  un: "un", und: "un", unid: "un", unidade: "un", unidades: "un", pc: "un", pç: "un", peca: "un", peça: "un", pcs: "un", cj: "un", conjunto: "un", kit: "un",
  m: "m", mt: "m", mts: "m", metro: "m", metros: "m",
  h: "h", hr: "h", hs: "h", hora: "h", horas: "h",
  vb: "vb", verba: "vb", sv: "vb", servico: "vb", serviço: "vb",
  mes: "mês", mês: "mês", mensal: "mês",
  ponto: "ponto", pontos: "ponto", pt: "ponto",
  par: "par", pares: "par",
};

/** Unidade do projeto (texto livre) na unidade do orçamento. `reconhecida: false` quando caiu no padrão "un". */
export function converterUnidade(unidade: string): { unidade: Unidade; reconhecida: boolean } {
  const u = UNIDADES[unidade.trim().toLowerCase().replace(/\.$/, "")];
  return u ? { unidade: u, reconhecida: true } : { unidade: "un", reconhecida: false };
}

const normalizar = (t: string) =>
  t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

const slug = (t: string) => normalizar(t).replace(/ /g, "-");

/** Nome com que o item entra no catálogo: descrição + fabricante/código, quando houver. */
export function nomeDoItemDoProjeto(i: ItemListaProjeto): string {
  const marca = [i.fabricante, i.codigo].filter(Boolean).join(" ");
  return marca && !normalizar(i.descricao).includes(normalizar(marca)) ? `${i.descricao} (${marca})` : i.descricao;
}

/** Id estável: importar de novo (ou outro projeto com o mesmo item) reaproveita o item criado antes. */
export const idDoItemDoProjeto = (i: ItemListaProjeto) => `projeto-${slug(nomeDoItemDoProjeto(i))}`.slice(0, 120);

const NOMES_TIPO: Record<string, string> = { equipamento: "Equipamentos", material: "Materiais", servico: "Serviços" };

export interface ItemAnalisado {
  item: ItemListaProjeto;
  /** Item do catálogo correspondente, se já existe. */
  catalogo?: ItemCatalogo;
  /** Item a criar no catálogo (preço R$ 0), quando não existe. */
  novo?: ItemCatalogo;
  avisos: string[];
}

/**
 * Casa cada item da lista com o catálogo (pelo id gerado em importações anteriores ou pelo nome,
 * sem diferenciar acentos e maiúsculas). Os que não existem viram itens novos, sem preço,
 * no tipo de serviço escolhido. Itens inativos no catálogo também são reaproveitados (e reativados).
 */
export function analisarItens(lista: ListaProjeto, catalogo: ItemCatalogo[], categoriaNovos: Categoria): ItemAnalisado[] {
  const porId = new Map(catalogo.map((c) => [c.id, c]));
  const porNome = new Map<string, ItemCatalogo>();
  for (const c of catalogo) if (!porNome.has(normalizar(c.nome)) || c.ativo) porNome.set(normalizar(c.nome), c);

  return lista.itens.map((item) => {
    const avisos: string[] = [];
    const { unidade, reconhecida } = converterUnidade(item.unidade);
    const nome = nomeDoItemDoProjeto(item);
    const existente = porId.get(idDoItemDoProjeto(item)) ?? porNome.get(normalizar(nome)) ?? porNome.get(normalizar(item.descricao));
    if (existente) {
      if (reconhecida && existente.unidade !== unidade)
        avisos.push(`unidade no projeto é “${item.unidade}”, no catálogo é “${existente.unidade}”: confira a quantidade`);
      return { item, catalogo: existente, avisos };
    }
    if (!reconhecida) avisos.push(`unidade “${item.unidade || "vazia"}” não reconhecida: entrou como “un”`);
    const novo: ItemCatalogo = {
      id: idDoItemDoProjeto(item),
      categoriaId: categoriaNovos.id,
      grupo: `Do projeto · ${NOMES_TIPO[item.tipo] ?? "Itens"}`,
      nome,
      unidade,
      precoMaterial: 0,
      precoMaoDeObra: 0,
      ativo: true,
    };
    porId.set(novo.id, novo); // o mesmo item repetido na lista é criado uma vez só
    porNome.set(normalizar(nome), novo);
    return { item, novo, avisos };
  });
}

/** Quantidade por item do catálogo (itens repetidos na lista são somados). */
export function quantidadesPorItem(analise: ItemAnalisado[]): Map<string, { item: ItemCatalogo; quantidade: number }> {
  const mapa = new Map<string, { item: ItemCatalogo; quantidade: number }>();
  for (const a of analise) {
    const c = (a.catalogo ?? a.novo)!;
    const atual = mapa.get(c.id);
    mapa.set(c.id, { item: c, quantidade: Math.round(((atual?.quantidade ?? 0) + a.item.quantidade) * 1000) / 1000 });
  }
  return mapa;
}

export const origemDaLista = (l: ListaProjeto): OrigemProjeto => ({
  numero: l.projeto.numero,
  titulo: l.projeto.titulo,
  versaoDocumento: l.documento.versao,
  hash: l.documento.hash,
  emitidoEm: l.documento.emitidoEm,
  local: l.local.nome,
});

/** Texto que vai nas observações do orçamento (aparece no PDF) para o cliente reconhecer o projeto. */
export function observacoesDaLista(l: ListaProjeto): string {
  const ref = `Conforme projeto ${l.projeto.numero}${l.projeto.titulo ? ` (${l.projeto.titulo})` : ""}, documento versão ${l.documento.versao}, código ${l.documento.hash.slice(0, 12)}.`;
  return [ref, l.local.nome ? `Local: ${l.local.nome}.` : "", l.documento.escopo ? `Escopo: ${l.documento.escopo}` : ""]
    .filter(Boolean)
    .join("\n");
}
