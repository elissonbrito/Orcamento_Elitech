# language: pt
Funcionalidade: Proteção de dados dos clientes (LGPD)
  Como controladora dos dados dos clientes
  Quero registrar a base legal, atender pedidos dos titulares e guardar só o necessário
  Para cumprir a Lei Geral de Proteção de Dados

  Cenário: Cadastro exige a base legal do tratamento
    Quando tento cadastrar o cliente "Maria Souza" sem base legal
    Então devo ver o erro "CLIENTE_BASE_LEGAL"

  Cenário: Cadastro registra finalidade e data do consentimento
    Quando cadastro o cliente "Maria Souza" com base legal "consentimento"
    Então o cliente "Maria Souza" deve ter a base legal "consentimento" e finalidade registrada

  Cenário: Documento inválido é recusado
    Quando tento cadastrar o cliente "Maria Souza" com documento "111.111.111-11"
    Então devo ver o erro "CLIENTE_DOCUMENTO"

  Cenário: Documento é mascarado em listas e logs
    Então o documento "529.982.247-25" aparece como "***.982.***-**"

  Cenário: Titular pede cópia dos seus dados
    Dado que o catálogo contém os itens:
      | categoria | grupo   | nome                 | unidade | material | mão de obra |
      | seguranca | Câmeras | Câmera IP bullet 2MP | un      | 200,00   | 80,00       |
    E que existe o cliente "Maria Souza" com base legal "execucao_contrato"
    E um orçamento de "seguranca" com 2 de "Câmera IP bullet 2MP"
    Quando exporto os dados de "Maria Souza"
    Então a exportação contém o cadastro e 1 orçamentos

  Cenário: Titular pede eliminação e não há contrato
    Dado que existe o cliente "Maria Souza" com documento "529.982.247-25" e base legal "execucao_contrato"
    Quando anonimizo o cliente "Maria Souza"
    Então os dados pessoais do cliente foram removidos

  Cenário: Eliminação é bloqueada durante a retenção legal do contrato
    Dado que o catálogo contém os itens:
      | categoria | grupo   | nome                 | unidade | material | mão de obra |
      | seguranca | Câmeras | Câmera IP bullet 2MP | un      | 200,00   | 80,00       |
    E que existe o cliente "Maria Souza" com documento "529.982.247-25" e base legal "execucao_contrato"
    E um orçamento de "seguranca" com 2 de "Câmera IP bullet 2MP"
    E que o orçamento foi aprovado
    E que gero o contrato
    E que o cliente assina o contrato
    Quando anonimizo o cliente "Maria Souza"
    Então devo ver o erro "ANONIMIZACAO_BLOQUEADA_RETENCAO"

  Cenário: Eliminação liberada quando o prazo de retenção termina
    Dado que o catálogo contém os itens:
      | categoria | grupo   | nome                 | unidade | material | mão de obra |
      | seguranca | Câmeras | Câmera IP bullet 2MP | un      | 200,00   | 80,00       |
    E que existe o cliente "Maria Souza" com documento "529.982.247-25" e base legal "execucao_contrato"
    E um orçamento de "seguranca" com 2 de "Câmera IP bullet 2MP"
    E que o orçamento foi aprovado
    E que gero o contrato
    E que o cliente assina o contrato
    E que se passaram 6 anos
    Quando anonimizo o cliente "Maria Souza"
    Então os dados pessoais do cliente foram removidos

  Cenário: Trilha de auditoria não guarda dados pessoais
    Dado que existe o cliente "Maria Souza" com documento "529.982.247-25" e base legal "execucao_contrato"
    Então a auditoria não contém "Maria Souza" nem "529.982.247-25"
