# language: pt
Funcionalidade: Contrato e liberação de pagamento
  Como prestador de serviços da Elitech
  Quero que o cliente assine um contrato com tudo que foi orçado
  Para só então receber o pagamento e iniciar o serviço

  Contexto:
    Dado que o catálogo contém os itens:
      | categoria | grupo   | nome                 | unidade | material | mão de obra |
      | seguranca | Câmeras | Câmera IP bullet 2MP | un      | 200,00   | 80,00       |
    E que existe o cliente "Restaurante Sabor da Praia" com documento "529.982.247-25" e base legal "execucao_contrato"
    E um orçamento de "seguranca" com 4 de "Câmera IP bullet 2MP"

  Cenário: Contrato só nasce de orçamento aprovado
    Quando gero o contrato
    Então devo ver o erro "CONTRATO_SEM_APROVACAO"

  Cenário: Contrato reúne todos os itens do orçamento
    Dado que o orçamento foi aprovado
    Quando gero o contrato
    Então o contrato deve ter 1 itens
    E o valor do contrato deve ser R$ 1.120,00
    E o contrato deve conter a cláusula "DA PROTEÇÃO DE DADOS PESSOAIS (LGPD)"
    E o orçamento deve estar "contratado"

  Cenário: Pagamento é bloqueado antes da assinatura
    Dado que o orçamento foi aprovado
    E que gero o contrato
    Quando registro um pagamento de R$ 560,00
    Então devo ver o erro "PAGAMENTO_SEM_CONTRATO_ASSINADO"

  Cenário: Assinatura exige aceite dos termos
    Dado que o orçamento foi aprovado
    E que gero o contrato
    Quando o cliente assina sem aceitar os termos
    Então devo ver o erro "ASSINATURA_SEM_ACEITE"

  Cenário: Pagamento liberado depois da assinatura
    Dado que o orçamento foi aprovado
    E que gero o contrato
    E que o cliente assina o contrato
    Quando registro um pagamento de R$ 560,00
    Então a situação do pagamento deve ser "parcial"
    E o valor restante deve ser R$ 560,00

  Cenário: Pagamentos somam até quitar o contrato
    Dado que o orçamento foi aprovado
    E que gero o contrato
    E que o cliente assina o contrato
    E que registro um pagamento de R$ 560,00
    Quando registro um pagamento de R$ 560,00
    Então a situação do pagamento deve ser "quitado"

  Cenário: Pagamento acima do valor do contrato é recusado
    Dado que o orçamento foi aprovado
    E que gero o contrato
    E que o cliente assina o contrato
    Quando registro um pagamento de R$ 2.000,00
    Então devo ver o erro "PAGAMENTO_EXCEDE_TOTAL"

  Cenário: Contrato alterado depois de gerado não pode ser assinado
    Dado que o orçamento foi aprovado
    E que gero o contrato
    E que o conteúdo do contrato é adulterado
    Quando o cliente assina o contrato
    Então devo ver o erro "CONTRATO_ADULTERADO"

  Cenário: Contrato não pode ser assinado duas vezes
    Dado que o orçamento foi aprovado
    E que gero o contrato
    E que o cliente assina o contrato
    Quando o cliente assina o contrato
    Então devo ver o erro "CONTRATO_JA_ASSINADO"
