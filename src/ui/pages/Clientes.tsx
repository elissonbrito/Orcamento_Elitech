import { useState } from "react";
import { servicos } from "../../composition";
import { FINALIDADE_PADRAO, type BaseLegal, type Cliente, type TipoPessoa } from "../../domain/cliente";
import { formatarDocumento, mascararDocumento } from "../../domain/documento";
import { Campo, Cartao, Vazio } from "../components/basicos";
import { BuscarCnpj } from "../components/BuscarCnpj";
import type { DadosCnpj } from "../../application/portas";
import { baixar, useCarregar, useExecutar } from "../contexto";

const BASES: { valor: BaseLegal; rotulo: string }[] = [
  { valor: "execucao_contrato", rotulo: "Execução de contrato / proposta (art. 7º, V)" },
  { valor: "consentimento", rotulo: "Consentimento do titular (art. 7º, I)" },
  { valor: "legitimo_interesse", rotulo: "Legítimo interesse (art. 7º, IX)" },
];

interface Formulario {
  tipo: TipoPessoa;
  nome: string;
  documento: string;
  telefone: string;
  email: string;
  endereco: string;
  observacoes: string;
  baseLegal: BaseLegal | "";
  finalidade: string;
  canal: string;
}

const VAZIO: Formulario = {
  tipo: "PF", nome: "", documento: "", telefone: "", email: "", endereco: "", observacoes: "",
  baseLegal: "", finalidade: FINALIDADE_PADRAO, canal: "presencial",
};

function FormularioCliente({ inicial, aoSalvar, aoCancelar }: { inicial?: Cliente; aoSalvar: () => void; aoCancelar: () => void }) {
  const executar = useExecutar();
  const [f, setF] = useState<Formulario>(
    inicial
      ? { ...VAZIO, ...inicial, baseLegal: inicial.consentimento.baseLegal, finalidade: inicial.consentimento.finalidade, canal: inicial.consentimento.canal }
      : VAZIO,
  );
  const mudar = <K extends keyof Formulario>(k: K, v: Formulario[K]) => setF((a) => ({ ...a, [k]: v }));

  /** Preenche só os campos ainda vazios, para não apagar o que já foi digitado. */
  const preencherComCnpj = (d: DadosCnpj) =>
    setF((a) => ({
      ...a,
      documento: formatarDocumento(d.cnpj),
      nome: a.nome.trim() || d.razaoSocial,
      telefone: a.telefone.trim() || d.telefone,
      email: a.email.trim() || d.email,
      endereco: a.endereco.trim() || d.endereco,
      observacoes:
        a.observacoes.trim() ||
        [d.nomeFantasia && `Nome fantasia: ${d.nomeFantasia}`, d.atividadePrincipal && `Atividade: ${d.atividadePrincipal}`]
          .filter(Boolean)
          .join(" · "),
    }));

  const salvar = async () => {
    const ok = await executar(async () => {
      if (inicial) {
        await servicos.clientes.atualizar({
          ...inicial, tipo: f.tipo, nome: f.nome.trim(), documento: f.documento.trim(), telefone: f.telefone.trim(),
          email: f.email.trim(), endereco: f.endereco.trim(), observacoes: f.observacoes.trim(),
        });
      } else {
        await servicos.clientes.cadastrar({ ...f, baseLegal: f.baseLegal || undefined });
      }
      return true;
    }, "Cliente salvo.");
    if (ok) aoSalvar();
  };

  return (
    <Cartao titulo={inicial ? "Editar cliente" : "Novo cliente"}>
      <div className="grade-form">
        <Campo rotulo="Tipo">
          <select value={f.tipo} onChange={(e) => mudar("tipo", e.target.value as TipoPessoa)}>
            <option value="PF">Pessoa física</option>
            <option value="PJ">Pessoa jurídica</option>
          </select>
        </Campo>
        <Campo rotulo="Nome / razão social"><input value={f.nome} onChange={(e) => mudar("nome", e.target.value)} /></Campo>
        <Campo rotulo={f.tipo === "PF" ? "CPF" : "CNPJ"} dica="Obrigatório só para gerar o contrato. Peça apenas o que for necessário.">
          {f.tipo === "PJ" ? (
            <span className="campo-com-botao">
              <input value={f.documento} onChange={(e) => mudar("documento", e.target.value)} inputMode="numeric" />
              <BuscarCnpj cnpj={f.documento} aoEncontrar={preencherComCnpj} />
            </span>
          ) : (
            <input value={f.documento} onChange={(e) => mudar("documento", e.target.value)} inputMode="numeric" />
          )}
        </Campo>
        <Campo rotulo="Telefone / WhatsApp"><input value={f.telefone} onChange={(e) => mudar("telefone", e.target.value)} inputMode="tel" /></Campo>
        <Campo rotulo="E-mail"><input value={f.email} onChange={(e) => mudar("email", e.target.value)} type="email" /></Campo>
        <Campo rotulo="Endereço do serviço"><input value={f.endereco} onChange={(e) => mudar("endereco", e.target.value)} /></Campo>
      </div>
      <Campo rotulo="Observações"><textarea rows={2} value={f.observacoes} onChange={(e) => mudar("observacoes", e.target.value)} /></Campo>

      {!inicial && (
        <fieldset className="lgpd-box">
          <legend>Privacidade (LGPD)</legend>
          <div className="grade-form">
            <Campo rotulo="Base legal do tratamento">
              <select value={f.baseLegal} onChange={(e) => mudar("baseLegal", e.target.value as BaseLegal)}>
                <option value="">Selecione…</option>
                {BASES.map((b) => <option key={b.valor} value={b.valor}>{b.rotulo}</option>)}
              </select>
            </Campo>
            <Campo rotulo="Como o cliente foi informado">
              <select value={f.canal} onChange={(e) => mudar("canal", e.target.value)}>
                <option value="presencial">Presencialmente</option>
                <option value="whatsapp">WhatsApp</option>
                <option value="email">E-mail</option>
                <option value="formulario">Formulário</option>
              </select>
            </Campo>
          </div>
          <Campo rotulo="Finalidade"><textarea rows={2} value={f.finalidade} onChange={(e) => mudar("finalidade", e.target.value)} /></Campo>
        </fieldset>
      )}

      <div className="acoes-form">
        <button className="btn btn-principal" onClick={salvar}>Salvar</button>
        <button className="btn btn-leve" onClick={aoCancelar}>Cancelar</button>
      </div>
    </Cartao>
  );
}

export function Clientes() {
  const executar = useExecutar();
  const [editando, setEditando] = useState<Cliente | "novo" | null>(null);
  const [busca, setBusca] = useState("");
  const { dados: clientes, recarregar } = useCarregar(() => servicos.clientes.listar(), []);

  if (editando)
    return (
      <>
        <div className="titulo-pagina"><h1>Clientes</h1></div>
        <FormularioCliente
          inicial={editando === "novo" ? undefined : editando}
          aoSalvar={() => { setEditando(null); recarregar(); }}
          aoCancelar={() => setEditando(null)}
        />
      </>
    );

  const exportar = async (c: Cliente) => {
    const dados = await executar(() => servicos.clientes.exportarDados(c.id), "Dados exportados.");
    if (dados) baixar(JSON.stringify(dados, null, 2), `dados-titular-${c.id.slice(0, 8)}.json`, "application/json");
  };

  const anonimizar = async (c: Cliente) => {
    if (!window.confirm(`Eliminar os dados pessoais de "${c.nome}"? Esta ação não pode ser desfeita.`)) return;
    await executar(() => servicos.clientes.anonimizar(c.id), "Dados pessoais eliminados.");
    recarregar();
  };

  const lista = (clientes ?? []).filter((c) => c.nome.toLowerCase().includes(busca.toLowerCase()));

  return (
    <>
      <div className="titulo-pagina">
        <h1>Clientes</h1>
        <button className="btn btn-principal" onClick={() => setEditando("novo")}>+ Novo cliente</button>
      </div>
      <Cartao>
        <input className="busca" placeholder="Buscar por nome…" value={busca} onChange={(e) => setBusca(e.target.value)} />
        {lista.length === 0 ? (
          <Vazio texto="Nenhum cliente cadastrado." />
        ) : (
          <ul className="lista">
            {lista.map((c) => (
              <li key={c.id} className="linha-lista">
                <span>
                  <strong>{c.nome}</strong>
                  <small>
                    {c.documento ? `${mascararDocumento(c.documento)} · ` : ""}
                    {[c.telefone, c.email].filter(Boolean).join(" · ") || "sem contato"}
                  </small>
                  {c.anonimizadoEm ? <small>Dados eliminados a pedido do titular</small> : null}
                </span>
                {!c.anonimizadoEm && (
                  <span className="direita acoes">
                    <button className="btn btn-leve" onClick={() => setEditando(c)}>Editar</button>
                    <button className="btn btn-leve" onClick={() => exportar(c)} title="Direito de acesso (LGPD)">Exportar dados</button>
                    <button className="btn btn-perigo" onClick={() => anonimizar(c)} title="Direito de eliminação (LGPD)">Eliminar dados</button>
                  </span>
                )}
              </li>
            ))}
          </ul>
        )}
        <p className="nota">O CPF/CNPJ aparece parcialmente oculto nas listas e só vai completo no contrato.</p>
      </Cartao>
    </>
  );
}
