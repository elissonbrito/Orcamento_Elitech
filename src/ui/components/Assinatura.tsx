import { useEffect, useRef, useState } from "react";

/** Quadro de assinatura desenhada com dedo ou mouse. Devolve um PNG (data URL) ou undefined se vazio. */
export function Assinatura({ aoMudar }: { aoMudar: (png: string | undefined) => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const desenhando = useRef(false);
  const [vazio, setVazio] = useState(true);

  useEffect(() => {
    const canvas = ref.current!;
    const ctx = canvas.getContext("2d")!;
    ctx.lineWidth = 2.2;
    ctx.lineCap = "round";
    ctx.strokeStyle = "#0B2B5E";
  }, []);

  const ponto = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    return { x: ((e.clientX - r.left) * e.currentTarget.width) / r.width, y: ((e.clientY - r.top) * e.currentTarget.height) / r.height };
  };

  const iniciar = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    desenhando.current = true;
    const ctx = e.currentTarget.getContext("2d")!;
    const { x, y } = ponto(e);
    ctx.beginPath();
    ctx.moveTo(x, y);
  };

  const mover = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!desenhando.current) return;
    const ctx = e.currentTarget.getContext("2d")!;
    const { x, y } = ponto(e);
    ctx.lineTo(x, y);
    ctx.stroke();
  };

  const terminar = () => {
    if (!desenhando.current) return;
    desenhando.current = false;
    setVazio(false);
    aoMudar(ref.current!.toDataURL("image/png"));
  };

  const limpar = () => {
    const c = ref.current!;
    c.getContext("2d")!.clearRect(0, 0, c.width, c.height);
    setVazio(true);
    aoMudar(undefined);
  };

  return (
    <div className="assinatura">
      <canvas
        ref={ref}
        width={600}
        height={200}
        onPointerDown={iniciar}
        onPointerMove={mover}
        onPointerUp={terminar}
        onPointerLeave={terminar}
        aria-label="Espaço para assinatura"
      />
      <div className="assinatura-rodape">
        <small>{vazio ? "Assine com o dedo ou o mouse" : "Assinatura registrada"}</small>
        <button type="button" className="btn btn-leve" onClick={limpar}>
          Limpar
        </button>
      </div>
    </div>
  );
}
