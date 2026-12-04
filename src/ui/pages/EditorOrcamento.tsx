import { useEffect, useMemo, useRef, useState } from "react";
import { servicos } from "../../composition";
import type { Categoria, ItemCatalogo } from "../../domain/catalogo";
import { formatarBRL, formatarPercentual } from "../../domain/dinheiro";
import {
  aplicarPrevia,
  calcularTotais,
  previaCondicoes,
  previaDesconto,
  type CondicoesPagamento,
  simularPagamento,
  subtotaisPorCategoria,
  totalDoItem,
  type Desconto,
  type ItemOrcamento,
  type Orcamento,
  type PreviaItem,
} from "../../domain/orcamento";
import { gerarPdfOrcamento } from "../../pdf/orcamentoPdf";
import { Campo, Cartao, DinheiroConfirmavel, NumeroConfirmavel, Selo } from "../components/basicos";
import { baixar, useAviso, useCarregar, useExecutar } from "../contexto";

const irPara = (rota: string) => (window.location.hash = rota);

// ---------- novo orçamento ----------

function NovoOrcamento() {
  const executar = useExecutar();
  const { dados } = useCarregar(async () => ({
    clientes: (await servicos.clientes.listar()).filter((c) => !c.anonimizadoEm),
    categorias: await servicos.catalogo.categorias(),
  }), []);
  const [clienteId, setClienteId] = useState("");
  const [titulo, setTitulo] = useState("");
  const [escolhidas, setEscolhidas] = useState<string[]>([]);
  if (!dados) return <p>Carregando…</p>;

  const alternar = (id: string) => setEscolhidas((a) => (a.includes(id) ? a.filter((x) => x !== id) : [...a, id]));
  const criar = async () => {
    const o = await executar(() => servicos.orcamentos.criar({ clienteId, titulo: titulo.trim() || "Orçamento de serviços", categoriasIds: escolhidas }));
    if (o) irPara(`/orcamento/${o.id}`);
  };

  return (
    <>
      <div className="titulo-pagina"><h1>Novo orçamento</h1></div>
      <Cartao titulo="1 · Cliente">
        {dados.clientes.length === 0 ? (
          <p>Cadastre um cliente antes. <a href="#/clientes">Ir para Clientes</a></p>
        ) : (
          <select value={clienteId} onChange={(e) => setClienteId(e.target.value)}>
            <option value="">Selecione o cliente…</option>
            {dados.clientes.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
          </select>
        )}
      </Cartao>
      <Cartao titulo="2 · Tipo de serviço" >
        <div className="grade-categorias">
          {dados.categorias.map((c) => (
            <button key={c.id} type="button" className={`categoria ${escolhidas.includes(c.id) ? "ativa" : ""}`} onClick={() => alternar(c.id)} aria-pressed={escolhidas.includes(c.id)}>
              <strong>{c.nome}</strong>
              <small>{c.descricao}</small>
            </button>
          ))}
        </div>
      </Cartao>
      <Cartao titulo="3 · Título">
        <input value={titulo} onChange={(e) => setTitulo(e.target.value)} placeholder="Ex.: Instalação de CFTV no restaurante" />
      </Cartao>
      <button className="btn btn-principal btn-grande" disabled={!clienteId || escolhidas.length === 0} onClick={criar}>
        Montar orçamento →
      </button>
      <ImportarProjeto />
    </>
  );
}

// ---------- importar a Lista para orçamento do Elitech Projetos ----------

type Analise = Awaited<ReturnType<typeof servicos.orcamentos.analisarListaProjeto>>;

function ImportarProjeto() {
  const executar = useExecutar();
  const arquivo = useRef<HTMLInputElement>(null);
  const [json, setJson] = useState("");
  const [analise, setAnalise] = useState<Analise>();
  const [clienteId, setClienteId] = useState("");
  const [categoriaId, setCategoriaId] = useState("");
  const [titulo, setTitulo] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const { dados: clientes } = useCarregar(async () => (await servicos.clientes.listar()).filter((c) => !c.anonimizadoEm), []);

  // Refaz a prévia quando muda o tipo de serviço dos itens novos.
  useEffect(() => {
    if (!json) return;
    let ativo = true;
    void executar(() => servicos.orcamentos.analisarListaProjeto(json, categoriaId || undefined)).then((a) => {
      if (!ativo) return;
      setAnalise(a);
      if (!a) setJson("");
    });
    return () => { ativo = false; };
  }, [json, categoriaId, executar]);

  const abrir = async (f: File | undefined) => {
    if (arquivo.current) arquivo.current.value = "";
    if (!f) return;
    const texto = await f.text();
    const a = await executar(() => servicos.orcamentos.analisarListaProjeto(texto));
    if (!a) return;
    setClienteId(a.cliente?.id ?? "");
    setCategoriaId(a.categoriaNovos.id);
    setTitulo(a.lista.projeto.titulo || `Projeto ${a.lista.projeto.numero}`);
    setAnalise(a);
    setJson(texto);
  };

  const gerar = async () => {
    setOcupado(true);
    const o = await executar(
      () => servicos.orcamentos.importarDoProjeto(json, { clienteId, categoriaNovosId: categoriaId, titulo }),
      "Orçamento criado a partir do projeto. Preencha os preços dos itens novos.",
    );
    setOcupado(false);
    if (o) irPara(`/orcamento/${o.id}`);
  };

  const novos = analise?.itens.filter((i) => i.novo) ?? [];
  const { lista } = analise ?? {};

  return (
    <Cartao titulo="Ou importe do Elitech Projetos">
      <p>
        Use o arquivo <b>Lista para orçamento (JSON)</b> exportado no projeto. Os itens entram com as quantidades do
        levantamento; os que ainda não estão no catálogo são criados nele <b>sem preço</b>, para você preencher.
      </p>
      <div className="acoes">
        <button className="btn btn-leve" onClick={() => arquivo.current?.click()}>Escolher arquivo do projeto…</button>
        <input ref={arquivo} type="file" accept="application/json,.json" hidden onChange={(e) => abrir(e.target.files?.[0])} />
        {analise && <button className="btn btn-leve" onClick={() => { setAnalise(undefined); setJson(""); }}>Cancelar</button>}
      </div>

      {analise && lista && (
        <>
          <h3>Projeto {lista.projeto.numero}{lista.projeto.titulo ? ` · ${lista.projeto.titulo}` : ""}</h3>
          <p><small>
            Documento versão {lista.documento.versao}
            {lista.documento.emitidoEm ? `, emitido em ${new Date(lista.documento.emitidoEm).toLocaleDateString("pt-BR")}` : ""}
            {lista.local.nome ? ` · Local: ${lista.local.nome}` : ""} · código {lista.documento.hash.slice(0, 12)}
          </small></p>
          {analise.jaImportado && (
            <p className="alerta-projeto">
              Esta versão já virou o orçamento <a href={`#/orcamento/${analise.jaImportado.id}`}>{analise.jaImportado.numero}</a>.
              Para um orçamento novo, gere outra versão do documento no Elitech Projetos.
            </p>
          )}

          <Campo
            rotulo="Cliente"
            dica={analise.cliente
              ? "Reconhecido pelo vínculo ou pelo CNPJ do projeto."
              : `No projeto: “${lista.cliente.nome}”${lista.cliente.cnpj ? ` (CNPJ ${lista.cliente.cnpj})` : ""}. Não encontrado aqui: escolha ou cadastre em Clientes.`}
          >
            <select value={clienteId} onChange={(e) => setClienteId(e.target.value)}>
              <option value="">Selecione o cliente…</option>
              {(clientes ?? []).map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
            </select>
          </Campo>
          <Campo rotulo="Título do orçamento">
            <input value={titulo} onChange={(e) => setTitulo(e.target.value)} />
          </Campo>
          {novos.length > 0 && (
            <Campo rotulo="Tipo de serviço dos itens novos" dica="Itens que já estão no catálogo ficam no tipo de serviço deles.">
              <select value={categoriaId} onChange={(e) => setCategoriaId(e.target.value)}>
                {analise.categorias.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
              </select>
            </Campo>
          )}

          <ul className="lista">
            {analise.itens.map((a, n) => (
              <li key={n} className="linha-lista">
                <span>
                  <strong>{a.item.quantidade} {a.item.unidade}</strong> · {(a.catalogo ?? a.novo)!.nome}
                  <small>
                    {a.catalogo ? `No catálogo: ${formatarBRL(a.catalogo.precoMaterial + a.catalogo.precoMaoDeObra)} por ${a.catalogo.unidade}` : "Novo no catálogo, sem preço"}
                    {a.avisos.length > 0 && ` · Atenção: ${a.avisos.join("; ")}`}
                  </small>
                </span>
              </li>
            ))}
          </ul>
          <button className="btn btn-principal btn-grande" disabled={ocupado || !clienteId || !!analise.jaImportado} onClick={gerar}>
            Gerar orçamento do projeto ({analise.itens.length} itens{novos.length ? `, ${new Set(novos.map((i) => i.novo!.id)).size} novos` : ""}) →
          </button>
        </>
      )}
    </Cartao>
  );
}

// ---------- seleção de itens de uma categoria ----------

type Salvar = (acao: () => Promise<unknown>, depois?: () => void, sucesso?: string) => Promise<boolean>;

function BlocoCategoria({ categoria, orcamento, itens, itensPrevia, editavel, salvar, aoDigitar, limparDigitado }: {
  categoria: Categoria; orcamento: Orcamento; itens: ItemCatalogo[]; itensPrevia: ItemOrcamento[]; editavel: boolean;
  salvar: Salvar;
  aoDigitar: (itemId: string, campo: keyof PreviaItem, valor: number) => void;
  limparDigitado: (itemId: string, campo: keyof PreviaItem) => void;
}) {
  const [busca, setBusca] = useState("");
  const garantia = orcamento.garantias.find((g) => g.categoriaId === categoria.id);
  const subtotal = itensPrevia.filter((i) => i.categoriaId === categoria.id).reduce((t, i) => t + totalDoItem(i).total, 0);
  const grupos = useMemo(() => {
    const filtrados = itens.filter((i) => i.nome.toLowerCase().includes(busca.toLowerCase()));
    return [...new Set(filtrados.map((i) => i.grupo))].map((g) => ({ grupo: g, itens: filtrados.filter((i) => i.grupo === g) }));
  }, [itens, busca]);

  /** Salva um campo do item e, quando a tela já mostra o valor salvo, tira-o da prévia. */
  const salvarItem = (itemId: string, campo: keyof PreviaItem, acao: () => Promise<unknown>) =>
    salvar(acao, () => limparDigitado(itemId, campo));

  return (
    <Cartao
      titulo={categoria.nome}
      acoes={
        <>
        {garantia && (
          <label className="garantia">
            Garantia (mão de obra)
            <NumeroConfirmavel valor={garantia.dias} passo="1" desabilitado={!editavel} ariaLabel={`Garantia de ${categoria.nome} em dias`}
              aoConfirmar={(n) => salvar(() => servicos.orcamentos.definirGarantia(orcamento.id, categoria.id, Math.round(n)))} />
            dias
          </label>
        )}
        <span className="subtotal-categoria">Subtotal <strong>{formatarBRL(subtotal)}</strong></span>
        </>
      }
    >
      <input className="busca" placeholder={`Buscar em ${categoria.nome}…`} value={busca} onChange={(e) => setBusca(e.target.value)} />
      {grupos.map(({ grupo, itens: doGrupo }) => (
        <div key={grupo} className="grupo">
          <h3>{grupo}</h3>
          {doGrupo.map((item) => {
            const noOrc = orcamento.itens.find((i) => i.itemCatalogoId === item.id);
            const naPrevia = itensPrevia.find((i) => i.itemCatalogoId === item.id);
            return (
              <div key={item.id} className={`item ${noOrc || naPrevia ? "selecionado" : ""}`}>
                <div className="item-nome">
                  <span>{item.nome}</span>
                  <small>{item.unidade}</small>
                </div>
                <div className="item-qtd">
                  <NumeroConfirmavel valor={noOrc?.quantidade ?? 0} desabilitado={!editavel} ariaLabel={`Quantidade de ${item.nome}`}
                    aoDigitar={(n) => aoDigitar(item.id, "quantidade", n)}
                    aoConfirmar={(n) => salvarItem(item.id, "quantidade", () => servicos.orcamentos.definirQuantidade(orcamento.id, item.id, n))}
                    aoDescartar={() => limparDigitado(item.id, "quantidade")} />
                </div>
                {noOrc ? (
                  <>
                    <div className="item-preco">
                      <small>Material (unit.)</small>
                      <DinheiroConfirmavel valor={noOrc.precoMaterial} desabilitado={!editavel} ariaLabel={`Preço de material de ${item.nome}`}
                        aoDigitar={(c) => aoDigitar(item.id, "precoMaterial", c)}
                        aoConfirmar={(c) => salvarItem(item.id, "precoMaterial", () => servicos.orcamentos.alterarPreco(orcamento.id, item.id, { material: c }))}
                        aoDescartar={() => limparDigitado(item.id, "precoMaterial")} />
                    </div>
                    <div className="item-preco">
                      <small>Mão de obra (unit.)</small>
                      <DinheiroConfirmavel valor={noOrc.precoMaoDeObra} desabilitado={!editavel} ariaLabel={`Preço de mão de obra de ${item.nome}`}
                        aoDigitar={(c) => aoDigitar(item.id, "precoMaoDeObra", c)}
                        aoConfirmar={(c) => salvarItem(item.id, "precoMaoDeObra", () => servicos.orcamentos.alterarPreco(orcamento.id, item.id, { maoDeObra: c }))}
                        aoDescartar={() => limparDigitado(item.id, "precoMaoDeObra")} />
                    </div>
                    <strong className="item-total">{formatarBRL(naPrevia ? totalDoItem(naPrevia).total : 0)}</strong>
                  </>
                ) : naPrevia ? (
                  <strong className="item-total item-total-previa">{formatarBRL(totalDoItem(naPrevia).total)}</strong>
                ) : (
                  <span className="item-preco-ref">{formatarBRL(item.precoMaterial + item.precoMaoDeObra)} / {item.unidade}</span>
                )}
              </div>
            );
          })}
        </div>
      ))}
    </Cartao>
  );
}

// ---------- editor ----------

function Editor({ id }: { id: string }) {
  const executar = useExecutar();
  const { dados, recarregar } = useCarregar(async () => {
    const orcamento = await servicos.orcamentos.obter(id);
    return {
      orcamento,
      cliente: await servicos.clientes.obter(orcamento.clienteId),
      categorias: await servicos.catalogo.categorias(),
      itens: await servicos.catalogo.itens(),
      empresa: await servicos.empresa.obter(),
    };
  }, [id]);
  // O que está sendo digitado e ainda não foi salvo: alimenta os totais ao vivo.
  const [previa, setPrevia] = useState<Record<string, PreviaItem>>({});
  const [descontoDigitado, setDescontoDigitado] = useState<number>();
  const [condicoesDigitadas, setCondicoesDigitadas] = useState<Partial<CondicoesPagamento>>({});
  const [salvando, setSalvando] = useState(0);
  const avisar = useAviso();
  if (!dados || !dados.cliente) return <p>Carregando…</p>;

  const { orcamento, cliente, categorias, itens, empresa } = dados;
  const editavel = orcamento.status === "rascunho" || orcamento.status === "enviado";
  const itensPrevia = aplicarPrevia(orcamento.itens, itens, previa);
  const desconto = previaDesconto(orcamento.desconto, descontoDigitado);
  const totais = calcularTotais(itensPrevia, desconto);
  const subtotalBruto = totais.subtotal;
  const porCategoria = subtotaisPorCategoria(itensPrevia);
  const condicoes = previaCondicoes(orcamento.condicoes, condicoesDigitadas);
  const pagamento = simularPagamento(totais.total, condicoes);
  const digitando = Object.keys(previa).length > 0 || descontoDigitado !== undefined || Object.keys(condicoesDigitadas).length > 0;
  const digitar = (itemId: string, campo: keyof PreviaItem, valor: number) =>
    setPrevia((a) => ({ ...a, [itemId]: { ...a[itemId], [campo]: valor } }));
  const limparDigitado = (itemId: string, campo: keyof PreviaItem) =>
    setPrevia((a) => {
      const { [campo]: _removido, ...resto } = a[itemId] ?? {};
      const novo = { ...a };
      if (Object.keys(resto).length > 0) novo[itemId] = resto;
      else delete novo[itemId];
      return novo;
    });
  const limparCondicao = (campo: keyof CondicoesPagamento) =>
    setCondicoesDigitadas(({ [campo]: _removido, ...resto }) => resto);
  const c = orcamento.condicoes;

  /**
   * Salva uma alteração: as gravações do mesmo orçamento entram em fila no serviço (nenhuma se perde).
   * Depois de salvar, recarrega e só então tira o valor da prévia — a tela nunca "volta" para o valor antigo.
   * Devolve false se não salvou (o campo volta ao valor anterior).
   */
  const salvar: Salvar = async (acao, depois, sucesso) => {
    setSalvando((n) => n + 1);
    try {
      const resultado = await executar(acao, sucesso);
      const ok = resultado !== undefined;
      if (ok) await conferirGravacao(resultado);
      await recarregar();
      depois?.();
      return ok;
    } finally {
      setSalvando((n) => n - 1);
    }
  };
  const agir = (acao: () => Promise<unknown>, sucesso?: string) => salvar(acao, undefined, sucesso);

  /** Relê o orçamento e confere se o banco guardou a versão que acabou de ser gravada. */
  const conferirGravacao = async (gravado: unknown) => {
    const g = gravado as Partial<Orcamento> | null;
    if (!g || typeof g !== "object" || g.id !== orcamento.id || !g.atualizadoEm) return;
    const relido = await servicos.orcamentos.obter(orcamento.id).catch(() => undefined);
    if (relido && relido.atualizadoEm < g.atualizadoEm) {
      console.error("[Elitech] O banco não guardou a alteração do orçamento.", { gravado: g, relido });
      avisar({ tipo: "erro", texto: "Atenção: o banco de dados não guardou esta alteração. Recarregue a página e tente de novo; se continuar, avise o suporte." });
    }
  };

  const mudarDesconto = (tipo: Desconto["tipo"], valor: number) => {
    const desconto: Desconto = tipo === "nenhum" ? { tipo } : tipo === "percentual" ? { tipo, valor } : { tipo, valor: Math.round(valor * 100) };
    return salvar(() => servicos.orcamentos.definirDesconto(orcamento.id, desconto), () => setDescontoDigitado(undefined), tipo === "nenhum" ? undefined : "Desconto aplicado.");
  };

  const mudarCondicao = (campo: keyof CondicoesPagamento, mudancas: Partial<CondicoesPagamento>) =>
    salvar(() => servicos.orcamentos.definirCondicoes(orcamento.id, mudancas), () => limparCondicao(campo));

  /**
   * PDF a qualquer momento (não precisa marcar como enviado). Antes, termina de salvar o que estiver
   * sendo digitado e lê o orçamento salvo — o PDF sai exatamente com os valores gravados.
   */
  const baixarPdf = async () => {
    (document.activeElement as HTMLElement | null)?.blur();
    const salvo = await executar(() => servicos.orcamentos.obter(orcamento.id));
    if (!salvo) return;
    if (salvo.itens.length === 0) {
      avisar({ tipo: "erro", texto: "O orçamento ainda não tem itens salvos. Informe as quantidades antes de gerar o PDF." });
      return;
    }
    baixar(gerarPdfOrcamento(salvo, cliente, empresa), `${salvo.numero}.pdf`, "application/pdf");
  };

  const gerarContrato = async () => {
    const contrato = await executar(() => servicos.contratos.gerarDoOrcamento(orcamento.id), "Contrato gerado.");
    if (contrato) irPara(`/contrato/${contrato.id}`);
  };

  const descontoAtual = orcamento.desconto;

  return (
    <>
      <div className="titulo-pagina">
        <div>
          <h1>{orcamento.numero}</h1>
          <p className="sub">{cliente.nome}</p>
        </div>
        <Selo status={orcamento.status} />
      </div>

      {!editavel && (
        <div className="faixa-info">
          {orcamento.status === "contratado" ? "Este orçamento virou contrato e não pode mais ser alterado." : `Orçamento ${orcamento.status}: edição bloqueada.`}
          {orcamento.contratoId && <a href={`#/contrato/${orcamento.contratoId}`}> Abrir contrato →</a>}
          {orcamento.status === "recusado" && <button className="btn btn-leve" onClick={() => agir(() => servicos.orcamentos.reabrir(orcamento.id), "Orçamento reaberto.")}>Reabrir</button>}
        </div>
      )}

      <Cartao titulo="Tipos de serviço">
        <div className="grade-categorias compacta">
          {categorias.map((cat) => {
            const ativa = orcamento.categoriasIds.includes(cat.id);
            return (
              <button key={cat.id} type="button" disabled={!editavel} aria-pressed={ativa} className={`categoria ${ativa ? "ativa" : ""}`}
                onClick={() => agir(() => servicos.orcamentos.definirCategorias(orcamento.id, ativa ? orcamento.categoriasIds.filter((x) => x !== cat.id) : [...orcamento.categoriasIds, cat.id]))}>
                <strong>{cat.nome}</strong>
              </button>
            );
          })}
        </div>
      </Cartao>

      {categorias.filter((cat) => orcamento.categoriasIds.includes(cat.id)).map((cat) => (
        <BlocoCategoria key={cat.id} categoria={cat} orcamento={orcamento} itens={itens.filter((i) => i.categoriaId === cat.id)} itensPrevia={itensPrevia} editavel={editavel} salvar={salvar} aoDigitar={digitar} limparDigitado={limparDigitado} />
      ))}

      <Cartao titulo="Desconto">
        <div className="linha-form">
          <select value={descontoAtual.tipo} disabled={!editavel} onChange={(e) => mudarDesconto(e.target.value as Desconto["tipo"], 0)} aria-label="Tipo de desconto">
            <option value="nenhum">Sem desconto</option>
            <option value="percentual">Percentual (%)</option>
            <option value="valor">Valor (R$)</option>
          </select>
          {descontoAtual.tipo !== "nenhum" && (
            <NumeroConfirmavel ariaLabel="Valor do desconto" desabilitado={!editavel}
              valor={descontoAtual.tipo === "valor" ? descontoAtual.valor / 100 : descontoAtual.valor}
              aoConfirmar={(n) => mudarDesconto(descontoAtual.tipo, n)} aoDigitar={setDescontoDigitado} aoDescartar={() => setDescontoDigitado(undefined)} />
          )}
          {totais.desconto > 0 && <span className="sub">Desconto de {formatarBRL(totais.desconto)} sobre {formatarBRL(subtotalBruto)}</span>}
        </div>
      </Cartao>

      <Cartao titulo="Condições e observações">
        <div className="grade-form">
          <Campo rotulo="Forma de pagamento">
            <input defaultValue={c.forma} disabled={!editavel} onBlur={(e) => e.target.value !== c.forma && mudarCondicao("forma", { forma: e.target.value })} />
          </Campo>
          <Campo rotulo="Entrada (%)" dica={pagamento.fixa ? "Calculado a partir do valor em reais" : "Ou informe o valor em reais ao lado"}>
            <NumeroConfirmavel valor={pagamento.percentual} desabilitado={!editavel} ariaLabel="Entrada em percentual"
              aoConfirmar={(n) => mudarCondicao("entradaPercentual", { entradaPercentual: n, entradaValor: undefined })}
              aoDigitar={(n) => setCondicoesDigitadas(({ entradaValor: _v, ...a }) => ({ ...a, entradaPercentual: n }))}
              aoDescartar={() => limparCondicao("entradaPercentual")} />
          </Campo>
          <Campo rotulo="Entrada (R$)" dica={pagamento.fixa ? "Valor fixo combinado" : `${formatarPercentual(pagamento.percentual)} do total`}>
            <DinheiroConfirmavel valor={pagamento.entrada} desabilitado={!editavel} ariaLabel="Entrada em reais"
              aoConfirmar={(v) => {
                const pct = totais.total > 0 ? Math.min(100, Math.round((v / totais.total) * 10000) / 100) : 0;
                return mudarCondicao("entradaValor", { entradaValor: v, entradaPercentual: pct });
              }}
              aoDigitar={(v) => setCondicoesDigitadas(({ entradaPercentual: _p, ...a }) => ({ ...a, entradaValor: v }))}
              aoDescartar={() => limparCondicao("entradaValor")} />
          </Campo>
          <Campo rotulo="Parcelas do restante" dica={`${pagamento.parcelas}× ${formatarBRL(pagamento.valorParcela)}`}>
            <NumeroConfirmavel valor={c.parcelas} passo="1" desabilitado={!editavel} ariaLabel="Parcelas do restante"
              aoConfirmar={(n) => mudarCondicao("parcelas", { parcelas: Math.round(n) })}
              aoDigitar={(n) => setCondicoesDigitadas((a) => ({ ...a, parcelas: n }))}
              aoDescartar={() => limparCondicao("parcelas")} />
          </Campo>
          <Campo rotulo="Validade da proposta (dias)">
            <NumeroConfirmavel valor={c.validadeDias} passo="1" desabilitado={!editavel} aoConfirmar={(n) => mudarCondicao("validadeDias", { validadeDias: Math.round(n) })} />
          </Campo>
          <Campo rotulo="Prazo de execução (dias)">
            <NumeroConfirmavel valor={c.prazoExecucaoDias} passo="1" desabilitado={!editavel} aoConfirmar={(n) => mudarCondicao("prazoExecucaoDias", { prazoExecucaoDias: Math.round(n) })} />
          </Campo>
          <Campo rotulo="Título do orçamento">
            <input defaultValue={orcamento.titulo} disabled={!editavel} onBlur={(e) => agir(() => servicos.orcamentos.editarTextos(orcamento.id, { titulo: e.target.value }))} />
          </Campo>
        </div>
        <Campo rotulo="Observações para o cliente">
          <textarea rows={3} defaultValue={orcamento.observacoes} disabled={!editavel} onBlur={(e) => agir(() => servicos.orcamentos.editarTextos(orcamento.id, { observacoes: e.target.value }))} />
        </Campo>
      </Cartao>

      <Cartao titulo="Resumo do orçamento" acoes={<EstadoSalvamento digitando={digitando} salvando={salvando > 0} />}>
        {itensPrevia.length === 0 ? (
          <p className="sub">Informe as quantidades dos itens acima e o valor vai aparecendo aqui.</p>
        ) : (
          <dl className="resumo">
            {categorias.filter((cat) => porCategoria.has(cat.id)).map((cat) => {
              const r = porCategoria.get(cat.id)!;
              return (
                <div key={cat.id} className="resumo-linha">
                  <dt>{cat.nome} <small>· {r.itens} {r.itens === 1 ? "item" : "itens"}</small></dt>
                  <dd>{formatarBRL(r.total)}</dd>
                </div>
              );
            })}
            <div className="resumo-linha resumo-sep"><dt>Material</dt><dd>{formatarBRL(totais.subtotalMaterial)}</dd></div>
            <div className="resumo-linha"><dt>Mão de obra</dt><dd>{formatarBRL(totais.subtotalMaoDeObra)}</dd></div>
            {totais.desconto > 0 && (
              <div className="resumo-linha resumo-desconto"><dt>Desconto{desconto.tipo === "percentual" ? ` (${formatarPercentual(desconto.valor)})` : ""}</dt><dd>− {formatarBRL(totais.desconto)}</dd></div>
            )}
            <div className="resumo-linha resumo-total"><dt>Total do serviço</dt><dd>{formatarBRL(totais.total)}</dd></div>
            <div className="resumo-linha resumo-pagamento">
              <dt>Pagamento ({condicoes.forma})</dt>
              <dd>
                {pagamento.entrada > 0 && <>Entrada {formatarBRL(pagamento.entrada)} ({formatarPercentual(pagamento.percentual)}) + </>}
                {pagamento.parcelas}× {formatarBRL(pagamento.valorParcela)}
              </dd>
            </div>
          </dl>
        )}
      </Cartao>

      <div className="barra-total">
        <div className="barra-valores">
          <small>Material {formatarBRL(totais.subtotalMaterial)} · Mão de obra {formatarBRL(totais.subtotalMaoDeObra)}{totais.desconto > 0 ? ` · Desconto −${formatarBRL(totais.desconto)}` : ""}</small>
          <strong>Total {formatarBRL(totais.total)}</strong>
          <EstadoSalvamento digitando={digitando} salvando={salvando > 0} />
        </div>
        <div className="barra-acoes">
          <button className="btn btn-leve" onClick={baixarPdf} disabled={itensPrevia.length === 0} title="Baixa o PDF com os valores salvos. Não muda o status do orçamento.">Baixar PDF</button>
          {orcamento.status === "rascunho" && <button className="btn btn-leve" title="Só registra que você enviou o PDF ao cliente (por WhatsApp, e-mail…)." onClick={() => agir(() => servicos.orcamentos.enviar(orcamento.id), "Marcado como enviado.")}>Marcar como enviado</button>}
          {orcamento.status === "enviado" && <button className="btn btn-leve" onClick={() => agir(() => servicos.orcamentos.recusar(orcamento.id), "Orçamento recusado.")}>Recusado</button>}
          {(orcamento.status === "rascunho" || orcamento.status === "enviado") && <button className="btn btn-principal" onClick={() => agir(() => servicos.orcamentos.aprovar(orcamento.id), "Orçamento aprovado.")}>Aprovado pelo cliente</button>}
          {orcamento.status === "aprovado" && <button className="btn btn-principal" onClick={gerarContrato}>Gerar contrato →</button>}
        </div>
      </div>
    </>
  );
}

/** "Digitando… / Salvando… / Tudo salvo": deixa claro se o valor da tela já está gravado. */
function EstadoSalvamento({ digitando, salvando }: { digitando: boolean; salvando: boolean }) {
  if (salvando) return <small className="estado-salvo salvando" role="status">Salvando…</small>;
  if (digitando) return <small className="estado-salvo digitando" role="status">● Digitando: salva ao sair do campo (Enter ou Tab)</small>;
  return <small className="estado-salvo ok" role="status">✓ Tudo salvo</small>;
}

export function EditorOrcamento({ id }: { id: string }) {
  return id === "novo" ? <NovoOrcamento /> : <Editor id={id} />;
}
