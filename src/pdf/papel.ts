import { jsPDF } from "jspdf";
import type { Empresa } from "../domain/empresa";
import { LOGO_COMPLETO, LOGO_COMPLETO_PROPORCAO, SLOGAN } from "./logoBase64";

export const COR = {
  azul: [0, 40, 90] as const,
  azulMedio: [0, 79, 153] as const,
  vinho: [122, 19, 46] as const,
  cinza: [90, 98, 110] as const,
  linha: [214, 219, 228] as const,
  fundoSuave: [240, 243, 249] as const,
  texto: [30, 36, 48] as const,
};

type Rgb = readonly [number, number, number];

const rgb = (c: Rgb): [number, number, number] => [c[0], c[1], c[2]];
const FUNDO_SUAVE_2: Rgb = [250, 251, 253];
const BRANCO: Rgb = [255, 255, 255];

const A4 = { largura: 210, altura: 297 };
const MARGEM = 15;
const TOPO_PRIMEIRA = 42;
const TOPO_DEMAIS = 27;
const RODAPE = 20;
const ALTURA_LINHA = (tamanho: number) => tamanho * 0.3528 * 1.35;

export interface Coluna {
  titulo: string;
  largura: number;
  alinhar?: "left" | "right" | "center";
}

/** Papel timbrado Elitech: cabeçalho, rodapé, paginação e utilitários de fluxo de texto/tabela. */
export class Papel {
  readonly doc = new jsPDF({ unit: "mm", format: "a4" });
  readonly larguraUtil = A4.largura - MARGEM * 2;
  y = TOPO_PRIMEIRA;

  constructor(
    private readonly empresa: Empresa,
    private readonly rotuloDocumento: string,
    titulo: string,
  ) {
    this.doc.setProperties({ title: titulo, author: empresa.nomeFantasia, creator: "Elitech Orçamentos" });
    this.cabecalho(true);
  }

  // ---------- timbrado ----------

  /** Filete azul + ponto + filete vinho, igual ao detalhe sob o nome da logomarca. */
  private filete(y: number, espessura = 0.7): void {
    const { doc } = this;
    const meio = A4.largura / 2;
    doc.setLineCap("round");
    doc.setLineWidth(espessura);
    doc.setDrawColor(...rgb(COR.azulMedio));
    doc.line(MARGEM, y, meio - 3, y);
    doc.setDrawColor(...rgb(COR.vinho));
    doc.line(meio + 3, y, A4.largura - MARGEM, y);
    doc.setFillColor(...rgb(COR.azulMedio));
    doc.circle(meio, y, espessura * 1.3, "F");
    doc.setLineCap("butt");
  }

  private cabecalho(primeira: boolean): void {
    const { doc, empresa } = this;
    if (primeira) {
      const largura = 68;
      const altura = largura * LOGO_COMPLETO_PROPORCAO;
      const x = MARGEM;
      const y = 7;
      doc.addImage(LOGO_COMPLETO, "PNG", x, y, largura, altura);
      // slogan como texto real (acentuação correta), na posição do slogan da logomarca
      doc.setFont("helvetica", "normal");
      doc.setTextColor(...rgb(COR.texto));
      const alvo = largura * SLOGAN.largura;
      doc.setFontSize(10);
      const texto = "Você imagina, nós desenvolvemos.";
      const natural = doc.getTextWidth(texto);
      doc.setFontSize(10 * (alvo / natural));
      doc.text(texto, x + largura * SLOGAN.x, y + altura * SLOGAN.yCentro, { baseline: "middle" });
      // contatos à direita
      doc.setFontSize(8.2);
      doc.setTextColor(...rgb(COR.cinza));
      const linhas = [empresa.telefone, empresa.email, empresa.site, empresa.endereco].filter(Boolean);
      doc.text(linhas, A4.largura - MARGEM, 12, { align: "right", lineHeightFactor: 1.55 });
      this.filete(altura + y + 4);
    } else {
      const largura = 34;
      doc.addImage(LOGO_COMPLETO, "PNG", MARGEM, 5, largura, largura * LOGO_COMPLETO_PROPORCAO);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8.5);
      doc.setTextColor(...rgb(COR.cinza));
      doc.text(this.rotuloDocumento, A4.largura - MARGEM, 11, { align: "right" });
      this.filete(5 + largura * LOGO_COMPLETO_PROPORCAO + 3);
    }
  }

  private rodape(pagina: number, total: number): void {
    const { doc, empresa } = this;
    const y = A4.altura - 12;
    this.filete(y - 4, 0.35);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.5);
    doc.setTextColor(...rgb(COR.cinza));
    const id = [empresa.razaoSocial, `CNPJ ${empresa.cnpj}`, empresa.endereco].filter(Boolean).join(" · ");
    doc.text(id, MARGEM, y);
    doc.text(`${empresa.telefone} · ${empresa.email}`, MARGEM, y + 3.5);
    doc.text(`Página ${pagina} de ${total}`, A4.largura - MARGEM, y, { align: "right" });
    doc.text(this.rotuloDocumento, A4.largura - MARGEM, y + 3.5, { align: "right" });
  }

  // ---------- fluxo ----------

  private novaPagina(): void {
    this.doc.addPage();
    this.cabecalho(false);
    this.y = TOPO_DEMAIS;
  }

  garantirEspaco(altura: number): void {
    if (this.y + altura > A4.altura - RODAPE) this.novaPagina();
  }

  espaco(mm: number): void {
    this.y += mm;
  }

  texto(
    conteudo: string,
    o: { tamanho?: number; negrito?: boolean; cor?: Rgb; alinhar?: "left" | "right" | "center"; x?: number; largura?: number; depois?: number } = {},
  ): void {
    const { doc } = this;
    const tamanho = o.tamanho ?? 9.5;
    const largura = o.largura ?? this.larguraUtil;
    doc.setFont("helvetica", o.negrito ? "bold" : "normal");
    doc.setFontSize(tamanho);
    doc.setTextColor(...rgb(o.cor ?? COR.texto));
    const linhas = doc.splitTextToSize(conteudo, largura) as string[];
    const passo = ALTURA_LINHA(tamanho);
    for (const linha of linhas) {
      this.garantirEspaco(passo);
      const x = o.alinhar === "right" ? (o.x ?? MARGEM) + largura : o.alinhar === "center" ? (o.x ?? MARGEM) + largura / 2 : (o.x ?? MARGEM);
      doc.text(linha, x, this.y + tamanho * 0.3528, { align: o.alinhar ?? "left" });
      this.y += passo;
    }
    this.y += o.depois ?? 1.2;
  }

  secao(titulo: string): void {
    this.garantirEspaco(14);
    this.y += 3;
    const { doc } = this;
    doc.setFillColor(...rgb(COR.vinho));
    doc.rect(MARGEM, this.y, 1.4, 5.2, "F");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(10.5);
    doc.setTextColor(...rgb(COR.azul));
    doc.text(titulo.toUpperCase(), MARGEM + 3.5, this.y + 4);
    this.y += 8;
  }

  /** Bloco "rótulo: valor" em duas colunas, dentro de um quadro suave. */
  quadroDados(pares: [string, string][]): void {
    const { doc } = this;
    const meia = this.larguraUtil / 2 - 4;
    const linhasPorPar = pares.map(([r, v]) => (doc.splitTextToSize(`${r}: ${v}`, meia) as string[]).length);
    const linhas = Math.ceil(pares.length / 2);
    const altura = Math.max(
      8,
      Array.from({ length: linhas }, (_, i) => Math.max(linhasPorPar[i * 2] ?? 1, linhasPorPar[i * 2 + 1] ?? 1)).reduce(
        (s, n) => s + n * 4.4,
        0,
      ) + 4,
    );
    this.garantirEspaco(altura);
    doc.setFillColor(...rgb(COR.fundoSuave));
    doc.roundedRect(MARGEM, this.y, this.larguraUtil, altura, 1.5, 1.5, "F");
    let yAtual = this.y + 5;
    for (let i = 0; i < linhas; i++) {
      let maior = 1;
      [pares[i * 2], pares[i * 2 + 1]].forEach((par, col) => {
        if (!par) return;
        const x = MARGEM + 3 + col * (meia + 8);
        doc.setFont("helvetica", "bold");
        doc.setFontSize(8.5);
        doc.setTextColor(...rgb(COR.azul));
        doc.text(`${par[0]}:`, x, yAtual);
        const larguraRotulo = doc.getTextWidth(`${par[0]}: `);
        doc.setFont("helvetica", "normal");
        doc.setTextColor(...rgb(COR.texto));
        const resto = doc.splitTextToSize(par[1] || "—", meia - larguraRotulo) as string[];
        doc.text(resto, x + larguraRotulo, yAtual);
        maior = Math.max(maior, resto.length);
      });
      yAtual += maior * 4.4;
    }
    this.y += altura + 2;
  }

  /** Tabela com cabeçalho repetido a cada página e linhas de grupo opcionais. */
  tabela(
    colunas: Coluna[],
    linhas: ({ grupo: string; nivel?: 1 | 2 } | { celulas: string[]; destaque?: boolean })[],
  ): void {
    const { doc } = this;
    const cabecalho = () => {
      this.garantirEspaco(9);
      doc.setFillColor(...rgb(COR.azul));
      doc.rect(MARGEM, this.y, this.larguraUtil, 6.5, "F");
      doc.setFont("helvetica", "bold");
      doc.setFontSize(8);
      doc.setTextColor(255, 255, 255);
      let x = MARGEM;
      for (const c of colunas) {
        const xt = c.alinhar === "right" ? x + c.largura - 1.8 : c.alinhar === "center" ? x + c.largura / 2 : x + 1.8;
        doc.text(c.titulo, xt, this.y + 4.4, { align: c.alinhar ?? "left" });
        x += c.largura;
      }
      this.y += 6.5;
    };
    cabecalho();

    for (const linha of linhas) {
      if ("grupo" in linha) {
        this.garantirEspaco(14);
        const nivel1 = (linha.nivel ?? 1) === 1;
        doc.setFillColor(...rgb(nivel1 ? COR.fundoSuave : FUNDO_SUAVE_2));
        doc.rect(MARGEM, this.y, this.larguraUtil, 5.8, "F");
        doc.setFont("helvetica", "bold");
        doc.setFontSize(nivel1 ? 8.8 : 8.2);
        doc.setTextColor(...rgb(nivel1 ? COR.vinho : COR.azul));
        doc.text(linha.grupo, MARGEM + 1.8, this.y + 4);
        this.y += 5.8;
        continue;
      }
      doc.setFont("helvetica", linha.destaque ? "bold" : "normal");
      doc.setFontSize(8.4);
      const quebras = colunas.map((c, i) => doc.splitTextToSize(linha.celulas[i] ?? "", c.largura - 3.6) as string[]);
      const altura = Math.max(...quebras.map((q) => q.length)) * 3.9 + 2.2;
      if (this.y + altura > A4.altura - RODAPE) {
        this.novaPagina();
        cabecalho();
      }
      doc.setTextColor(...rgb(COR.texto));
      doc.setFont("helvetica", linha.destaque ? "bold" : "normal");
      let x = MARGEM;
      colunas.forEach((c, i) => {
        const xt = c.alinhar === "right" ? x + c.largura - 1.8 : c.alinhar === "center" ? x + c.largura / 2 : x + 1.8;
        doc.text(quebras[i], xt, this.y + 4, { align: c.alinhar ?? "left" });
        x += c.largura;
      });
      this.y += altura;
      doc.setDrawColor(...rgb(COR.linha));
      doc.setLineWidth(0.15);
      doc.line(MARGEM, this.y, MARGEM + this.larguraUtil, this.y);
    }
    this.y += 2;
  }

  /** Caixa de totais alinhada à direita. */
  totais(linhas: { rotulo: string; valor: string; forte?: boolean }[]): void {
    const { doc } = this;
    const largura = 82;
    const x = MARGEM + this.larguraUtil - largura;
    const altura = linhas.length * 6 + 3;
    this.garantirEspaco(altura + 2);
    doc.setFillColor(...rgb(COR.fundoSuave));
    doc.roundedRect(x, this.y, largura, altura, 1.5, 1.5, "F");
    let y = this.y + 5.2;
    for (const l of linhas) {
      if (l.forte) {
        doc.setFillColor(...rgb(COR.azul));
        doc.roundedRect(x, y - 4.6, largura, 6.6, 1.2, 1.2, "F");
      }
      doc.setFont("helvetica", l.forte ? "bold" : "normal");
      doc.setFontSize(l.forte ? 10.5 : 9);
      doc.setTextColor(...rgb(l.forte ? BRANCO : COR.texto));
      doc.text(l.rotulo, x + 3, y);
      doc.text(l.valor, x + largura - 3, y, { align: "right" });
      y += 6;
    }
    this.y += altura + 3;
  }

  imagem(dataUrl: string, largura: number, altura: number): void {
    try {
      this.doc.addImage(dataUrl, "PNG", MARGEM, this.y, largura, altura);
    } catch {
      /* imagem inválida: ignora, o aceite continua registrado no texto */
    }
  }

  finalizar(): ArrayBuffer {
    const total = this.doc.getNumberOfPages();
    for (let i = 1; i <= total; i++) {
      this.doc.setPage(i);
      this.rodape(i, total);
    }
    return this.doc.output("arraybuffer");
  }
}

export const dataBR = (iso: string): string =>
  new Date(iso).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" });

export const dataHoraBR = (iso: string): string =>
  new Date(iso).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" });
