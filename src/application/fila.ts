/**
 * Executa as tarefas de uma mesma chave (ex.: o id do orçamento) uma de cada vez, na ordem de chegada.
 *
 * Cada alteração do orçamento faz "ler → alterar → gravar". Com o banco na nuvem isso leva alguns
 * décimos de segundo; se duas alterações rodassem juntas, a segunda partiria da versão antiga e
 * apagaria a primeira. Em fila, cada uma parte do resultado da anterior.
 */
export function criarFila() {
  const ultimas = new Map<string, Promise<unknown>>();
  return function emFila<T>(chave: string, tarefa: () => Promise<T>): Promise<T> {
    const anterior = ultimas.get(chave) ?? Promise.resolve();
    const atual = anterior.catch(() => undefined).then(tarefa);
    const marcador = atual.catch(() => undefined);
    ultimas.set(chave, marcador);
    // limpa a referência quando ninguém mais estiver na fila desta chave
    marcador.then(() => {
      if (ultimas.get(chave) === marcador) ultimas.delete(chave);
    });
    return atual;
  };
}
