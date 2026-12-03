import type { Centavos } from "./dinheiro";

export type Unidade = "un" | "m" | "h" | "vb" | "mês" | "ponto" | "par";

export interface Categoria {
  id: string;
  nome: string;
  descricao: string;
  /** Garantia padrão de mão de obra, em dias. Pode ser ajustada por orçamento. */
  garantiaDiasPadrao: number;
  /** Texto complementar exibido na garantia (ex.: equipamentos seguem o fabricante). */
  garantiaObservacao: string;
  ordem: number;
}

export interface ItemCatalogo {
  id: string;
  categoriaId: string;
  /** Subcategoria (ex.: "Câmeras", "Cabeamento", "Conectores"). */
  grupo: string;
  nome: string;
  unidade: Unidade;
  precoMaterial: Centavos;
  precoMaoDeObra: Centavos;
  ativo: boolean;
}
