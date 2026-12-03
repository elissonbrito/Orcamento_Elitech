import { formatarBRL } from "../domain/dinheiro";
import type { Contrato } from "../domain/contrato";
import type { Empresa } from "../domain/empresa";
import { formatarDocumento } from "../domain/documento";
import { Papel, COR, dataBR, dataHoraBR } from "./papel";
import { desenharItens } from "./tabelaItens";

export function gerarPdfContrato(contrato: Contrato, empresa: Empresa): ArrayBuffer {
  const papel = new Papel(empresa, `Contrato ${contrato.numero}`, `Contrato ${contrato.numero}`);

  papel.texto("CONTRATO DE PRESTAÇÃO DE SERVIÇOS", { tamanho: 16, negrito: true, cor: COR.azul, depois: 1 });
  papel.texto(`Contrato nº ${contrato.numero}  ·  Orçamento nº ${contrato.orcamentoNumero}  ·  ${dataBR(contrato.geradoEm)}`, {
    tamanho: 9.5,
    cor: COR.vinho,
    negrito: true,
    depois: 3,
  });

  papel.secao("Partes");
  papel.texto(
    `CONTRATADA: ${contrato.contratada.nome}, CNPJ ${contrato.contratada.documento}, com sede em ${contrato.contratada.endereco}.`,
  );
  papel.texto(
    `CONTRATANTE: ${contrato.contratante.nome}, inscrito(a) sob o nº ${formatarDocumento(contrato.contratante.documento)}, ` +
      `com endereço em ${contrato.contratante.endereco || "não informado"}.`,
  );
  papel.texto(`Objeto resumido: ${contrato.titulo}.`);

  papel.secao("Cláusulas");
  contrato.clausulas.forEach((cl, i) => {
    papel.texto(`CLÁUSULA ${i + 1}ª — ${cl.titulo}`, { negrito: true, cor: COR.azul, depois: 0.6, tamanho: 9.5 });
    papel.texto(cl.texto, { depois: 2.4, tamanho: 9.2 });
  });

  papel.secao("Anexo I — Itens e valores contratados");
  desenharItens(papel, contrato.itens, contrato.garantias);
  papel.totais([
    { rotulo: "Subtotal de material", valor: formatarBRL(contrato.totais.subtotalMaterial) },
    { rotulo: "Subtotal de mão de obra", valor: formatarBRL(contrato.totais.subtotalMaoDeObra) },
    ...(contrato.totais.desconto > 0
      ? [{ rotulo: "Desconto", valor: `- ${formatarBRL(contrato.totais.desconto)}` }]
      : []),
    { rotulo: "VALOR DO CONTRATO", valor: formatarBRL(contrato.totais.total), forte: true },
  ]);

  papel.secao("Assinaturas");
  papel.garantirEspaco(58);
  const a = contrato.assinatura;
  if (a) {
    papel.texto(`CONTRATANTE — assinado eletronicamente em ${dataHoraBR(a.assinadoEm)}`, { negrito: true, cor: COR.azul });
    if (a.imagemPng) {
      papel.imagem(a.imagemPng, 60, 22);
      papel.espaco(24);
    }
    papel.texto(`${a.signatarioNome} — ${formatarDocumento(a.signatarioDocumento)}`, { negrito: true, depois: 0.4 });
    papel.texto(
      `Método: ${a.metodo === "desenho" ? "assinatura desenhada na tela" : "aceite digital"}. ` +
        `Código de integridade (SHA-256): ${a.hashConteudo}`,
      { tamanho: 7.5, cor: COR.cinza, depois: 3 },
    );
  } else {
    papel.texto("CONTRATANTE — aguardando assinatura", { negrito: true, cor: COR.vinho });
    papel.espaco(14);
    papel.texto("______________________________________________", { depois: 0.4 });
    papel.texto(contrato.contratante.nome, { tamanho: 8.5, cor: COR.cinza, depois: 3 });
  }
  papel.texto(`CONTRATADA — ${contrato.contratada.nome}`, { negrito: true, cor: COR.azul, depois: 0.8 });
  papel.texto(`${empresa.responsavel}`, { tamanho: 8.5, cor: COR.cinza, depois: 3 });
  papel.texto(`Local e foro: ${contrato.cidadeForo}.`, { tamanho: 8.5, cor: COR.cinza });

  return papel.finalizar();
}
