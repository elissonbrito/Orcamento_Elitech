import { formatarBRL } from "./dinheiro";
import type { Empresa } from "./empresa";
import { descreverEntrada, type CondicoesPagamento, type GarantiaServico, type Totais } from "./orcamento";

interface Entrada {
  orcamentoNumero: string;
  empresa: Empresa;
  enderecoServico: string;
  totais: Totais;
  condicoes: CondicoesPagamento;
  garantias: GarantiaServico[];
  categoriasIds: string[];
}

export interface Clausula {
  titulo: string;
  texto: string;
}

/**
 * Modelo-base de contrato. As cláusulas de software e recorrência só entram quando o
 * orçamento tem essas categorias. Este texto deve ser revisado por advogado antes do uso comercial.
 */
export function montarClausulas(e: Entrada): Clausula[] {
  const clausulas: Clausula[] = [];

  clausulas.push({
    titulo: "DO OBJETO",
    texto:
      `O presente contrato tem por objeto a prestação, pela CONTRATADA, dos serviços e fornecimentos descritos no Anexo I ` +
      `(orçamento nº ${e.orcamentoNumero}), a serem executados no endereço: ${e.enderecoServico || "a definir entre as partes"}. ` +
      `O Anexo I integra este contrato e delimita o escopo contratado.`,
  });

  clausulas.push({
    titulo: "DO PREÇO E DA FORMA DE PAGAMENTO",
    texto:
      `O valor total é de ${formatarBRL(e.totais.total)}` +
      (e.totais.desconto > 0 ? `, já considerado o desconto de ${formatarBRL(e.totais.desconto)}` : "") +
      `. Forma de pagamento: ${e.condicoes.forma}, com entrada de ${descreverEntrada(e.totais.total, e.condicoes)} ` +
      `e o restante em ${e.condicoes.parcelas} parcela(s). ` +
      `Nenhum pagamento será registrado pela CONTRATADA antes da assinatura deste contrato.`,
  });

  clausulas.push({
    titulo: "DO PRAZO DE EXECUÇÃO",
    texto:
      `A CONTRATADA executará os serviços em até ${e.condicoes.prazoExecucaoDias} dia(s) corrido(s), contados da assinatura ` +
      `deste contrato, da confirmação da entrada e da liberação do local. Atrasos causados pela CONTRATANTE ou por ` +
      `fatores externos (clima, falta de energia, indisponibilidade de acesso) prorrogam o prazo na mesma medida.`,
  });

  clausulas.push({
    titulo: "DAS OBRIGAÇÕES DA CONTRATADA",
    texto:
      `Executar os serviços com técnica adequada e materiais compatíveis com o Anexo I; informar a CONTRATANTE sobre ` +
      `qualquer impedimento; manter o local organizado ao final; e orientar a CONTRATANTE quanto ao uso básico dos sistemas entregues.`,
  });

  clausulas.push({
    titulo: "DAS OBRIGAÇÕES DA CONTRATANTE",
    texto:
      `Garantir acesso ao local e às áreas necessárias; manter pontos de energia e, quando aplicável, internet em ` +
      `condições de uso; fornecer as informações e aprovações necessárias; e efetuar os pagamentos nas condições pactuadas.`,
  });

  const garantias = e.garantias
    .map((g) => `${g.nome}: ${g.dias} dia(s) de garantia sobre a mão de obra${g.observacao ? ` (${g.observacao})` : ""}`)
    .join("; ");
  clausulas.push({
    titulo: "DA GARANTIA",
    texto:
      `Prazos de garantia da mão de obra, contados da conclusão dos serviços — ${garantias || "conforme Anexo I"}. ` +
      `Equipamentos e materiais seguem a garantia do respectivo fabricante. A garantia não cobre mau uso, descargas ` +
      `elétricas, oscilações de energia, intervenção de terceiros, danos por acidente ou violação de lacres. ` +
      `Esta garantia contratual é complementar à garantia legal prevista no Código de Defesa do Consumidor, quando aplicável.`,
  });

  clausulas.push({
    titulo: "DAS ALTERAÇÕES DE ESCOPO",
    texto:
      `Serviços ou materiais não previstos no Anexo I dependem de novo orçamento ou aditivo aprovado por escrito pelas partes, ` +
      `com os respectivos valores e prazos.`,
  });

  if (e.categoriasIds.includes("software")) {
    clausulas.push({
      titulo: "DA PROPRIEDADE INTELECTUAL (SOFTWARE E SITES)",
      texto:
        `Após a quitação integral, a CONTRATANTE passa a deter o direito de uso do software ou site desenvolvido sob medida, ` +
        `nos termos do escopo do Anexo I. Permanecem de titularidade da CONTRATADA ou de terceiros as bibliotecas, componentes ` +
        `e ferramentas preexistentes, licenciados conforme seus respectivos termos. Hospedagem, domínio e serviços de terceiros ` +
        `são cobrados à parte, salvo se constarem do Anexo I.`,
    });
  }

  if (e.categoriasIds.includes("recorrencia")) {
    clausulas.push({
      titulo: "DA VIGÊNCIA, MANUTENÇÃO E RECORRÊNCIA",
      texto:
        `Os serviços recorrentes constantes do Anexo I vigoram pelo período ali indicado e podem ser renovados por acordo das partes. ` +
        `Qualquer parte pode encerrar a recorrência com aviso prévio de 30 (trinta) dias. Valores recorrentes poderão ser ` +
        `reajustados anualmente por índice oficial de inflação, mediante aviso prévio.`,
    });
  }

  clausulas.push({
    titulo: "DA PROTEÇÃO DE DADOS PESSOAIS (LGPD)",
    texto:
      `As partes se comprometem a observar a Lei nº 13.709/2018 (LGPD). A CONTRATADA trata os dados pessoais da CONTRATANTE ` +
      `(identificação, contato e endereço) como controladora, com a finalidade de elaborar orçamento, executar e cobrar os serviços, ` +
      `com base no art. 7º, V, da LGPD, e os mantém pelo tempo necessário ao cumprimento de obrigações legais e ao exercício regular ` +
      `de direitos (${e.empresa.retencaoContratosAnos} anos após a assinatura), adotando medidas de segurança proporcionais. ` +
      `Os dados não serão vendidos nem compartilhados, salvo com prestadores essenciais à execução do contrato ou por obrigação legal. ` +
      `Em serviços de câmeras e controle de acesso, a CONTRATANTE é a controladora das imagens e dados captados e responsável pela ` +
      `sinalização das áreas monitoradas e pela base legal do monitoramento; a CONTRATADA acessa esses dados apenas na medida ` +
      `necessária para instalação, configuração e manutenção, atuando como operadora. O titular pode exercer seus direitos ` +
      `(art. 18) pelo e-mail ${e.empresa.emailPrivacidade}.`,
  });

  clausulas.push({
    titulo: "DA RESCISÃO",
    texto:
      `O descumprimento de qualquer cláusula autoriza a parte prejudicada a notificar a outra, concedendo prazo de 5 (cinco) dias ` +
      `para regularização. Persistindo a falta, o contrato poderá ser rescindido, apurando-se os serviços já executados e os ` +
      `materiais já adquiridos para acerto proporcional.`,
  });

  clausulas.push({
    titulo: "DA ASSINATURA ELETRÔNICA E DO FORO",
    texto:
      `As partes reconhecem a validade da assinatura eletrônica deste contrato, registrada com data, hora e identificação do ` +
      `signatário, nos termos da MP nº 2.200-2/2001 (art. 10, § 2º) e da Lei nº 14.063/2020. Fica eleito o foro da comarca de ` +
      `${e.empresa.cidadeForo} para dirimir questões deste contrato.`,
  });

  return clausulas;
}
