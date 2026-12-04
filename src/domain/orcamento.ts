import { ErroDeDominio } from "./erros";
import { formatarBRL, formatarPercentual, percentualDe, type Centavos } from "./dinheiro";
import type { Categoria, ItemCatalogo, Unidade } from "./catalogo";
import type { OrigemProjeto } from "./importacaoProjeto";

export type StatusOrcamento = "rascunho" | "enviado" | "aprovado" | "recusado" | "contratado";

export interface ItemOrcamento {
  itemCatalogoId: string;
  categoriaId: string;
  grupo: string;
  nome: string;
  unidade: Unidade;
  quantidade: number;
  /** Preço unitário copiado do catálogo; pode ser alterado só neste orçamento. */
  precoMaterial: Centavos;
  precoMaoDeObra: Centavos;
}

export type Desconto =
  | { tipo: "nenhum" }
  | { tipo: "percentual"; valor: number } // 0–100
  | { tipo: "valor"; valor: Centavos };

export interface CondicoesPagamento {
  forma: string; // PIX, cartão, transferência...
  entradaPercentual: number;
  /**
   * Entrada combinada em reais (valor fixo). Quando existe, vale ela e o percentual é só referência;
   * quando não existe, a entrada é o percentual do total.
   */
  entradaValor?: Centavos;
  parcelas: number;
  validadeDias: number;
  prazoExecucaoDias: number;
}

export interface GarantiaServico {
  categoriaId: string;
  nome: string;
  dias: number;
  observacao: string;
}

export interface Orcamento {
  id: string;
  numero: string;
  clienteId: string;
  titulo: string;
  categoriasIds: string[];
  itens: ItemOrcamento[];
  desconto: Desconto;
  condicoes: CondicoesPagamento;
  garantias: GarantiaServico[];
  observacoes: string;
  status: StatusOrcamento;
  criadoEm: string;
  atualizadoEm: string;
  contratoId?: string;
  /** Preenchido quando o orçamento foi montado a partir da Lista para orçamento do Elitech Projetos. */
  origemProjeto?: OrigemProjeto;
}

export interface Totais {
  subtotalMaterial: Centavos;
  subtotalMaoDeObra: Centavos;
  subtotal: Centavos;
  desconto: Centavos;
  total: Centavos;
}

export const CONDICOES_PADRAO: CondicoesPagamento = {
  forma: "PIX ou transferência",
  entradaPercentual: 50,
  parcelas: 1,
  validadeDias: 15,
  prazoExecucaoDias: 7,
};

export function novoOrcamento(
  p: { id: string; numero: string; clienteId: string; titulo: string; categorias: Categoria[]; condicoes?: CondicoesPagamento },
  agora: Date,
): Orcamento {
  return {
    id: p.id,
    numero: p.numero,
    clienteId: p.clienteId,
    titulo: p.titulo,
    categoriasIds: p.categorias.map((c) => c.id),
    itens: [],
    desconto: { tipo: "nenhum" },
    condicoes: { ...(p.condicoes ?? CONDICOES_PADRAO) },
    garantias: p.categorias.map(garantiaDaCategoria),
    observacoes: "",
    status: "rascunho",
    criadoEm: agora.toISOString(),
    atualizadoEm: agora.toISOString(),
  };
}

export const garantiaDaCategoria = (c: Categoria): GarantiaServico => ({
  categoriaId: c.id,
  nome: c.nome,
  dias: c.garantiaDiasPadrao,
  observacao: c.garantiaObservacao,
});

// ---------- cálculo ----------

export const totalDoItem = (i: ItemOrcamento) => {
  const material = Math.round(i.precoMaterial * i.quantidade);
  const maoDeObra = Math.round(i.precoMaoDeObra * i.quantidade);
  return { material, maoDeObra, total: material + maoDeObra };
};

export function validarDesconto(subtotal: Centavos, d: Desconto): void {
  if (d.tipo === "percentual" && (d.valor < 0 || d.valor > 100))
    throw new ErroDeDominio("DESCONTO_INVALIDO", "O desconto percentual deve ficar entre 0% e 100%.");
  if (d.tipo === "valor" && d.valor < 0)
    throw new ErroDeDominio("DESCONTO_INVALIDO", "O desconto não pode ser negativo.");
  if (d.tipo === "valor" && d.valor > subtotal)
    throw new ErroDeDominio("DESCONTO_MAIOR_QUE_TOTAL", "O desconto não pode ser maior que o subtotal.");
}

export function descontoEmCentavos(subtotal: Centavos, d: Desconto): Centavos {
  if (d.tipo === "percentual") return percentualDe(subtotal, d.valor);
  if (d.tipo === "valor") return d.valor;
  return 0;
}

export function calcularTotais(itens: ItemOrcamento[], desconto: Desconto): Totais {
  let subtotalMaterial = 0;
  let subtotalMaoDeObra = 0;
  for (const item of itens) {
    const t = totalDoItem(item);
    subtotalMaterial += t.material;
    subtotalMaoDeObra += t.maoDeObra;
  }
  const subtotal = subtotalMaterial + subtotalMaoDeObra;
  const valorDesconto = Math.min(descontoEmCentavos(subtotal, desconto), subtotal);
  return {
    subtotalMaterial,
    subtotalMaoDeObra,
    subtotal,
    desconto: valorDesconto,
    total: subtotal - valorDesconto,
  };
}

// ---------- edição (funções puras: devolvem um novo orçamento) ----------

const EDITAVEIS: StatusOrcamento[] = ["rascunho", "enviado"];

export function garantirEditavel(o: Orcamento): void {
  if (!EDITAVEIS.includes(o.status))
    throw new ErroDeDominio(
      "ORCAMENTO_BLOQUEADO",
      `Orçamento ${o.status} não pode mais ser alterado. Reabra ou crie um novo.`,
    );
}

const tocar = (o: Orcamento, agora: Date, mudancas: Partial<Orcamento>): Orcamento => ({
  ...o,
  ...mudancas,
  atualizadoEm: agora.toISOString(),
});

/** Define a quantidade de um item. Quantidade 0 remove o item. */
export function definirQuantidade(
  o: Orcamento,
  item: ItemCatalogo,
  quantidade: number,
  agora: Date,
): Orcamento {
  garantirEditavel(o);
  if (!Number.isFinite(quantidade) || quantidade < 0)
    throw new ErroDeDominio("QUANTIDADE_INVALIDA", "A quantidade deve ser zero ou positiva.");
  const restantes = o.itens.filter((i) => i.itemCatalogoId !== item.id);
  if (quantidade === 0) return tocar(o, agora, { itens: restantes });
  const existente = o.itens.find((i) => i.itemCatalogoId === item.id);
  const atualizado: ItemOrcamento = existente
    ? { ...existente, quantidade }
    : {
        itemCatalogoId: item.id,
        categoriaId: item.categoriaId,
        grupo: item.grupo,
        nome: item.nome,
        unidade: item.unidade,
        quantidade,
        precoMaterial: item.precoMaterial,
        precoMaoDeObra: item.precoMaoDeObra,
      };
  // mantém a ordem original de inserção
  const itens = existente ? o.itens.map((i) => (i === existente ? atualizado : i)) : [...restantes, atualizado];
  return tocar(o, agora, { itens });
}

export function alterarPrecoDoItem(
  o: Orcamento,
  itemCatalogoId: string,
  precos: { material?: Centavos; maoDeObra?: Centavos },
  agora: Date,
): Orcamento {
  garantirEditavel(o);
  if (!o.itens.some((i) => i.itemCatalogoId === itemCatalogoId))
    throw new ErroDeDominio("ITEM_NAO_ENCONTRADO", "Item não está no orçamento.");
  if ((precos.material ?? 0) < 0 || (precos.maoDeObra ?? 0) < 0)
    throw new ErroDeDominio("PRECO_INVALIDO", "O preço não pode ser negativo.");
  const itens = o.itens.map((i) =>
    i.itemCatalogoId === itemCatalogoId
      ? {
          ...i,
          precoMaterial: precos.material ?? i.precoMaterial,
          precoMaoDeObra: precos.maoDeObra ?? i.precoMaoDeObra,
        }
      : i,
  );
  return tocar(o, agora, { itens });
}

export function definirDesconto(o: Orcamento, desconto: Desconto, agora: Date): Orcamento {
  garantirEditavel(o);
  validarDesconto(calcularTotais(o.itens, { tipo: "nenhum" }).subtotal, desconto);
  return tocar(o, agora, { desconto });
}

export function definirGarantia(o: Orcamento, categoriaId: string, dias: number, agora: Date): Orcamento {
  garantirEditavel(o);
  if (!Number.isInteger(dias) || dias < 0)
    throw new ErroDeDominio("GARANTIA_INVALIDA", "A garantia deve ser um número inteiro de dias.");
  if (!o.garantias.some((g) => g.categoriaId === categoriaId))
    throw new ErroDeDominio("GARANTIA_CATEGORIA", "Categoria não faz parte deste orçamento.");
  return tocar(o, agora, {
    garantias: o.garantias.map((g) => (g.categoriaId === categoriaId ? { ...g, dias } : g)),
  });
}

export function validarCondicoes(condicoes: CondicoesPagamento): void {
  if (!Number.isFinite(condicoes.entradaPercentual) || condicoes.entradaPercentual < 0 || condicoes.entradaPercentual > 100)
    throw new ErroDeDominio("CONDICOES_INVALIDAS", "A entrada deve ficar entre 0% e 100%.");
  if (!Number.isInteger(condicoes.parcelas) || condicoes.parcelas < 1)
    throw new ErroDeDominio("CONDICOES_INVALIDAS", "Informe ao menos 1 parcela.");
  if (condicoes.entradaValor !== undefined && (!Number.isFinite(condicoes.entradaValor) || condicoes.entradaValor < 0))
    throw new ErroDeDominio("CONDICOES_INVALIDAS", "A entrada em reais não pode ser negativa.");
}

export function definirCondicoes(o: Orcamento, condicoes: CondicoesPagamento, agora: Date): Orcamento {
  garantirEditavel(o);
  validarCondicoes(condicoes);
  const { total } = calcularTotais(o.itens, o.desconto);
  if (condicoes.entradaValor !== undefined && condicoes.entradaValor > total)
    throw new ErroDeDominio("ENTRADA_MAIOR_QUE_TOTAL", `A entrada não pode passar do total (${formatarBRL(total)}).`);
  const limpas = { ...condicoes };
  if (limpas.entradaValor === undefined) delete limpas.entradaValor;
  return tocar(o, agora, { condicoes: limpas });
}

export function editarTextos(
  o: Orcamento,
  t: { titulo?: string; observacoes?: string },
  agora: Date,
): Orcamento {
  garantirEditavel(o);
  return tocar(o, agora, { ...t });
}

/** Troca as categorias do orçamento; remove itens e garantias das que saíram. */
export function definirCategorias(o: Orcamento, categorias: Categoria[], agora: Date): Orcamento {
  garantirEditavel(o);
  const ids = new Set(categorias.map((c) => c.id));
  const garantias = categorias.map(
    (c) => o.garantias.find((g) => g.categoriaId === c.id) ?? garantiaDaCategoria(c),
  );
  return tocar(o, agora, {
    categoriasIds: [...ids],
    itens: o.itens.filter((i) => ids.has(i.categoriaId)),
    garantias,
  });
}

// ---------- ciclo de vida ----------

const TRANSICOES: Record<StatusOrcamento, StatusOrcamento[]> = {
  rascunho: ["enviado", "aprovado"],
  enviado: ["aprovado", "recusado"],
  aprovado: ["contratado"],
  recusado: ["rascunho"],
  contratado: [],
};

export function mudarStatus(o: Orcamento, novo: StatusOrcamento, agora: Date): Orcamento {
  if (!TRANSICOES[o.status].includes(novo))
    throw new ErroDeDominio("TRANSICAO_INVALIDA", `Não é possível passar de "${o.status}" para "${novo}".`);
  if (novo === "enviado" || novo === "aprovado") {
    if (o.itens.length === 0)
      throw new ErroDeDominio("ORCAMENTO_VAZIO", "Adicione ao menos um item antes de enviar ou aprovar.");
  }
  return tocar(o, agora, { status: novo });
}

// ---------- prévia ao vivo (enquanto o usuário digita, antes de salvar) ----------

/** Valores digitados num item e ainda não confirmados. */
export interface PreviaItem {
  quantidade?: number;
  precoMaterial?: Centavos;
  precoMaoDeObra?: Centavos;
}

/**
 * Aplica o que está sendo digitado sobre os itens salvos, só para exibir totais atualizados.
 * Não valida nem grava nada: valores inválidos são ignorados e quantidade 0 tira o item da prévia.
 */
export function aplicarPrevia(
  itens: ItemOrcamento[],
  catalogo: ItemCatalogo[],
  previa: Record<string, PreviaItem>,
): ItemOrcamento[] {
  const valido = (n: number | undefined): n is number => n !== undefined && Number.isFinite(n) && n >= 0;
  const resultado: ItemOrcamento[] = [];
  for (const item of itens) {
    const p = previa[item.itemCatalogoId];
    if (!p) {
      resultado.push(item);
      continue;
    }
    const quantidade = valido(p.quantidade) ? p.quantidade : item.quantidade;
    if (quantidade === 0) continue;
    resultado.push({
      ...item,
      quantidade,
      precoMaterial: valido(p.precoMaterial) ? p.precoMaterial : item.precoMaterial,
      precoMaoDeObra: valido(p.precoMaoDeObra) ? p.precoMaoDeObra : item.precoMaoDeObra,
    });
  }
  // itens que ainda não estão no orçamento mas já têm quantidade digitada
  for (const [id, p] of Object.entries(previa)) {
    if (!valido(p.quantidade) || p.quantidade === 0 || itens.some((i) => i.itemCatalogoId === id)) continue;
    const c = catalogo.find((i) => i.id === id);
    if (!c) continue;
    resultado.push({
      itemCatalogoId: c.id,
      categoriaId: c.categoriaId,
      grupo: c.grupo,
      nome: c.nome,
      unidade: c.unidade,
      quantidade: p.quantidade,
      precoMaterial: c.precoMaterial,
      precoMaoDeObra: c.precoMaoDeObra,
    });
  }
  return resultado;
}

/**
 * Desconto que está sendo digitado (percentual em %, valor em reais) aplicado à prévia.
 * Valor inválido ou vazio mantém o desconto salvo.
 */
export function previaDesconto(salvo: Desconto, digitado: number | undefined): Desconto {
  if (salvo.tipo === "nenhum" || digitado === undefined || !Number.isFinite(digitado) || digitado < 0) return salvo;
  if (salvo.tipo === "percentual") return digitado > 100 ? salvo : { tipo: "percentual", valor: digitado };
  return { tipo: "valor", valor: Math.round(digitado * 100) };
}

/** Condições que estão sendo digitadas (entrada em % ou R$, parcelas) aplicadas à prévia; inválidas são ignoradas. */
export function previaCondicoes(salvas: CondicoesPagamento, digitado: Partial<CondicoesPagamento>): CondicoesPagamento {
  const r = { ...salvas };
  const e = digitado.entradaPercentual;
  if (e !== undefined && Number.isFinite(e) && e >= 0 && e <= 100) {
    r.entradaPercentual = e;
    delete r.entradaValor; // digitou percentual: a entrada volta a ser percentual
  }
  const v = digitado.entradaValor;
  if (v !== undefined && Number.isFinite(v) && v >= 0) r.entradaValor = v;
  const p = digitado.parcelas;
  if (p !== undefined && Number.isFinite(p) && p >= 1) r.parcelas = Math.round(p);
  return r;
}

/** Subtotal (antes do desconto) e quantidade de itens por tipo de serviço. */
export function subtotaisPorCategoria(itens: ItemOrcamento[]): Map<string, { itens: number; total: Centavos }> {
  const mapa = new Map<string, { itens: number; total: Centavos }>();
  for (const i of itens) {
    const atual = mapa.get(i.categoriaId) ?? { itens: 0, total: 0 };
    mapa.set(i.categoriaId, { itens: atual.itens + 1, total: atual.total + totalDoItem(i).total });
  }
  return mapa;
}

/**
 * Entrada e parcelas a partir das condições. Entrada em reais (fixa) tem prioridade sobre o percentual
 * e nunca passa do total. `percentual` é o percentual efetivo (útil quando a entrada é em reais).
 */
export function simularPagamento(total: Centavos, c: CondicoesPagamento) {
  const fixa = c.entradaValor !== undefined;
  const entrada = fixa ? Math.min(c.entradaValor!, total) : Math.round((total * c.entradaPercentual) / 100);
  const parcelas = Math.max(1, Math.round(c.parcelas));
  const restante = total - entrada;
  const percentual = fixa ? (total > 0 ? Math.round((entrada / total) * 10000) / 100 : 0) : c.entradaPercentual;
  return { entrada, restante, parcelas, valorParcela: Math.round(restante / parcelas), percentual, fixa };
}

/** Frase da entrada para PDF e contrato: "R$ 500,00" (fixa) ou "30% (R$ 360,00)". */
export function descreverEntrada(total: Centavos, c: CondicoesPagamento): string {
  const p = simularPagamento(total, c);
  return p.fixa ? formatarBRL(p.entrada) : `${formatarPercentual(p.percentual)} (${formatarBRL(p.entrada)})`;
}
