import { useEffect, useRef, useState, type ReactNode } from "react";
import { formatarBRL, textoParaCentavos, type Centavos } from "../../domain/dinheiro";

export function Cartao({ titulo, acoes, children }: { titulo?: string; acoes?: ReactNode; children: ReactNode }) {
  return (
    <section className="cartao">
      {(titulo || acoes) && (
        <header className="cartao-topo">
          {titulo && <h2>{titulo}</h2>}
          {acoes && <div className="acoes">{acoes}</div>}
        </header>
      )}
      {children}
    </section>
  );
}

export function Selo({ status }: { status: string }) {
  const rotulo: Record<string, string> = {
    rascunho: "Rascunho",
    enviado: "Enviado",
    aprovado: "Aprovado",
    recusado: "Recusado",
    contratado: "Contratado",
    aguardando_assinatura: "Aguardando assinatura",
    assinado: "Assinado",
    cancelado: "Cancelado",
    pendente: "Pagamento pendente",
    parcial: "Pago parcialmente",
    quitado: "Quitado",
  };
  return <span className={`selo selo-${status}`}>{rotulo[status] ?? status}</span>;
}

export function Campo({ rotulo, dica, children }: { rotulo: string; dica?: string; children: ReactNode }) {
  return (
    <label className="campo">
      <span className="campo-rotulo">{rotulo}</span>
      {children}
      {dica && <small>{dica}</small>}
    </label>
  );
}

/**
 * Estado comum dos campos que salvam ao sair (Enter ou Tab):
 * - enquanto o campo está em foco, recarregamentos não apagam o que está sendo digitado;
 * - só confirma se o texto foi editado; se a gravação falhar (aoConfirmar devolve false), volta ao valor salvo.
 */
function useCampoConfirmavel(valorTexto: string) {
  const [texto, setTexto] = useState(valorTexto);
  const focado = useRef(false);
  const editado = useRef(false);
  /** Último valor salvo recebido da tela (atualizado a cada renderização). */
  const salvoAtual = useRef(valorTexto);
  salvoAtual.current = valorTexto;
  useEffect(() => {
    if (!focado.current) setTexto(valorTexto);
  }, [valorTexto]);
  /** Depois de salvar e recarregar, mostra o que está de fato salvo (nunca um valor que não foi gravado). */
  const mostrarSalvo = () => {
    if (!focado.current) setTexto(salvoAtual.current);
  };
  return { texto, setTexto, focado, editado, mostrarSalvo };
}

/** Campo numérico que só confirma a alteração ao sair do campo (evita salvar a cada tecla). */
export function NumeroConfirmavel({
  valor,
  aoConfirmar,
  desabilitado,
  passo = "any",
  ariaLabel,
  aoDigitar,
  aoDescartar,
}: {
  valor: number;
  /** Salva o valor. Ao terminar (a tela já recarregada), o campo passa a mostrar o valor que está de fato salvo. */
  aoConfirmar: (n: number) => unknown;
  /** Saiu do campo sem alterar (ou com texto inválido). */
  aoDescartar?: () => void;
  /** Chamado a cada tecla com o número digitado (para prévias ao vivo). */
  aoDigitar?: (n: number) => void;
  desabilitado?: boolean;
  passo?: string;
  ariaLabel?: string;
}) {
  const { texto, setTexto, focado, editado, mostrarSalvo } = useCampoConfirmavel(String(valor));
  const confirmar = async () => {
    focado.current = false;
    const n = Number(texto.replace(",", "."));
    const mudou = editado.current && texto.trim() !== "" && Number.isFinite(n);
    editado.current = false;
    if (!mudou) {
      setTexto(String(valor));
      aoDescartar?.();
      return;
    }
    await aoConfirmar(n);
    mostrarSalvo();
  };
  return (
    <input
      className="entrada-num"
      type="number"
      inputMode="decimal"
      min={0}
      step={passo}
      value={texto}
      disabled={desabilitado}
      aria-label={ariaLabel}
      onFocus={() => (focado.current = true)}
      onChange={(e) => {
        editado.current = true;
        setTexto(e.target.value);
        const n = Number(e.target.value.replace(",", "."));
        if (aoDigitar && e.target.value.trim() !== "" && Number.isFinite(n)) aoDigitar(n);
      }}
      onBlur={confirmar}
      onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
    />
  );
}

/** Campo de dinheiro (R$) com confirmação ao sair do campo. */
export function DinheiroConfirmavel({
  valor,
  aoConfirmar,
  desabilitado,
  ariaLabel,
  aoDigitar,
  aoDescartar,
}: {
  valor: Centavos;
  aoConfirmar: (c: Centavos) => unknown;
  aoDescartar?: () => void;
  aoDigitar?: (c: Centavos) => void;
  desabilitado?: boolean;
  ariaLabel?: string;
}) {
  const formatar = (c: Centavos) => (c / 100).toFixed(2).replace(".", ",");
  const { texto, setTexto, focado, editado, mostrarSalvo } = useCampoConfirmavel(formatar(valor));
  const confirmar = async () => {
    focado.current = false;
    const mudou = editado.current && texto.trim() !== "";
    editado.current = false;
    if (!mudou) {
      setTexto(formatar(valor));
      aoDescartar?.();
      return;
    }
    const c = textoParaCentavos(texto);
    setTexto(formatar(c));
    await aoConfirmar(c);
    mostrarSalvo();
  };
  return (
    <span className="entrada-moeda">
      <span aria-hidden>R$</span>
      <input
        inputMode="decimal"
        value={texto}
        disabled={desabilitado}
        aria-label={ariaLabel}
        onFocus={() => (focado.current = true)}
        onChange={(e) => {
          editado.current = true;
          setTexto(e.target.value);
          if (aoDigitar && e.target.value.trim() !== "") aoDigitar(textoParaCentavos(e.target.value));
        }}
        onBlur={confirmar}
        onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
      />
    </span>
  );
}

export const Dinheiro = ({ valor }: { valor: Centavos }) => <>{formatarBRL(valor)}</>;

export function Vazio({ texto, acao }: { texto: string; acao?: ReactNode }) {
  return (
    <div className="vazio">
      <p>{texto}</p>
      {acao}
    </div>
  );
}
