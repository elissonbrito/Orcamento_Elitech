import { useState } from "react";
import { servicos } from "../../composition";
import { formatarBRL, textoParaCentavos } from "../../domain/dinheiro";
import { formatarDocumento } from "../../domain/documento";
import type { MetodoAssinatura } from "../../domain/contrato";
import { gerarPdfContrato } from "../../pdf/contratoPdf";
import { dataHoraBR } from "../../pdf/papel";
import { Assinatura } from "../components/Assinatura";
import { Campo, Cartao, Selo } from "../components/basicos";
import { baixar, useCarregar, useExecutar } from "../contexto";

function Assinar({ id, nomeSugerido, documentoSugerido, aoAssinar }: { id: string; nomeSugerido: string; documentoSugerido: string; aoAssinar: () => void }) {
  const executar = useExecutar();
  const [nome, setNome] = useState(nomeSugerido);
  const [documento, setDocumento] = useState(documentoSugerido);
  const [metodo, setMetodo] = useState<MetodoAssinatura>("desenho");
  const [imagem, setImagem] = useState<string>();
  const [aceite, setAceite] = useState(false);

  const assinar = async () => {
    const ok = await executar(
      () => servicos.contratos.assinar(id, { signatarioNome: nome, signatarioDocumento: documento, metodo, imagemPng: metodo === "desenho" ? imagem : undefined, aceitouTermos: aceite, userAgent: navigator.userAgent }),
      "Contrato assinado. Pagamento liberado.",
    );
    if (ok) aoAssinar();
  };

  return (
    <Cartao titulo="Assinatura do contratante">
      <div className="grade-form">
        <Campo rotulo="Nome de quem assina"><input value={nome} onChange={(e) => setNome(e.target.value)} /></Campo>
        <Campo rotulo="CPF / CNPJ"><input value={documento} onChange={(e) => setDocumento(e.target.value)} inputMode="numeric" /></Campo>
      </div>
      <div className="filtros">
        <button className={`ficha ${metodo === "desenho" ? "ativa" : ""}`} onClick={() => setMetodo("desenho")}>Assinar na tela</button>
        <button className={`ficha ${metodo === "aceite_digital" ? "ativa" : ""}`} onClick={() => setMetodo("aceite_digital")}>Aceite digital</button>
      </div>
      {metodo === "desenho" && <Assinatura aoMudar={setImagem} />}
      <label className="aceite">
        <input type="checkbox" checked={aceite} onChange={(e) => setAceite(e.target.checked)} />
        Li e concordo com todas as cláusulas e com os itens e valores do Anexo I deste contrato.
      </label>
      <button className="btn btn-principal btn-grande" onClick={assinar}>Assinar contrato</button>
    </Cartao>
  );
}

function Pagamentos({ id }: { id: string }) {
  const executar = useExecutar();
  const { dados, recarregar } = useCarregar(() => servicos.contratos.resumoFinanceiro(id), [id]);
  const [valor, setValor] = useState("");
  const [forma, setForma] = useState("PIX");
  const [obs, setObs] = useState("");
  if (!dados) return null;

  const registrar = async () => {
    const ok = await executar(() => servicos.contratos.registrarPagamento(id, { valor: textoParaCentavos(valor), forma, observacao: obs }), "Pagamento registrado.");
    if (ok) { setValor(""); setObs(""); recarregar(); }
  };

  return (
    <Cartao titulo="Pagamentos" acoes={<Selo status={dados.situacao} />}>
      <p className="sub">Pago {formatarBRL(dados.pago)} · Restante {formatarBRL(dados.restante)}</p>
      <ul className="lista">
        {dados.pagamentos.map((p) => (
          <li key={p.id} className="linha-lista">
            <span>{formatarBRL(p.valor)} · {p.forma}<small>{dataHoraBR(p.registradoEm)} {p.observacao && `· ${p.observacao}`}</small></span>
          </li>
        ))}
      </ul>
      <div className="grade-form">
        <Campo rotulo="Valor (R$)"><input value={valor} onChange={(e) => setValor(e.target.value)} inputMode="decimal" placeholder="0,00" /></Campo>
        <Campo rotulo="Forma">
          <select value={forma} onChange={(e) => setForma(e.target.value)}>
            <option>PIX</option><option>Transferência</option><option>Cartão</option><option>Dinheiro</option><option>Boleto</option>
          </select>
        </Campo>
        <Campo rotulo="Observação"><input value={obs} onChange={(e) => setObs(e.target.value)} /></Campo>
      </div>
      <button className="btn btn-principal" onClick={registrar}>Registrar pagamento</button>
    </Cartao>
  );
}

export function PaginaContrato({ id }: { id: string }) {
  const { dados, recarregar } = useCarregar(async () => ({ contrato: await servicos.contratos.obter(id), empresa: await servicos.empresa.obter() }), [id]);
  if (!dados) return <p>Carregando…</p>;
  const { contrato, empresa } = dados;
  const assinado = contrato.status === "assinado";

  return (
    <>
      <div className="titulo-pagina">
        <div>
          <h1>{contrato.numero}</h1>
          <p className="sub">{contrato.contratante.nome} · {formatarBRL(contrato.totais.total)}</p>
        </div>
        <Selo status={contrato.status} />
      </div>

      <div className="barra-acoes solta">
        <button className="btn btn-leve" onClick={() => baixar(gerarPdfContrato(contrato, empresa), `${contrato.numero}.pdf`, "application/pdf")}>Baixar contrato em PDF</button>
        <a className="btn btn-leve" href={`#/orcamento/${contrato.orcamentoId}`}>Ver orçamento {contrato.orcamentoNumero}</a>
      </div>

      <Cartao titulo="Cláusulas">
        <p className="sub">Itens e valores no Anexo I (PDF). Código de integridade: <code>{contrato.hashConteudo.slice(0, 16)}…</code></p>
        {contrato.clausulas.map((cl, i) => (
          <details key={cl.titulo} open={i < 2}>
            <summary>Cláusula {i + 1}ª — {cl.titulo}</summary>
            <p>{cl.texto}</p>
          </details>
        ))}
      </Cartao>

      {assinado && contrato.assinatura ? (
        <>
          <Cartao titulo="Assinatura">
            <p>Assinado por <b>{contrato.assinatura.signatarioNome}</b> ({formatarDocumento(contrato.assinatura.signatarioDocumento)}) em {dataHoraBR(contrato.assinatura.assinadoEm)}.</p>
            {contrato.assinatura.imagemPng && <img className="assinatura-img" src={contrato.assinatura.imagemPng} alt="Assinatura do contratante" />}
            {contrato.carimboServidor ? (
              <p><small>
                Registrado pelo servidor em {dataHoraBR(contrato.carimboServidor.assinadoNoServidorEm)}
                {contrato.carimboServidor.ip ? ` · IP ${contrato.carimboServidor.ip}` : ""}
                {" "}· código de verificação {contrato.carimboServidor.hashDocumento.slice(0, 16)}…
              </small></p>
            ) : (
              <p><small>Sem carimbo do servidor (assinado antes desta versão, no modo local ou restaurado de backup).</small></p>
            )}
          </Cartao>
          <Pagamentos id={contrato.id} />
        </>
      ) : (
        <>
          <Assinar id={contrato.id} nomeSugerido={contrato.contratante.nome} documentoSugerido={contrato.contratante.documento} aoAssinar={recarregar} />
          <Cartao titulo="Pagamentos">
            <div className="bloqueado">🔒 Pagamento bloqueado: será liberado assim que o contrato for assinado.</div>
          </Cartao>
        </>
      )}
    </>
  );
}
