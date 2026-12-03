import { useState } from "react";
import { servicos } from "../../composition";
import { formatarBRL } from "../../domain/dinheiro";
import type { StatusOrcamento } from "../../domain/orcamento";
import { Cartao, Selo, Vazio } from "../components/basicos";
import { useCarregar } from "../contexto";

const FILTROS: { valor: StatusOrcamento | "todos"; rotulo: string }[] = [
  { valor: "todos", rotulo: "Todos" },
  { valor: "rascunho", rotulo: "Rascunho" },
  { valor: "enviado", rotulo: "Enviados" },
  { valor: "aprovado", rotulo: "Aprovados" },
  { valor: "contratado", rotulo: "Contratados" },
  { valor: "recusado", rotulo: "Recusados" },
];

export function Painel() {
  const [filtro, setFiltro] = useState<StatusOrcamento | "todos">("todos");
  const { dados } = useCarregar(async () => {
    const [orcamentos, clientes, contratos] = await Promise.all([
      servicos.orcamentos.listar(),
      servicos.clientes.listar(),
      servicos.contratos.listar(),
    ]);
    const financeiro = await Promise.all(contratos.map((c) => servicos.contratos.resumoFinanceiro(c.id)));
    return { orcamentos, clientes, contratos, financeiro };
  }, []);

  if (!dados) return <p>Carregando…</p>;
  const { orcamentos, clientes, contratos, financeiro } = dados;
  const nomeCliente = (id: string) => clientes.find((c) => c.id === id)?.nome ?? "—";
  const emAberto = orcamentos
    .filter((o) => o.status === "enviado" || o.status === "aprovado")
    .reduce((s, o) => s + servicos.orcamentos.totais(o).total, 0);
  const aguardando = contratos.filter((c) => c.status === "aguardando_assinatura").length;
  const aReceberAssinados = contratos.reduce((s, c, i) => s + (c.status === "assinado" ? financeiro[i].restante : 0), 0);
  const lista = orcamentos.filter((o) => filtro === "todos" || o.status === filtro);

  return (
    <>
      <div className="titulo-pagina">
        <h1>Painel</h1>
        <a className="btn btn-principal" href="#/orcamento/novo">
          + Novo orçamento
        </a>
      </div>

      <div className="grade-indicadores">
        <div className="indicador"><small>Propostas em aberto</small><strong>{formatarBRL(emAberto)}</strong></div>
        <div className="indicador"><small>Contratos aguardando assinatura</small><strong>{aguardando}</strong></div>
        <div className="indicador"><small>A receber (contratos assinados)</small><strong>{formatarBRL(aReceberAssinados)}</strong></div>
        <div className="indicador"><small>Clientes cadastrados</small><strong>{clientes.length}</strong></div>
      </div>

      <Cartao titulo="Orçamentos">
        <div className="filtros" role="tablist">
          {FILTROS.map((f) => (
            <button key={f.valor} className={`ficha ${filtro === f.valor ? "ativa" : ""}`} onClick={() => setFiltro(f.valor)}>
              {f.rotulo}
            </button>
          ))}
        </div>
        {lista.length === 0 ? (
          <Vazio texto="Nenhum orçamento por aqui ainda." acao={<a className="btn btn-principal" href="#/orcamento/novo">Criar o primeiro</a>} />
        ) : (
          <ul className="lista">
            {lista.map((o) => (
              <li key={o.id}>
                <a href={`#/orcamento/${o.id}`} className="linha-lista">
                  <span>
                    <strong>{o.numero}</strong> · {o.titulo}
                    <small>{nomeCliente(o.clienteId)}</small>
                  </span>
                  <span className="direita">
                    <b>{formatarBRL(servicos.orcamentos.totais(o).total)}</b>
                    <Selo status={o.status} />
                  </span>
                </a>
              </li>
            ))}
          </ul>
        )}
      </Cartao>

      {contratos.length > 0 && (
        <Cartao titulo="Contratos">
          <ul className="lista">
            {contratos.map((c, i) => (
              <li key={c.id}>
                <a href={`#/contrato/${c.id}`} className="linha-lista">
                  <span>
                    <strong>{c.numero}</strong> · {c.titulo}
                    <small>{nomeCliente(c.clienteId)}</small>
                  </span>
                  <span className="direita">
                    <b>{formatarBRL(c.totais.total)}</b>
                    <Selo status={c.status === "assinado" ? financeiro[i].situacao : c.status} />
                  </span>
                </a>
              </li>
            ))}
          </ul>
        </Cartao>
      )}
    </>
  );
}
