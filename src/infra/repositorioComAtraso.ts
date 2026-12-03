import type { Repositorio, Repositorios } from "../application/portas";

const esperar = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * Envolve repositórios para responder com atraso, como um banco remoto.
 * Uso: testes e desenvolvimento (VITE_SIMULAR_ATRASO_MS), para pegar problemas de concorrência
 * que não aparecem com o localStorage (instantâneo).
 */
export function comAtraso(repos: Repositorios, ms: number): Repositorios {
  const envolver = <T extends { id: string }>(r: Repositorio<T>): Repositorio<T> => ({
    obter: async (id) => {
      const v = await r.obter(id);
      await esperar(ms);
      return v ? structuredClone(v) : v;
    },
    listar: async () => {
      const v = await r.listar();
      await esperar(ms);
      return structuredClone(v);
    },
    salvar: async (e) => {
      await esperar(ms);
      await r.salvar(structuredClone(e));
    },
    remover: async (id) => {
      await esperar(ms);
      await r.remover(id);
    },
  });
  return Object.fromEntries(
    Object.entries(repos).map(([k, r]) => [k, envolver(r as Repositorio<{ id: string }>)]),
  ) as unknown as Repositorios;
}
