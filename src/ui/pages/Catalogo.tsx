import { useState } from "react";
import { servicos } from "../../composition";
import type { ItemCatalogo, Unidade } from "../../domain/catalogo";
import { textoParaCentavos } from "../../domain/dinheiro";
import { Campo, Cartao, DinheiroConfirmavel, NumeroConfirmavel } from "../components/basicos";
import { useCarregar, useExecutar } from "../contexto";

const UNIDADES: Unidade[] = ["un", "m", "h", "vb", "mês", "ponto", "par"];

function NovoItem({ categoriaId, grupos, aoCriar }: { categoriaId: string; grupos: string[]; aoCriar: () => void }) {
  const executar = useExecutar();
  const [grupo, setGrupo] = useState(grupos[0] ?? "Geral");
  const [nome, setNome] = useState("");
  const [unidade, setUnidade] = useState<Unidade>("un");
  const [material, setMaterial] = useState("");
  const [maoDeObra, setMaoDeObra] = useState("");

  const criar = async () => {
    if (!nome.trim()) return;
    const ok = await executar(
      () => servicos.catalogo.salvarItem({
        id: `${categoriaId}-${servicos.catalogo.novoId()}`, categoriaId, grupo: grupo.trim() || "Geral", nome: nome.trim(), unidade,
        precoMaterial: textoParaCentavos(material), precoMaoDeObra: textoParaCentavos(maoDeObra), ativo: true,
      }),
      "Item adicionado.",
    );
    if (ok !== undefined) { setNome(""); setMaterial(""); setMaoDeObra(""); aoCriar(); }
  };

  return (
    <Cartao titulo="Adicionar item">
      <div className="grade-form">
        <Campo rotulo="Subcategoria"><input list="grupos" value={grupo} onChange={(e) => setGrupo(e.target.value)} /><datalist id="grupos">{grupos.map((g) => <option key={g} value={g} />)}</datalist></Campo>
        <Campo rotulo="Nome do item"><input value={nome} onChange={(e) => setNome(e.target.value)} /></Campo>
        <Campo rotulo="Unidade"><select value={unidade} onChange={(e) => setUnidade(e.target.value as Unidade)}>{UNIDADES.map((u) => <option key={u}>{u}</option>)}</select></Campo>
        <Campo rotulo="Material (R$)"><input value={material} onChange={(e) => setMaterial(e.target.value)} inputMode="decimal" placeholder="0,00" /></Campo>
        <Campo rotulo="Mão de obra (R$)"><input value={maoDeObra} onChange={(e) => setMaoDeObra(e.target.value)} inputMode="decimal" placeholder="0,00" /></Campo>
      </div>
      <button className="btn btn-principal" onClick={criar}>Adicionar</button>
    </Cartao>
  );
}

export function Catalogo() {
  const executar = useExecutar();
  const [categoriaId, setCategoriaId] = useState("seguranca");
  const { dados, recarregar } = useCarregar(async () => ({ categorias: await servicos.catalogo.categorias(), itens: await servicos.catalogo.todosOsItens() }), []);
  if (!dados) return <p>Carregando…</p>;

  const categoria = dados.categorias.find((c) => c.id === categoriaId) ?? dados.categorias[0];
  const itens = dados.itens.filter((i) => i.categoriaId === categoria.id);
  const grupos = [...new Set(itens.map((i) => i.grupo))];

  const salvar = async (item: ItemCatalogo) => {
    await executar(() => servicos.catalogo.salvarItem(item));
    recarregar();
  };

  return (
    <>
      <div className="titulo-pagina"><h1>Catálogo e preços</h1></div>
      <div className="faixa-info">Os valores iniciais são de referência. Ajuste cada preço para o da sua tabela; orçamentos já criados não mudam.</div>
      <div className="filtros">
        {dados.categorias.map((c) => (
          <button key={c.id} className={`ficha ${c.id === categoria.id ? "ativa" : ""}`} onClick={() => setCategoriaId(c.id)}>{c.nome}</button>
        ))}
      </div>

      <Cartao titulo={`Garantia padrão · ${categoria.nome}`}>
        <div className="grade-form">
          <Campo rotulo="Dias de garantia (mão de obra)">
            <NumeroConfirmavel valor={categoria.garantiaDiasPadrao} passo="1" aoConfirmar={async (n) => { await executar(() => servicos.catalogo.salvarCategoria({ ...categoria, garantiaDiasPadrao: Math.round(n) }), "Garantia padrão atualizada."); recarregar(); }} />
          </Campo>
          <Campo rotulo="Observação da garantia">
            <input defaultValue={categoria.garantiaObservacao} onBlur={async (e) => { await executar(() => servicos.catalogo.salvarCategoria({ ...categoria, garantiaObservacao: e.target.value })); recarregar(); }} />
          </Campo>
        </div>
      </Cartao>

      <Cartao titulo={`Itens · ${categoria.nome}`}>
        {grupos.map((g) => (
          <div key={g} className="grupo">
            <h3>{g}</h3>
            {itens.filter((i) => i.grupo === g).map((i) => (
              <div key={i.id} className={`item ${i.ativo ? "" : "inativo"}`}>
                <div className="item-nome"><span>{i.nome}</span><small>{i.unidade}</small></div>
                <div className="item-preco"><small>Material</small><DinheiroConfirmavel valor={i.precoMaterial} ariaLabel={`Material de ${i.nome}`} aoConfirmar={(c) => salvar({ ...i, precoMaterial: c })} /></div>
                <div className="item-preco"><small>Mão de obra</small><DinheiroConfirmavel valor={i.precoMaoDeObra} ariaLabel={`Mão de obra de ${i.nome}`} aoConfirmar={(c) => salvar({ ...i, precoMaoDeObra: c })} /></div>
                <button className="btn btn-leve" onClick={() => salvar({ ...i, ativo: !i.ativo })}>{i.ativo ? "Ocultar" : "Reativar"}</button>
              </div>
            ))}
          </div>
        ))}
      </Cartao>

      <NovoItem categoriaId={categoria.id} grupos={grupos} aoCriar={recarregar} />
    </>
  );
}
