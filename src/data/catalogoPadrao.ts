import type { Categoria, ItemCatalogo, Unidade } from "../domain/catalogo";
import { reaisParaCentavos } from "../domain/dinheiro";

/**
 * ATENÇÃO: os preços abaixo são VALORES DE REFERÊNCIA para o sistema já nascer utilizável.
 * Substitua pelos valores da "Tabela de Serviços e Valores" da Elitech na tela Catálogo.
 */

const OBS_EQUIPAMENTO = "equipamentos seguem a garantia do fabricante";

export const CATEGORIAS_PADRAO: Categoria[] = [
  { id: "seguranca", nome: "Segurança eletrônica", descricao: "CFTV, alarmes, portões e controle de acesso", garantiaDiasPadrao: 90, garantiaObservacao: OBS_EQUIPAMENTO, ordem: 1 },
  { id: "rede", nome: "Infraestrutura de rede", descricao: "Cabeamento, Wi-Fi, racks e switches", garantiaDiasPadrao: 90, garantiaObservacao: OBS_EQUIPAMENTO, ordem: 2 },
  { id: "automacao", nome: "Automação", descricao: "Iluminação, tomadas e cenas inteligentes", garantiaDiasPadrao: 90, garantiaObservacao: OBS_EQUIPAMENTO, ordem: 3 },
  { id: "software", nome: "Software e sites", descricao: "Sistemas sob medida, sites, lojas e apps", garantiaDiasPadrao: 30, garantiaObservacao: "correção de falhas do escopo entregue", ordem: 4 },
  { id: "dados", nome: "Dados e dashboards", descricao: "BI, ETL, modelagem e painéis", garantiaDiasPadrao: 30, garantiaObservacao: "correção de falhas do escopo entregue", ordem: 5 },
  { id: "computadores", nome: "Computadores e suporte", descricao: "Montagem, formatação, manutenção e servidores", garantiaDiasPadrao: 90, garantiaObservacao: OBS_EQUIPAMENTO, ordem: 6 },
  { id: "recorrencia", nome: "Recorrência e manutenção", descricao: "Planos mensais de suporte e manutenção", garantiaDiasPadrao: 0, garantiaObservacao: "vigente durante o contrato mensal", ordem: 7 },
];

const slug = (t: string) =>
  t
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");

/** [grupo, nome, unidade, material (R$), mão de obra (R$)] */
type Linha = [string, string, Unidade, number, number];

const montar = (categoriaId: string, linhas: Linha[]): ItemCatalogo[] =>
  linhas.map(([grupo, nome, unidade, material, maoDeObra]) => ({
    id: `${categoriaId}-${slug(nome)}`,
    categoriaId,
    grupo,
    nome,
    unidade,
    precoMaterial: reaisParaCentavos(material),
    precoMaoDeObra: reaisParaCentavos(maoDeObra),
    ativo: true,
  }));

const seguranca: Linha[] = [
  ["CFTV · Câmeras", "Câmera IP bullet 2MP", "un", 220, 80],
  ["CFTV · Câmeras", "Câmera IP dome 2MP", "un", 200, 80],
  ["CFTV · Câmeras", "Câmera HD analógica bullet 2MP", "un", 150, 70],
  ["CFTV · Câmeras", "Câmera Wi-Fi interna", "un", 180, 50],
  ["CFTV · Gravação", "NVR 4 canais (câmeras IP)", "un", 450, 150],
  ["CFTV · Gravação", "NVR 8 canais (câmeras IP)", "un", 650, 150],
  ["CFTV · Gravação", "DVR 8 canais (multi HD)", "un", 480, 120],
  ["CFTV · Gravação", "HD 1TB para gravação", "un", 380, 40],
  ["CFTV · Gravação", "HD 2TB para gravação", "un", 520, 40],
  ["CFTV · Gravação", "HD 4TB para gravação", "un", 850, 40],
  ["CFTV · Cabeamento", "Cabo de rede UTP Cat5e", "m", 3.5, 4],
  ["CFTV · Cabeamento", "Cabo de rede UTP Cat6", "m", 5.5, 4],
  ["CFTV · Cabeamento", "Cabo coaxial com alimentação (bipolar)", "m", 5, 4],
  ["CFTV · Cabeamento", "Eletroduto / canaleta", "m", 6, 8],
  ["CFTV · Conectores e acessórios", "Conector RJ45", "un", 2.5, 3],
  ["CFTV · Conectores e acessórios", "Conector balun (par)", "par", 18, 6],
  ["CFTV · Conectores e acessórios", "Conector P4 / borne de alimentação", "un", 4, 2],
  ["CFTV · Conectores e acessórios", "Caixa de passagem / proteção da câmera", "un", 25, 10],
  ["CFTV · Energia", "Fonte 12V 2A", "un", 35, 10],
  ["CFTV · Energia", "Fonte colmeia 12V 10A", "un", 90, 20],
  ["CFTV · Energia", "Switch PoE 8 portas", "un", 380, 60],
  ["CFTV · Energia", "Injetor PoE", "un", 45, 10],
  ["Alarmes", "Central de alarme", "un", 280, 150],
  ["Alarmes", "Sensor infravermelho passivo", "un", 75, 60],
  ["Alarmes", "Sensor magnético de abertura", "un", 40, 40],
  ["Alarmes", "Sirene", "un", 45, 30],
  ["Portões e acesso", "Motor para portão deslizante", "un", 1450, 600],
  ["Portões e acesso", "Motor para portão basculante", "un", 1250, 550],
  ["Portões e acesso", "Controle remoto", "un", 60, 0],
  ["Portões e acesso", "Fechadura eletroímã com botoeira", "un", 210, 120],
  ["Portões e acesso", "Leitor biométrico / facial", "un", 480, 150],
  ["Serviços", "Visita técnica (isenta)", "vb", 0, 0],
  ["Serviços", "Configuração de acesso remoto pelo celular", "vb", 0, 100],
  ["Serviços", "Configuração e testes do gravador", "vb", 0, 200],
  ["Serviços", "Treinamento de uso", "vb", 0, 80],
  ["Serviços", "Manutenção corretiva (por hora)", "h", 0, 90],
];

const rede: Linha[] = [
  ["Cabeamento", "Ponto de rede completo (cabo, tomada e certificação)", "ponto", 85, 120],
  ["Cabeamento", "Cabo de rede UTP Cat6", "m", 5.5, 4],
  ["Cabeamento", "Conector RJ45", "un", 2.5, 3],
  ["Cabeamento", "Eletroduto / canaleta", "m", 6, 8],
  ["Equipamentos", "Roteador Wi-Fi", "un", 280, 80],
  ["Equipamentos", "Access point (teto)", "un", 420, 120],
  ["Equipamentos", "Switch 8 portas gigabit", "un", 160, 40],
  ["Equipamentos", "Switch 24 portas gigabit", "un", 650, 100],
  ["Equipamentos", "Rack de parede 8U", "un", 480, 200],
  ["Equipamentos", "Patch panel 24 portas", "un", 220, 120],
  ["Serviços", "Configuração de rede (VLAN, DHCP, firewall)", "h", 0, 120],
  ["Serviços", "Mapeamento e otimização do Wi-Fi", "vb", 0, 250],
  ["Serviços", "Visita técnica (isenta)", "vb", 0, 0],
];

const automacao: Linha[] = [
  ["Iluminação", "Interruptor inteligente Wi-Fi", "un", 95, 50],
  ["Iluminação", "Lâmpada inteligente", "un", 45, 10],
  ["Tomadas", "Tomada inteligente", "un", 60, 25],
  ["Central", "Central de automação / hub", "un", 350, 120],
  ["Serviços", "Programação de cenas e rotinas", "h", 0, 110],
  ["Serviços", "Integração com Alexa / Google Home", "vb", 0, 150],
  ["Serviços", "Visita técnica (isenta)", "vb", 0, 0],
];

const software: Linha[] = [
  ["Planejamento", "Levantamento de requisitos", "h", 0, 120],
  ["Planejamento", "Prototipação de telas (UI/UX)", "h", 0, 130],
  ["Sites", "Landing page", "vb", 0, 1200],
  ["Sites", "Site institucional (até 5 páginas)", "vb", 0, 2500],
  ["Sites", "Loja virtual", "vb", 0, 5500],
  ["Sistemas", "Sistema web sob medida (por hora de desenvolvimento)", "h", 0, 140],
  ["Sistemas", "Aplicativo mobile (por hora de desenvolvimento)", "h", 0, 150],
  ["Sistemas", "Integração com API de terceiros", "h", 0, 140],
  ["Infra do projeto", "Hospedagem e domínio (1 ano)", "vb", 280, 80],
  ["Infra do projeto", "Publicação e configuração (deploy)", "vb", 0, 300],
  ["Evolução", "Manutenção evolutiva (por hora)", "h", 0, 120],
];

const dados: Linha[] = [
  ["Diagnóstico", "Levantamento e modelagem de dados", "h", 0, 130],
  ["Dashboards", "Dashboard em Power BI (até 5 visuais)", "vb", 0, 1500],
  ["Dashboards", "Dashboard adicional / página extra", "vb", 0, 600],
  ["Engenharia", "ETL e automação de planilhas", "h", 0, 140],
  ["Engenharia", "Banco de dados (modelagem e implantação)", "h", 0, 140],
  ["Treinamento", "Treinamento da equipe em BI", "h", 0, 120],
];

const computadores: Linha[] = [
  ["Manutenção", "Formatação com backup e instalação de programas", "un", 0, 150],
  ["Manutenção", "Limpeza interna e troca de pasta térmica", "un", 15, 100],
  ["Manutenção", "Remoção de vírus e otimização", "un", 0, 120],
  ["Manutenção", "Diagnóstico de defeito", "un", 0, 80],
  ["Upgrades", "SSD 480GB", "un", 230, 50],
  ["Upgrades", "Memória RAM 8GB", "un", 190, 40],
  ["Montagem", "Montagem de PC (mão de obra e testes)", "un", 0, 250],
  ["Montagem", "Licença Windows OEM", "un", 450, 0],
  ["Servidores", "Instalação de servidor / NAS doméstico", "vb", 0, 400],
  ["Servidores", "Configuração de backup automático", "vb", 0, 200],
  ["Serviços", "Visita técnica (isenta)", "vb", 0, 0],
  ["Serviços", "Suporte técnico (por hora)", "h", 0, 90],
];

const recorrencia: Linha[] = [
  ["Planos mensais", "Plano mensal de manutenção preventiva de CFTV", "mês", 0, 150],
  ["Planos mensais", "Plano mensal de suporte técnico de TI", "mês", 0, 350],
  ["Planos mensais", "Monitoramento e backup de servidor", "mês", 0, 200],
  ["Planos mensais", "Hospedagem e manutenção de site", "mês", 0, 120],
  ["Planos mensais", "Suporte contínuo de dashboards", "mês", 0, 300],
];

export const ITENS_PADRAO: ItemCatalogo[] = [
  ...montar("seguranca", seguranca),
  ...montar("rede", rede),
  ...montar("automacao", automacao),
  ...montar("software", software),
  ...montar("dados", dados),
  ...montar("computadores", computadores),
  ...montar("recorrencia", recorrencia),
];
