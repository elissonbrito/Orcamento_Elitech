import type { Cliente } from "../domain/cliente";
import { formatarBRL, formatarPercentual } from "../domain/dinheiro";
import type { Empresa } from "../domain/empresa";
import { calcularTotais, descreverEntrada, type Orcamento } from "../domain/orcamento";
import { Papel, COR, dataBR } from "./papel";
import { desenharItens } from "./tabelaItens";

function somarDias(dataIso: string, dias: number): string {
  const d = new Date(dataIso);
  d.setDate(d.getDate() + dias);
  return d.toISOString();
}

export function gerarPdfOrcamento(orcamento: Orcamento, cliente: Cliente, empresa: Empresa): ArrayBuffer {
  const papel = new Papel(empresa, `Orçamento ${orcamento.numero}`, `Orçamento ${orcamento.numero}`);
  const totais = calcularTotais(orcamento.itens, orcamento.desconto);
  const c = orcamento.condicoes;

  papel.texto(`ORÇAMENTO Nº ${orcamento.numero}`, { tamanho: 17, negrito: true, cor: COR.azul, depois: 1 });
  papel.texto(orcamento.titulo, { tamanho: 11, cor: COR.vinho, negrito: true, depois: 3 });

  // Minimização (LGPD): o orçamento identifica o cliente sem expor documento completo.
  papel.quadroDados([
    ["Cliente", cliente.nome],
    ["Data", dataBR(orcamento.criadoEm)],
    ["Contato", [cliente.telefone, cliente.email].filter(Boolean).join(" · ")],
    ["Validade", `${c.validadeDias} dias (até ${dataBR(somarDias(orcamento.criadoEm, c.validadeDias))})`],
    ["Local", cliente.endereco],
    ["Prazo de execução", `${c.prazoExecucaoDias} dia(s) após assinatura e entrada`],
  ]);

  papel.secao("Detalhamento dos serviços");
  desenharItens(papel, orcamento.itens, orcamento.garantias);

  papel.totais([
    { rotulo: "Subtotal de material", valor: formatarBRL(totais.subtotalMaterial) },
    { rotulo: "Subtotal de mão de obra", valor: formatarBRL(totais.subtotalMaoDeObra) },
    ...(totais.desconto > 0
      ? [
          { rotulo: "Subtotal", valor: formatarBRL(totais.subtotal) },
          {
            rotulo: orcamento.desconto.tipo === "percentual" ? `Desconto (${formatarPercentual(orcamento.desconto.valor)})` : "Desconto",
            valor: `- ${formatarBRL(totais.desconto)}`,
          },
        ]
      : []),
    { rotulo: "TOTAL", valor: formatarBRL(totais.total), forte: true },
  ]);

  papel.secao("Condições de pagamento");
  papel.texto(
    `Forma: ${c.forma}. Entrada de ${descreverEntrada(totais.total, c)} e o restante em ${c.parcelas} parcela(s). ` +
      `O pagamento é liberado somente após a assinatura do contrato, que reúne todos os itens deste orçamento.`,
  );

  papel.secao("Garantia");
  for (const g of orcamento.garantias) {
    const texto =
      g.dias > 0
        ? `${g.nome}: ${g.dias} dias de garantia sobre a mão de obra${g.observacao ? ` (${g.observacao})` : ""}.`
        : `${g.nome}: ${g.observacao || "conforme contrato"}.`;
    papel.texto(`•  ${texto}`, { depois: 0.6 });
  }
  papel.texto(
    "A garantia não cobre mau uso, descargas elétricas, oscilações de energia, intervenção de terceiros ou danos por acidente.",
    { tamanho: 8.5, cor: COR.cinza, depois: 2 },
  );

  if (orcamento.observacoes.trim()) {
    papel.secao("Observações");
    papel.texto(orcamento.observacoes);
  }

  papel.secao("Aceite");
  papel.texto(
    "Para aprovar, responda ao envio desta proposta. Em seguida emitiremos o contrato de prestação de serviços para sua assinatura.",
  );
  papel.espaco(2);
  papel.texto(
    `Privacidade: seus dados são tratados apenas para elaborar e executar este orçamento (LGPD, art. 7º, V). ` +
      `Para exercer seus direitos de titular, escreva para ${empresa.emailPrivacidade}.`,
    { tamanho: 8, cor: COR.cinza },
  );

  return papel.finalizar();
}
