import { useRef, useState } from "react";
import {
  dadosDoNavegadorJaEnviados,
  enviarDadosDoNavegadorParaNuvem,
  exportarBackup,
  haDadosNoNavegador,
  importarBackup,
  limparDadosDoNavegador,
  modoNuvem,
  servicos,
  testarGravacao,
  type EtapaTeste,
} from "../../composition";
import type { Empresa } from "../../domain/empresa";
import { CONDICOES_PADRAO, type CondicoesPagamento } from "../../domain/orcamento";
import { dataHoraBR } from "../../pdf/papel";
import { formatarDocumento } from "../../domain/documento";
import { Campo, Cartao } from "../components/basicos";
import { BuscarCnpj } from "../components/BuscarCnpj";
import type { DadosCnpj } from "../../application/portas";
import { baixar, useAviso, useCarregar, useExecutar } from "../contexto";

const CAMPOS: { chave: keyof Empresa; rotulo: string }[] = [
  { chave: "razaoSocial", rotulo: "Razão social" },
  { chave: "nomeFantasia", rotulo: "Nome fantasia" },
  { chave: "cnpj", rotulo: "CNPJ" },
  { chave: "endereco", rotulo: "Endereço" },
  { chave: "cidadeForo", rotulo: "Cidade/UF do foro" },
  { chave: "telefone", rotulo: "Telefone / WhatsApp" },
  { chave: "email", rotulo: "E-mail comercial" },
  { chave: "site", rotulo: "Site" },
  { chave: "responsavel", rotulo: "Responsável (assina pela contratada)" },
  { chave: "emailPrivacidade", rotulo: "E-mail de privacidade (LGPD)" },
];

export function PaginaEmpresa() {
  const executar = useExecutar();
  const avisar = useAviso();
  const arquivo = useRef<HTMLInputElement>(null);
  const { dados } = useCarregar(async () => ({ empresa: await servicos.empresa.obter(), eventos: (await servicos.auditoria.listar()).slice(0, 15) }), []);
  const [form, setForm] = useState<Empresa>();
  const [ocupado, setOcupado] = useState(false);
  const [localPendente, setLocalPendente] = useState(haDadosNoNavegador());
  const [jaEnviado, setJaEnviado] = useState(dadosDoNavegadorJaEnviados());
  const [teste, setTeste] = useState<EtapaTeste[] | "rodando">();
  if (!dados) return <p>Carregando…</p>;
  const atual = form ?? dados.empresa;
  const mudar = (k: keyof Empresa, v: string | number) => setForm({ ...atual, [k]: v });
  const padrao = atual.condicoesPadrao ?? CONDICOES_PADRAO;
  const mudarPadrao = <K extends keyof CondicoesPagamento>(k: K, v: CondicoesPagamento[K]) =>
    setForm({ ...atual, condicoesPadrao: { ...padrao, [k]: v } });
  /** Aqui sobrescreve: os valores iniciais da empresa são só exemplos. Telefone/e-mail só se a Receita tiver. */
  const preencherComCnpj = (d: DadosCnpj) =>
    setForm({
      ...atual,
      cnpj: formatarDocumento(d.cnpj),
      razaoSocial: d.razaoSocial || atual.razaoSocial,
      nomeFantasia: d.nomeFantasia || atual.nomeFantasia,
      endereco: d.endereco || atual.endereco,
      cidadeForo: d.cidadeUf || atual.cidadeForo,
      telefone: d.telefone || atual.telefone,
      email: d.email || atual.email,
    });


  const restaurar = async (f: File | undefined) => {
    if (!f) return;
    setOcupado(true);
    try {
      const r = await importarBackup(await f.text());
      avisar({ tipo: "ok", texto: `Backup restaurado (${r.copiados} registros). Recarregando…` });
      setTimeout(() => window.location.reload(), 1200);
    } catch (e) {
      console.error(e);
      avisar({ tipo: "erro", texto: "Não foi possível restaurar este arquivo de backup." });
      setOcupado(false);
    }
  };

  const enviarParaNuvem = async () => {
    setOcupado(true);
    const r = await executar(() => enviarDadosDoNavegadorParaNuvem());
    setOcupado(false);
    if (r) {
      setJaEnviado(true);
      avisar({ tipo: "ok", texto: `${r.copiados} registros enviados para a nuvem. Recarregando…` });
      setTimeout(() => window.location.reload(), 1200);
    }
  };

  const limparLocal = () => {
    limparDadosDoNavegador();
    setLocalPendente(false);
    avisar({ tipo: "ok", texto: "Cópia local apagada deste navegador." });
  };

  return (
    <>
      <div className="titulo-pagina"><h1>Empresa e privacidade</h1></div>

      <Cartao titulo="Dados da Elitech (aparecem no papel timbrado e no contrato)">
        <div className="grade-form">
          {CAMPOS.map((c) =>
            c.chave === "cnpj" ? (
              <Campo key={c.chave} rotulo={c.rotulo} dica="Digite o CNPJ e clique em Buscar dados para preencher pela Receita.">
                <span className="campo-com-botao">
                  <input value={atual.cnpj} onChange={(e) => mudar("cnpj", e.target.value)} inputMode="numeric" />
                  <BuscarCnpj cnpj={atual.cnpj} aoEncontrar={preencherComCnpj} />
                </span>
              </Campo>
            ) : (
              <Campo key={c.chave} rotulo={c.rotulo}><input value={String(atual[c.chave])} onChange={(e) => mudar(c.chave, e.target.value)} /></Campo>
            ),
          )}
          <Campo rotulo="Retenção de contratos assinados (anos)" dica="Enquanto durar, os dados do cliente não podem ser eliminados.">
            <input type="number" min={1} value={atual.retencaoContratosAnos} onChange={(e) => mudar("retencaoContratosAnos", Number(e.target.value))} />
          </Campo>
        </div>
        <button className="btn btn-principal" onClick={() => executar(() => servicos.empresa.salvar(atual), "Dados da empresa salvos.")}>Salvar</button>
      </Cartao>

      <Cartao titulo="Padrões para novos orçamentos">
        <p className="sub">Todo orçamento novo já começa com estas condições. Dá para mudar em cada orçamento.</p>
        <div className="grade-form">
          <Campo rotulo="Forma de pagamento">
            <input value={padrao.forma} onChange={(e) => mudarPadrao("forma", e.target.value)} />
          </Campo>
          <Campo rotulo="Entrada (%)" dica="De 0 a 100. Use 0 para sem entrada.">
            <input type="number" min={0} max={100} step="any" value={padrao.entradaPercentual} onChange={(e) => mudarPadrao("entradaPercentual", Number(e.target.value))} />
          </Campo>
          <Campo rotulo="Parcelas do restante">
            <input type="number" min={1} step={1} value={padrao.parcelas} onChange={(e) => mudarPadrao("parcelas", Number(e.target.value))} />
          </Campo>
          <Campo rotulo="Validade da proposta (dias)">
            <input type="number" min={1} step={1} value={padrao.validadeDias} onChange={(e) => mudarPadrao("validadeDias", Number(e.target.value))} />
          </Campo>
          <Campo rotulo="Prazo de execução (dias)">
            <input type="number" min={1} step={1} value={padrao.prazoExecucaoDias} onChange={(e) => mudarPadrao("prazoExecucaoDias", Number(e.target.value))} />
          </Campo>
        </div>
        <button className="btn btn-principal" onClick={() => executar(() => servicos.empresa.salvar(atual), "Padrões salvos. Valem para os próximos orçamentos.")}>Salvar padrões</button>
      </Cartao>

      {localPendente && (
        <Cartao titulo="Dados antigos neste navegador">
          {jaEnviado ? (
            <>
              <p className="sub">Os dados deste navegador já foram enviados para a nuvem. Depois de conferir que está tudo lá, você pode apagar a cópia local.</p>
              <div className="acoes-form">
                <button className="btn btn-leve" disabled={ocupado} onClick={enviarParaNuvem}>Enviar de novo</button>
                <button className="btn btn-perigo" onClick={limparLocal}>Apagar cópia local</button>
              </div>
            </>
          ) : (
            <>
              <p className="sub">Este navegador tem orçamentos e clientes de antes do login. Envie-os para a nuvem para não perdê-los. Nada é apagado.</p>
              <div className="acoes-form">
                <button className="btn btn-principal" disabled={ocupado} onClick={enviarParaNuvem}>{ocupado ? "Enviando…" : "Enviar para a nuvem"}</button>
              </div>
            </>
          )}
        </Cartao>
      )}

      <Cartao titulo="Diagnóstico: testar gravação">
        <p className="sub">Cria um orçamento de teste, grava quantidades, relê do banco e apaga no final. Use se valores não estiverem ficando salvos.</p>
        <button className="btn btn-leve" disabled={teste === "rodando"} onClick={async () => { setTeste("rodando"); setTeste(await testarGravacao()); }}>
          {teste === "rodando" ? "Testando…" : "Testar gravação"}
        </button>
        {Array.isArray(teste) && (
          <ol className="diagnostico">
            {teste.map((e, i) => (
              <li key={i} className={e.ok ? "ok" : "falha"}>
                <strong>{e.ok ? "✓" : "✗"} {e.etapa}</strong> <span>{e.detalhe}</span>
              </li>
            ))}
          </ol>
        )}
      </Cartao>

      <Cartao titulo="Backup dos dados">
        <p className="sub">
          {modoNuvem
            ? "Os dados ficam salvos no Supabase. Mesmo assim, baixe um backup de vez em quando e guarde em local seguro (contém dados pessoais)."
            : "Os dados ficam só neste navegador. Baixe um backup com frequência."}
        </p>
        <div className="acoes-form">
          <button className="btn btn-leve" disabled={ocupado} onClick={async () => baixar(await exportarBackup(), `backup-elitech-${new Date().toISOString().slice(0, 10)}.json`, "application/json")}>Baixar backup</button>
          <button className="btn btn-leve" disabled={ocupado} onClick={() => arquivo.current?.click()}>Restaurar backup</button>
          <input ref={arquivo} type="file" accept="application/json" hidden onChange={(e) => restaurar(e.target.files?.[0])} />
        </div>
      </Cartao>

      <Cartao titulo="Registro de atividades (auditoria)">
        <p className="sub">Guarda só o que foi feito e quando, sem dados pessoais.</p>
        <ul className="lista">
          {dados.eventos.map((e) => (
            <li key={e.id} className="linha-lista"><span>{e.acao}<small>{dataHoraBR(e.quando)} {e.detalhe ? `· ${e.detalhe}` : ""}</small></span></li>
          ))}
        </ul>
      </Cartao>
    </>
  );
}
