import { useState } from "react";
import type { DadosCnpj } from "../../application/portas";
import { consultaCnpj } from "../../composition";
import { useAviso, useExecutar } from "../contexto";

/** Botão "Buscar dados" ao lado do campo CNPJ: consulta os dados abertos e entrega ao formulário. */
export function BuscarCnpj({ cnpj, aoEncontrar }: { cnpj: string; aoEncontrar: (d: DadosCnpj) => void }) {
  const executar = useExecutar();
  const avisar = useAviso();
  const [buscando, setBuscando] = useState(false);
  const completo = cnpj.replace(/\D/g, "").length === 14;

  const buscar = async () => {
    setBuscando(true);
    const dados = await executar(() => consultaCnpj.consultar(cnpj));
    setBuscando(false);
    if (!dados) return;
    aoEncontrar(dados);
    avisar(
      dados.ativa
        ? { tipo: "ok", texto: "Dados da Receita preenchidos. Confira antes de salvar." }
        : { tipo: "erro", texto: `Atenção: situação cadastral ${dados.situacao || "desconhecida"} na Receita.` },
    );
  };

  return (
    <button type="button" className="btn btn-leve" disabled={!completo || buscando} onClick={buscar} title="Consulta os dados públicos do CNPJ na Receita Federal (BrasilAPI)">
      {buscando ? "Buscando…" : "Buscar dados"}
    </button>
  );
}
