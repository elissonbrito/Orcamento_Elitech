import { createContext, useCallback, useContext, useEffect, useReducer, useRef, useState, type ReactNode } from "react";
import { ErroDeDominio } from "../domain/erros";

export type Aviso = { tipo: "ok" | "erro"; texto: string };

const AvisoContext = createContext<(a: Aviso) => void>(() => undefined);
export const useAviso = () => useContext(AvisoContext);

export function ProvedorAvisos({ children }: { children: ReactNode }) {
  const [aviso, setAviso] = useState<Aviso | null>(null);
  useEffect(() => {
    if (!aviso) return;
    const t = setTimeout(() => setAviso(null), 4500);
    return () => clearTimeout(t);
  }, [aviso]);
  return (
    <AvisoContext.Provider value={setAviso}>
      {children}
      {aviso && (
        <div className={`aviso aviso-${aviso.tipo}`} role="status" onClick={() => setAviso(null)}>
          {aviso.texto}
        </div>
      )}
    </AvisoContext.Provider>
  );
}

/** Executa um caso de uso mostrando o resultado (ou a mensagem de regra de negócio) ao usuário. */
export function useExecutar() {
  const avisar = useAviso();
  return useCallback(
    async <T,>(acao: () => Promise<T>, sucesso?: string): Promise<T | undefined> => {
      try {
        const r = await acao();
        if (sucesso) avisar({ tipo: "ok", texto: sucesso });
        return r;
      } catch (e) {
        avisar({ tipo: "erro", texto: e instanceof ErroDeDominio ? e.message : "Algo deu errado. Tente novamente." });
        if (!(e instanceof ErroDeDominio)) console.error(e);
        return undefined;
      }
    },
    [avisar],
  );
}

/** Carrega dados assíncronos e permite recarregar depois de uma alteração. */
export function useCarregar<T>(carregar: () => Promise<T>, deps: unknown[]) {
  const [dados, setDados] = useState<T>();
  const [versao, proximaVersao] = useReducer((n: number) => n + 1, 0);
  const aguardando = useRef<(() => void)[]>([]);
  const liberar = () => {
    const fila = aguardando.current;
    aguardando.current = [];
    fila.forEach((f) => f());
  };
  useEffect(() => {
    let ativo = true;
    carregar()
      .then((d) => ativo && setDados(d))
      .catch((e) => {
        console.error(e);
        if (ativo) liberar(); // falhou: não haverá dados novos, libera quem espera
      });
    return () => {
      ativo = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, versao]);
  // Libera quem esperava o recarregamento só depois que a tela já mostra os dados novos.
  useEffect(liberar, [dados]);
  /** Recarrega e resolve quando os dados novos já estiverem na tela. */
  const recarregar = useCallback(
    () =>
      new Promise<void>((resolver) => {
        aguardando.current.push(resolver);
        proximaVersao();
      }),
    [],
  );
  return { dados, recarregar };
}

/** Navegação por hash (#/rota) — funciona em qualquer hospedagem estática. */
export function useRota(): [string, (r: string) => void] {
  const ler = () => window.location.hash.replace(/^#/, "") || "/";
  const [rota, setRota] = useState(ler);
  useEffect(() => {
    const aoMudar = () => setRota(ler());
    window.addEventListener("hashchange", aoMudar);
    return () => window.removeEventListener("hashchange", aoMudar);
  }, []);
  return [rota, (r) => (window.location.hash = r)];
}

export function baixar(conteudo: ArrayBuffer | string, nome: string, tipo: string) {
  const url = URL.createObjectURL(new Blob([conteudo], { type: tipo }));
  const a = document.createElement("a");
  a.href = url;
  a.download = nome;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
