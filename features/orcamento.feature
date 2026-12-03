# language: pt
Funcionalidade: Montagem de orçamento
  Como prestador de serviços da Elitech
  Quero montar orçamentos detalhados, separando material e mão de obra
  Para apresentar ao cliente um valor claro e poder dar desconto quando quiser

  Contexto:
    Dado que o catálogo contém os itens:
      | categoria | grupo      | nome                    | unidade | material | mão de obra |
      | seguranca | Câmeras    | Câmera IP bullet 2MP    | un      | 200,00   | 80,00       |
      | seguranca | Cabeamento | Cabo de rede UTP Cat5e  | m       | 3,50     | 4,00        |
      | seguranca | Cabeamento | Cabo coaxial            | m       | 5,00     | 4,00        |
      | seguranca | Conectores | Conector RJ45           | un      | 2,50     | 3,00        |
      | software  | Sites      | Landing page            | vb      | 0,00     | 1200,00     |
    E que existe o cliente "Restaurante Sabor da Praia" com base legal "execucao_contrato"

  Cenário: Instalação de CFTV em um restaurante
    Quando crio um orçamento de "seguranca" para "Restaurante Sabor da Praia"
    E adiciono 4 de "Câmera IP bullet 2MP"
    E adiciono 60 de "Cabo de rede UTP Cat5e"
    E adiciono 8 de "Conector RJ45"
    Então o orçamento deve ter 3 itens
    E o subtotal de material deve ser R$ 1.030,00
    E o subtotal de mão de obra deve ser R$ 584,00
    E o total deve ser R$ 1.614,00

  Cenário: Trocar o cabo de rede por coaxial
    Dado um orçamento de "seguranca" com 60 de "Cabo de rede UTP Cat5e"
    Quando adiciono 0 de "Cabo de rede UTP Cat5e"
    E adiciono 60 de "Cabo coaxial"
    Então o orçamento deve ter 1 itens
    E o total deve ser R$ 540,00

  Cenário: Desconto percentual
    Dado um orçamento de "seguranca" com 4 de "Câmera IP bullet 2MP"
    Quando aplico desconto de 10%
    Então o desconto deve ser R$ 112,00
    E o total deve ser R$ 1.008,00

  Cenário: Desconto em valor fixo
    Dado um orçamento de "seguranca" com 4 de "Câmera IP bullet 2MP"
    Quando aplico desconto de R$ 100,00
    Então o total deve ser R$ 1.020,00

  Cenário: Desconto maior que o subtotal é recusado
    Dado um orçamento de "seguranca" com 4 de "Câmera IP bullet 2MP"
    Quando aplico desconto de R$ 5.000,00
    Então devo ver o erro "DESCONTO_MAIOR_QUE_TOTAL"
    E o total deve ser R$ 1.120,00

  Cenário: Alterar o preço só neste orçamento
    Dado um orçamento de "seguranca" com 1 de "Câmera IP bullet 2MP"
    Quando altero o preço de material de "Câmera IP bullet 2MP" para R$ 250,00 neste orçamento
    Então o total deve ser R$ 330,00
    E o preço de material de "Câmera IP bullet 2MP" no catálogo continua R$ 200,00

  Cenário: Garantia diferente para cada tipo de serviço
    Dado um orçamento de "seguranca,software" com 1 de "Landing page"
    Quando defino a garantia de "seguranca" em 180 dias
    Então a garantia de "seguranca" deve ser 180 dias
    E a garantia de "software" deve ser 30 dias

  Cenário: Orçamento sem itens não pode ser enviado
    Dado um orçamento de "seguranca" sem itens
    Quando envio o orçamento
    Então devo ver o erro "ORCAMENTO_VAZIO"

  Cenário: Orçamento aprovado não pode mais ser alterado
    Dado um orçamento de "seguranca" com 4 de "Câmera IP bullet 2MP"
    E o orçamento foi aprovado
    Quando adiciono 10 de "Conector RJ45"
    Então devo ver o erro "ORCAMENTO_BLOQUEADO"
