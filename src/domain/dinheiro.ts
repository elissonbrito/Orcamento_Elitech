/** Todo valor monetário é guardado em centavos (inteiro) para evitar erro de ponto flutuante. */
export type Centavos = number;

export const reaisParaCentavos = (reais: number): Centavos => Math.round(reais * 100);

export const formatarBRL = (valor: Centavos): string =>
  new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(valor / 100);

/** 30 → "30%"; 33.5 → "33,5%". */
export const formatarPercentual = (p: number): string =>
  `${new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 2 }).format(p)}%`;

export const percentualDe = (base: Centavos, percentual: number): Centavos =>
  Math.round((base * percentual) / 100);

/** Converte texto digitado ("1.234,56" ou "1234.56") em centavos. Retorna 0 se inválido. */
export function textoParaCentavos(texto: string): Centavos {
  const limpo = texto.replace(/[^\d,.-]/g, "");
  const normalizado = limpo.includes(",") ? limpo.replace(/\./g, "").replace(",", ".") : limpo;
  const numero = Number(normalizado);
  return Number.isFinite(numero) ? reaisParaCentavos(numero) : 0;
}
