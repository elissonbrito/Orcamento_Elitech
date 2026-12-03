// Gera PDFs de amostra (orçamento e contrato) para conferir o papel timbrado: npm run pdf:amostra
import { mkdirSync, writeFileSync } from "node:fs";
import { criarServicos } from "../src/application/servicos";
import { ArmazenamentoEmMemoria, criarRepositorios } from "../src/infra/repositorioArmazenamento";
import { gerarPdfOrcamento } from "../src/pdf/orcamentoPdf";
import { gerarPdfContrato } from "../src/pdf/contratoPdf";
import { reaisParaCentavos } from "../src/domain/dinheiro";

let n = 0;
const servicos = criarServicos({
  repos: criarRepositorios(new ArmazenamentoEmMemoria()),
  relogio: () => new Date(),
  gerarId: () => `id-${++n}`,
});

await servicos.catalogo.carregarPadraoSeVazio();
const cliente = await servicos.clientes.cadastrar({
  tipo: "PJ",
  nome: "Restaurante Sabor da Praia Ltda",
  documento: "11.222.333/0001-81",
  telefone: "(21) 90000-0000",
  email: "cliente@exemplo.com.br",
  endereco: "Av. Exemplo, 100 — Centro, Maricá/RJ",
  baseLegal: "execucao_contrato",
});

const itens = await servicos.catalogo.todosOsItens();
const achar = (nome: string) => itens.find((i) => i.nome === nome)!;

const o = await servicos.orcamentos.criar({
  clienteId: cliente.id,
  titulo: "Instalação de CFTV IP com 8 câmeras e rede dedicada",
  categoriasIds: ["seguranca", "recorrencia"],
});
for (const [nome, qtd] of [
  ["Câmera IP bullet 2MP", 6],
  ["Câmera IP dome 2MP", 2],
  ["NVR 8 canais (câmeras IP)", 1],
  ["HD 2TB para gravação", 1],
  ["Cabo de rede UTP Cat5e", 120],
  ["Conector RJ45", 16],
  ["Switch PoE 8 portas", 1],
  ["Caixa de passagem / proteção da câmera", 8],
  ["Configuração e testes do gravador", 1],
  ["Configuração de acesso remoto pelo celular", 1],
  ["Treinamento de uso", 1],
  ["Plano mensal de manutenção preventiva de CFTV", 6],
] as const) {
  await servicos.orcamentos.definirQuantidade(o.id, achar(nome).id, qtd);
}
await servicos.orcamentos.definirDesconto(o.id, { tipo: "valor", valor: reaisParaCentavos(200) });
await servicos.orcamentos.editarTextos(o.id, { observacoes: "Instalação em horário comercial, com combinação prévia para não interromper o atendimento." });

const empresa = await servicos.empresa.obter();
const atual = await servicos.orcamentos.obter(o.id);

mkdirSync("amostras", { recursive: true });
writeFileSync("amostras/orcamento-amostra.pdf", Buffer.from(gerarPdfOrcamento(atual, cliente, empresa)));

await servicos.orcamentos.aprovar(o.id);
const contrato = await servicos.contratos.gerarDoOrcamento(o.id);
writeFileSync("amostras/contrato-amostra.pdf", Buffer.from(gerarPdfContrato(contrato, empresa)));
console.log("PDFs de amostra gerados em ./amostras");
