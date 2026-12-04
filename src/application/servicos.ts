import { ErroDeDominio } from "../domain/erros";
import { validarDocumento } from "../domain/documento";
import type { Categoria, ItemCatalogo } from "../domain/catalogo";
import {
  anonimizarCliente,
  criarCliente,
  type Cliente,
  type DadosNovoCliente,
} from "../domain/cliente";
import {
  assinarContrato,
  gerarContrato,
  registrarPagamento,
  situacaoPagamento,
  totalPago,
  type Contrato,
  type DadosAssinatura,
  type Pagamento,
} from "../domain/contrato";
import { EMPRESA_PADRAO, type Empresa } from "../domain/empresa";
import {
  alterarPrecoDoItem,
  calcularTotais,
  definirCategorias,
  definirCondicoes,
  definirDesconto,
  definirGarantia,
  definirQuantidade,
  editarTextos,
  mudarStatus,
  novoOrcamento,
  validarCondicoes,
  type CondicoesPagamento,
  type Desconto,
  type Orcamento,
} from "../domain/orcamento";
import type { EventoAuditoria } from "../domain/auditoria";
import {
  analisarItens,
  encontrarClienteDaLista,
  lerListaProjeto,
  observacoesDaLista,
  origemDaLista,
  quantidadesPorItem,
} from "../domain/importacaoProjeto";
import type { Dependencias } from "./portas";
import { criarFila } from "./fila";
import { CATEGORIAS_PADRAO, ITENS_PADRAO } from "../data/catalogoPadrao";

/** Composition root dos casos de uso. Cada método é um caso de uso (orquestra repositórios + domínio). */
export function criarServicos(dep: Dependencias) {
  const { repos, relogio, gerarId } = dep;
  const emFila = criarFila();
  /** Alterações (e leituras) do mesmo orçamento acontecem uma de cada vez. */
  const noOrcamento = <T>(id: string, tarefa: () => Promise<T>) => emFila(`orcamento:${id}`, tarefa);
  const noContrato = <T>(id: string, tarefa: () => Promise<T>) => emFila(`contrato:${id}`, tarefa);

  const auditar = async (
    acao: string,
    entidade: EventoAuditoria["entidade"],
    entidadeId: string,
    detalhe?: string,
  ) => repos.auditoria.salvar({ id: gerarId(), quando: relogio().toISOString(), acao, entidade, entidadeId, detalhe });

  const exigir = <T>(valor: T | undefined, codigo: string, mensagem: string): T => {
    if (valor === undefined) throw new ErroDeDominio(codigo, mensagem);
    return valor;
  };

  const proximoNumero = async (prefixo: string, existentes: number) =>
    `${prefixo}-${relogio().getFullYear()}-${String(existentes + 1).padStart(4, "0")}`;

  // ---------- empresa ----------
  const empresa = {
    async obter(): Promise<Empresa> {
      return (await repos.empresa.obter("empresa")) ?? EMPRESA_PADRAO;
    },
    async salvar(e: Empresa) {
      if (e.condicoesPadrao) validarCondicoes(e.condicoesPadrao);
      await repos.empresa.salvar(e);
      await auditar("empresa.atualizada", "empresa", "empresa");
    },
  };

  // ---------- catálogo ----------
  const catalogo = {
    async carregarPadraoSeVazio() {
      if ((await repos.categorias.listar()).length > 0) return;
      for (const c of CATEGORIAS_PADRAO) await repos.categorias.salvar(c);
      for (const i of ITENS_PADRAO) await repos.itensCatalogo.salvar(i);
    },
    async categorias(): Promise<Categoria[]> {
      return (await repos.categorias.listar()).sort((a, b) => a.ordem - b.ordem);
    },
    async itens(categoriaId?: string): Promise<ItemCatalogo[]> {
      const todos = await repos.itensCatalogo.listar();
      return todos.filter((i) => i.ativo && (!categoriaId || i.categoriaId === categoriaId));
    },
    async todosOsItens(): Promise<ItemCatalogo[]> {
      return repos.itensCatalogo.listar();
    },
    async salvarItem(item: ItemCatalogo) {
      if (item.precoMaterial < 0 || item.precoMaoDeObra < 0)
        throw new ErroDeDominio("PRECO_INVALIDO", "O preço não pode ser negativo.");
      await repos.itensCatalogo.salvar(item);
      await auditar("catalogo.item_salvo", "catalogo", item.id);
    },
    async salvarCategoria(categoria: Categoria) {
      await repos.categorias.salvar(categoria);
      await auditar("catalogo.categoria_salva", "catalogo", categoria.id);
    },
    novoId: gerarId,
  };

  // ---------- clientes (LGPD) ----------
  const clientes = {
    async cadastrar(dados: DadosNovoCliente): Promise<Cliente> {
      const cliente = criarCliente(dados, gerarId(), relogio());
      await repos.clientes.salvar(cliente);
      await auditar("cliente.cadastrado", "cliente", cliente.id, `base_legal=${cliente.consentimento.baseLegal}`);
      return cliente;
    },
    async atualizar(cliente: Cliente) {
      if (cliente.documento && !validarDocumento(cliente.documento, cliente.tipo))
        throw new ErroDeDominio("CLIENTE_DOCUMENTO", `${cliente.tipo === "PF" ? "CPF" : "CNPJ"} inválido.`);
      if (!cliente.nome.trim()) throw new ErroDeDominio("CLIENTE_NOME", "Informe o nome do cliente.");
      await repos.clientes.salvar(cliente);
      await auditar("cliente.atualizado", "cliente", cliente.id);
    },
    async listar(): Promise<Cliente[]> {
      return (await repos.clientes.listar()).sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
    },
    async obter(id: string) {
      return repos.clientes.obter(id);
    },
    /** Direito de acesso/portabilidade (art. 18, II e V): tudo que a Elitech guarda sobre o titular. */
    async exportarDados(clienteId: string) {
      const cliente = exigir(await repos.clientes.obter(clienteId), "CLIENTE_NAO_ENCONTRADO", "Cliente não encontrado.");
      const orcamentos = (await repos.orcamentos.listar()).filter((o) => o.clienteId === clienteId);
      const contratos = (await repos.contratos.listar()).filter((c) => c.clienteId === clienteId);
      const ids = new Set(contratos.map((c) => c.id));
      const pagamentos = (await repos.pagamentos.listar()).filter((p) => ids.has(p.contratoId));
      await auditar("cliente.dados_exportados", "cliente", clienteId);
      return { geradoEm: relogio().toISOString(), cliente, orcamentos, contratos, pagamentos };
    },
    /** Direito de eliminação (art. 18, VI) — bloqueado enquanto houver contrato dentro do prazo de retenção legal. */
    async anonimizar(clienteId: string) {
      const cliente = exigir(await repos.clientes.obter(clienteId), "CLIENTE_NAO_ENCONTRADO", "Cliente não encontrado.");
      const cfg = await empresa.obter();
      const limite = relogio();
      limite.setFullYear(limite.getFullYear() - cfg.retencaoContratosAnos);
      const emRetencao = (await repos.contratos.listar()).some(
        (c) =>
          c.clienteId === clienteId &&
          c.status === "assinado" &&
          c.assinatura !== undefined &&
          new Date(c.assinatura.assinadoEm) > limite,
      );
      if (emRetencao)
        throw new ErroDeDominio(
          "ANONIMIZACAO_BLOQUEADA_RETENCAO",
          `Há contrato assinado dentro do prazo de retenção de ${cfg.retencaoContratosAnos} anos (obrigação legal e defesa em disputas). Os dados serão eliminados quando o prazo terminar.`,
        );
      await repos.clientes.salvar(anonimizarCliente(cliente, relogio()));
      await auditar("cliente.anonimizado", "cliente", clienteId);
    },
  };

  // ---------- orçamentos ----------
  const salvarOrcamento = async (o: Orcamento, acao: string) => {
    await repos.orcamentos.salvar(o);
    await auditar(acao, "orcamento", o.id, `numero=${o.numero}`);
    return o;
  };

  const obterOrcamento = async (id: string) =>
    exigir(await repos.orcamentos.obter(id), "ORCAMENTO_NAO_ENCONTRADO", "Orçamento não encontrado.");

  const orcamentos = {
    async criar(p: { clienteId: string; titulo: string; categoriasIds: string[] }): Promise<Orcamento> {
      exigir(await repos.clientes.obter(p.clienteId), "CLIENTE_NAO_ENCONTRADO", "Cliente não encontrado.");
      const todas = await catalogo.categorias();
      const categorias = todas.filter((c) => p.categoriasIds.includes(c.id));
      if (categorias.length === 0)
        throw new ErroDeDominio("ORCAMENTO_SEM_CATEGORIA", "Escolha ao menos um tipo de serviço.");
      const numero = await proximoNumero("ORC", (await repos.orcamentos.listar()).length);
      const { condicoesPadrao } = await empresa.obter();
      const o = novoOrcamento({ id: gerarId(), numero, clienteId: p.clienteId, titulo: p.titulo, categorias, condicoes: condicoesPadrao }, relogio());
      return salvarOrcamento(o, "orcamento.criado");
    },
    obter: (id: string) => noOrcamento(id, () => obterOrcamento(id)),
    async listar(): Promise<Orcamento[]> {
      return (await repos.orcamentos.listar()).sort((a, b) => b.criadoEm.localeCompare(a.criadoEm));
    },
    async definirCategorias(id: string, categoriasIds: string[]) {
      return noOrcamento(id, async () => {
        const categorias = (await catalogo.categorias()).filter((c) => categoriasIds.includes(c.id));
        return salvarOrcamento(definirCategorias(await obterOrcamento(id), categorias, relogio()), "orcamento.editado");
      });
    },
    async definirQuantidade(id: string, itemId: string, quantidade: number) {
      return noOrcamento(id, async () => {
        const item = exigir(await repos.itensCatalogo.obter(itemId), "ITEM_NAO_ENCONTRADO", "Item não encontrado no catálogo.");
        return salvarOrcamento(definirQuantidade(await obterOrcamento(id), item, quantidade, relogio()), "orcamento.editado");
      });
    },
    async alterarPreco(id: string, itemId: string, precos: { material?: number; maoDeObra?: number }) {
      return noOrcamento(id, async () => {
        return salvarOrcamento(
          alterarPrecoDoItem(await obterOrcamento(id), itemId, precos, relogio()),
          "orcamento.editado",
        );
      });
    },
    async definirDesconto(id: string, desconto: Desconto) {
      return noOrcamento(id, async () => {
        return salvarOrcamento(definirDesconto(await obterOrcamento(id), desconto, relogio()), "orcamento.desconto");
      });
    },
    async definirGarantia(id: string, categoriaId: string, dias: number) {
      return noOrcamento(id, async () => {
        return salvarOrcamento(definirGarantia(await obterOrcamento(id), categoriaId, dias, relogio()), "orcamento.editado");
      });
    },
    /** Altera só os campos informados; os demais continuam como estão salvos. */
    async definirCondicoes(id: string, mudancas: Partial<CondicoesPagamento>) {
      return noOrcamento(id, async () => {
        const o = await obterOrcamento(id);
        return salvarOrcamento(definirCondicoes(o, { ...o.condicoes, ...mudancas }, relogio()), "orcamento.editado");
      });
    },
    async editarTextos(id: string, textos: { titulo?: string; observacoes?: string }) {
      return noOrcamento(id, async () => {
        return salvarOrcamento(editarTextos(await obterOrcamento(id), textos, relogio()), "orcamento.editado");
      });
    },
    async enviar(id: string) {
      return noOrcamento(id, async () => {
        return salvarOrcamento(mudarStatus(await obterOrcamento(id), "enviado", relogio()), "orcamento.enviado");
      });
    },
    async aprovar(id: string) {
      return noOrcamento(id, async () => {
        return salvarOrcamento(mudarStatus(await obterOrcamento(id), "aprovado", relogio()), "orcamento.aprovado");
      });
    },
    async recusar(id: string) {
      return noOrcamento(id, async () => {
        return salvarOrcamento(mudarStatus(await obterOrcamento(id), "recusado", relogio()), "orcamento.recusado");
      });
    },
    async reabrir(id: string) {
      return noOrcamento(id, async () => {
        return salvarOrcamento(mudarStatus(await obterOrcamento(id), "rascunho", relogio()), "orcamento.reaberto");
      });
    },
    totais: (o: Orcamento) => calcularTotais(o.itens, o.desconto),

    /**
     * Prévia da importação da Lista para orçamento (Elitech Projetos): não grava nada.
     * Mostra o cliente reconhecido, os itens que já estão no catálogo e os que serão criados.
     */
    async analisarListaProjeto(json: string, categoriaNovosId?: string) {
      const lista = lerListaProjeto(json);
      const categorias = await catalogo.categorias();
      if (categorias.length === 0) throw new ErroDeDominio("CATALOGO_VAZIO", "Cadastre ao menos um tipo de serviço no catálogo.");
      const categoriaNovos = categorias.find((c) => c.id === categoriaNovosId) ?? categorias[0];
      const itens = analisarItens(lista, await repos.itensCatalogo.listar(), categoriaNovos);
      const cliente = encontrarClienteDaLista(lista, await repos.clientes.listar());
      const jaImportado = (await repos.orcamentos.listar()).find(
        (o) => o.origemProjeto?.hash === lista.documento.hash && o.status !== "recusado",
      );
      return { lista, cliente, categoriaNovos, categorias, itens, jaImportado };
    },

    /**
     * Cria um orçamento (rascunho) com os itens da lista. Itens que não existem no catálogo são
     * criados nele com preço R$ 0, para o preço ser preenchido no editor.
     * A mesma versão do documento não é importada duas vezes (a não ser que o orçamento anterior tenha sido recusado).
     */
    async importarDoProjeto(json: string, p: { clienteId?: string; categoriaNovosId?: string; titulo?: string }): Promise<Orcamento> {
      const a = await orcamentos.analisarListaProjeto(json, p.categoriaNovosId);
      if (a.jaImportado)
        throw new ErroDeDominio(
          "PROJETO_JA_IMPORTADO",
          `Esta versão do projeto ${a.lista.projeto.numero} já virou o orçamento ${a.jaImportado.numero}. Abra esse orçamento ou gere uma nova versão no Elitech Projetos.`,
        );
      const clienteId = p.clienteId || a.cliente?.id;
      if (!clienteId)
        throw new ErroDeDominio("CLIENTE_DO_PROJETO", `Cliente “${a.lista.cliente.nome}” não encontrado no orçamento. Escolha o cliente ou cadastre-o antes.`);
      const cliente = exigir(await repos.clientes.obter(clienteId), "CLIENTE_NAO_ENCONTRADO", "Cliente não encontrado.");
      if (cliente.anonimizadoEm) throw new ErroDeDominio("CLIENTE_ANONIMIZADO", "Este cliente foi anonimizado e não pode receber orçamentos.");

      for (const i of a.itens) {
        if (i.novo) await repos.itensCatalogo.salvar(i.novo);
        else if (i.catalogo && !i.catalogo.ativo) await repos.itensCatalogo.salvar({ ...i.catalogo, ativo: true });
      }
      const novos = new Set(a.itens.filter((i) => i.novo).map((i) => i.novo!.id)).size;
      if (novos > 0) await auditar("catalogo.itens_do_projeto", "catalogo", a.categoriaNovos.id, `projeto=${a.lista.projeto.numero} novos=${novos}`);

      const quantidades = quantidadesPorItem(a.itens);
      const usadas = new Set([...quantidades.values()].map((q) => q.item.categoriaId));
      const categorias = a.categorias.filter((c) => usadas.has(c.id));
      const numero = await proximoNumero("ORC", (await repos.orcamentos.listar()).length);
      const { condicoesPadrao } = await empresa.obter();
      const titulo = p.titulo?.trim() || a.lista.projeto.titulo || `Projeto ${a.lista.projeto.numero}`;
      const agora = relogio();
      let o = novoOrcamento({ id: gerarId(), numero, clienteId, titulo, categorias, condicoes: condicoesPadrao }, agora);
      for (const { item, quantidade } of quantidades.values()) o = definirQuantidade(o, item, quantidade, agora);
      o = { ...o, observacoes: observacoesDaLista(a.lista), origemProjeto: origemDaLista(a.lista) };
      await repos.orcamentos.salvar(o);
      await auditar("orcamento.importado_do_projeto", "orcamento", o.id, `numero=${o.numero} projeto=${a.lista.projeto.numero} versao=${a.lista.documento.versao}`);
      return o;
    },
  };

  // ---------- contratos e pagamentos ----------
  const obterContrato = async (id: string) =>
    exigir(await repos.contratos.obter(id), "CONTRATO_NAO_ENCONTRADO", "Contrato não encontrado.");

  const contratos = {
    /** Gera o contrato a partir do orçamento aprovado e "trava" o orçamento (status contratado). */
    gerarDoOrcamento: (orcamentoId: string): Promise<Contrato> => noOrcamento(orcamentoId, async () => {
      const orcamento = await obterOrcamento(orcamentoId);
      const cliente = exigir(await repos.clientes.obter(orcamento.clienteId), "CLIENTE_NAO_ENCONTRADO", "Cliente não encontrado.");
      const numero = await proximoNumero("CTR", (await repos.contratos.listar()).length);
      const contrato = await gerarContrato(
        { id: gerarId(), numero, orcamento, cliente, empresa: await empresa.obter() },
        relogio(),
      );
      await repos.contratos.salvar(contrato);
      await repos.orcamentos.salvar({ ...mudarStatus(orcamento, "contratado", relogio()), contratoId: contrato.id });
      await auditar("contrato.gerado", "contrato", contrato.id, `numero=${contrato.numero}`);
      return contrato;
    }),
    obter: obterContrato,
    async listar(): Promise<Contrato[]> {
      return (await repos.contratos.listar()).sort((a, b) => b.geradoEm.localeCompare(a.geradoEm));
    },
    assinar: (id: string, dados: DadosAssinatura): Promise<Contrato> => noContrato(id, async () => {
      const assinado = await assinarContrato(await obterContrato(id), dados, relogio());
      await repos.contratos.salvar(assinado);
      await auditar("contrato.assinado", "contrato", id, `metodo=${dados.metodo}`);
      return (await repos.contratos.obter(id)) ?? assinado; // relê para trazer o carimbo do servidor
    }),
    async pagamentos(contratoId: string): Promise<Pagamento[]> {
      return (await repos.pagamentos.listar())
        .filter((p) => p.contratoId === contratoId)
        .sort((a, b) => a.registradoEm.localeCompare(b.registradoEm));
    },
    registrarPagamento: (contratoId: string, p: { valor: number; forma: string; observacao?: string }) => noContrato(contratoId, async () => {
      const contrato = await obterContrato(contratoId);
      const existentes = await contratos.pagamentos(contratoId);
      const pagamento = registrarPagamento(contrato, existentes, { id: gerarId(), ...p }, relogio());
      await repos.pagamentos.salvar(pagamento);
      await auditar("pagamento.registrado", "pagamento", pagamento.id, `contrato=${contrato.numero}`);
      return pagamento;
    }),
    async resumoFinanceiro(contratoId: string) {
      const contrato = await obterContrato(contratoId);
      const pagamentos = await contratos.pagamentos(contratoId);
      const pago = totalPago(pagamentos);
      return {
        situacao: situacaoPagamento(contrato, pagamentos),
        pago,
        restante: contrato.totais.total - pago,
        pagamentos,
      };
    },
  };

  const auditoria = {
    async listar(): Promise<EventoAuditoria[]> {
      return (await repos.auditoria.listar()).sort((a, b) => b.quando.localeCompare(a.quando));
    },
  };

  return { empresa, catalogo, clientes, orcamentos, contratos, auditoria };
}

export type Servicos = ReturnType<typeof criarServicos>;
