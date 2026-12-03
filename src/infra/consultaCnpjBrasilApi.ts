import type { ConsultaCnpj, DadosCnpj } from "../application/portas";
import { validarCNPJ } from "../domain/documento";
import { ErroDeDominio } from "../domain/erros";

/**
 * Consulta de CNPJ na BrasilAPI (dados abertos da Receita Federal, gratuita, sem chave, com CORS).
 * Só CNPJ é enviado — nunca CPF nem outros dados do cliente.
 */
const URL_BASE = "https://brasilapi.com.br/api/cnpj/v1/";

/** Campos da resposta da BrasilAPI que usamos (o restante é ignorado). */
export interface RespostaBrasilApi {
  cnpj: string;
  razao_social?: string | null;
  nome_fantasia?: string | null;
  descricao_situacao_cadastral?: string | null;
  descricao_tipo_de_logradouro?: string | null;
  logradouro?: string | null;
  numero?: string | null;
  complemento?: string | null;
  bairro?: string | null;
  municipio?: string | null;
  uf?: string | null;
  cep?: string | null;
  ddd_telefone_1?: string | null;
  email?: string | null;
  cnae_fiscal_descricao?: string | null;
}

const MINUSCULAS = new Set(["de", "da", "do", "das", "dos", "e", "em", "na", "no"]);

/** "RIO DE JANEIRO" → "Rio de Janeiro" (a Receita devolve tudo em maiúsculas). */
export function capitalizar(texto: string): string {
  return texto
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .map((p, i) => (i > 0 && MINUSCULAS.has(p) ? p : p.charAt(0).toUpperCase() + p.slice(1)))
    .join(" ");
}

/** "2121660000" → "(21) 2166-0000"; "21987654321" → "(21) 98765-4321". */
export function formatarTelefone(digitos: string): string {
  const d = digitos.replace(/\D/g, "");
  if (d.length === 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  if (d.length === 11) return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
  return d;
}

const limpo = (v: string | null | undefined) => (v ?? "").trim();

export function mapearBrasilApi(r: RespostaBrasilApi): DadosCnpj {
  const cidade = capitalizar(limpo(r.municipio));
  const uf = limpo(r.uf).toUpperCase();
  const cidadeUf = cidade && uf ? `${cidade}/${uf}` : cidade || uf;
  const cep = limpo(r.cep).replace(/\D/g, "");
  const rua = capitalizar([limpo(r.descricao_tipo_de_logradouro), limpo(r.logradouro)].filter(Boolean).join(" "));
  const endereco = [
    rua,
    limpo(r.numero),
    capitalizar(limpo(r.complemento)),
    capitalizar(limpo(r.bairro)),
    cidadeUf,
    cep.length === 8 ? `CEP ${cep.slice(0, 5)}-${cep.slice(5)}` : "",
  ]
    .filter(Boolean)
    .join(", ");
  const situacao = limpo(r.descricao_situacao_cadastral).toUpperCase();
  return {
    cnpj: r.cnpj.replace(/\D/g, ""),
    razaoSocial: limpo(r.razao_social),
    nomeFantasia: capitalizar(limpo(r.nome_fantasia)),
    situacao,
    ativa: situacao === "ATIVA",
    endereco,
    cidadeUf,
    telefone: formatarTelefone(limpo(r.ddd_telefone_1)),
    email: limpo(r.email).toLowerCase(),
    atividadePrincipal: limpo(r.cnae_fiscal_descricao),
  };
}

export function criarConsultaCnpjBrasilApi(buscar: typeof fetch = (...a) => fetch(...a)): ConsultaCnpj {
  return {
    async consultar(cnpj) {
      const digitos = cnpj.replace(/\D/g, "");
      if (!validarCNPJ(digitos)) throw new ErroDeDominio("CNPJ_INVALIDO", "CNPJ inválido. Confira os números.");
      let resposta: Response;
      try {
        resposta = await buscar(URL_BASE + digitos, { signal: AbortSignal.timeout(15000) });
      } catch {
        throw new ErroDeDominio("CNPJ_INDISPONIVEL", "Não foi possível consultar o CNPJ agora. Preencha manualmente ou tente mais tarde.");
      }
      if (resposta.status === 404)
        throw new ErroDeDominio("CNPJ_NAO_ENCONTRADO", "CNPJ não encontrado na base da Receita Federal.");
      if (resposta.status === 429)
        throw new ErroDeDominio("CNPJ_LIMITE", "Muitas consultas seguidas. Aguarde um minuto e tente de novo.");
      if (!resposta.ok)
        throw new ErroDeDominio("CNPJ_INDISPONIVEL", "Não foi possível consultar o CNPJ agora. Preencha manualmente ou tente mais tarde.");
      return mapearBrasilApi((await resposta.json()) as RespostaBrasilApi);
    },
  };
}
