import { formatarBRL } from "../domain/dinheiro";
import { totalDoItem, type GarantiaServico, type ItemOrcamento } from "../domain/orcamento";
import type { Papel } from "./papel";

const NOME_UNIDADE: Record<string, string> = { un: "un", m: "m", h: "h", vb: "vb", "mês": "mês", ponto: "pt", par: "par" };

/** Desenha os itens agrupados por tipo de serviço e subcategoria, com subtotal por tipo. */
export function desenharItens(papel: Papel, itens: ItemOrcamento[], garantias: GarantiaServico[]): void {
  const colunas = [
    { titulo: "Descrição", largura: 70 },
    { titulo: "Un.", largura: 12, alinhar: "center" as const },
    { titulo: "Qtd.", largura: 16, alinhar: "right" as const },
    { titulo: "Material", largura: 25, alinhar: "right" as const },
    { titulo: "Mão de obra", largura: 27, alinhar: "right" as const },
    { titulo: "Total", largura: 30, alinhar: "right" as const },
  ];
  const linhas: Parameters<Papel["tabela"]>[1] = [];
  for (const g of garantias) {
    const doTipo = itens.filter((i) => i.categoriaId === g.categoriaId);
    if (doTipo.length === 0) continue;
    linhas.push({ grupo: g.nome, nivel: 1 });
    const grupos = [...new Set(doTipo.map((i) => i.grupo))];
    let material = 0;
    let maoDeObra = 0;
    for (const grupo of grupos) {
      linhas.push({ grupo, nivel: 2 });
      for (const item of doTipo.filter((i) => i.grupo === grupo)) {
        const t = totalDoItem(item);
        material += t.material;
        maoDeObra += t.maoDeObra;
        linhas.push({
          celulas: [
            item.nome,
            NOME_UNIDADE[item.unidade] ?? item.unidade,
            String(item.quantidade).replace(".", ","),
            formatarBRL(t.material),
            formatarBRL(t.maoDeObra),
            formatarBRL(t.total),
          ],
        });
      }
    }
    linhas.push({
      celulas: [`Subtotal — ${g.nome}`, "", "", formatarBRL(material), formatarBRL(maoDeObra), formatarBRL(material + maoDeObra)],
      destaque: true,
    });
  }
  papel.tabela(colunas, linhas);
}
