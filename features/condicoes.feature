# language: pt
Funcionalidade: Entrada, parcelas e desconto definidos por mim
  Como dono da Elitech
  Quero definir a entrada padrão dos orçamentos e ajustá-la em cada um
  E ver o desconto e a entrada mudarem o valor enquanto digito

  Contexto:
    Dado que o catálogo contém os itens:
      | categoria | grupo   | nome   | unidade | material | mão de obra |
      | seguranca | Câmeras | Câmera | un      | 200,00   | 50,00       |
    E que existe o cliente "Padaria Central" com base legal "execucao_contrato"

  Cenário: Orçamento novo usa a entrada e as parcelas que eu defini
    Dado que defini como padrão entrada de 30% e 3 parcelas
    Quando crio um orçamento de "seguranca" para "Padaria Central"
    Então o orçamento deve ter entrada de 30% e 3 parcelas

  Cenário: Sem padrão definido, vale 50% de entrada
    Quando crio um orçamento de "seguranca" para "Padaria Central"
    Então o orçamento deve ter entrada de 50% e 1 parcelas

  Cenário: Entrada padrão acima de 100% é recusada
    Quando tento definir como padrão entrada de 120% e 1 parcelas
    Então devo ver o erro "CONDICOES_INVALIDAS"

  Cenário: Ajustar a entrada de um orçamento específico
    Quando crio um orçamento de "seguranca" para "Padaria Central"
    E adiciono 4 de "Câmera"
    E defino a entrada deste orçamento em 40%
    Então a entrada deve ser R$ 400,00 e o restante R$ 600,00

  Esquema do Cenário: Desconto digitado entra na prévia na hora
    Quando crio um orçamento de "seguranca" para "Padaria Central"
    E adiciono 4 de "Câmera"
    E aplico desconto de <salvo>%
    E digito <digitado> no campo de desconto
    Então o total da prévia com desconto deve ser <total>

    Exemplos:
      | salvo | digitado | total       |
      | 0     | 10       | R$ 900,00   |
      | 5     | 25       | R$ 750,00   |
      | 5     | 150      | R$ 950,00   |

  Cenário: Entrada digitada entra na prévia na hora
    Então com a entrada salva em 50% e 35 digitado, a prévia usa 35%
    E com a entrada salva em 50% e 130 digitado, a prévia continua 50%

  Cenário: Entrada em reais fica fixa mesmo se o total mudar
    Quando crio um orçamento de "seguranca" para "Padaria Central"
    E adiciono 4 de "Câmera"
    E defino a entrada deste orçamento em R$ 500,00
    Então a entrada deve ser R$ 500,00 e o restante R$ 500,00
    Quando adiciono 8 de "Câmera"
    Então a entrada deve ser R$ 500,00 e o restante R$ 1.500,00

  Cenário: Entrada em reais maior que o total é recusada
    Quando crio um orçamento de "seguranca" para "Padaria Central"
    E adiciono 4 de "Câmera"
    E tento definir a entrada deste orçamento em R$ 1.500,00
    Então devo ver o erro "ENTRADA_MAIOR_QUE_TOTAL"

  Cenário: Voltar para entrada em percentual
    Quando crio um orçamento de "seguranca" para "Padaria Central"
    E adiciono 4 de "Câmera"
    E defino a entrada deste orçamento em R$ 500,00
    E defino a entrada deste orçamento em 20%
    Então a entrada deve ser R$ 200,00 e o restante R$ 800,00

  Cenário: Mudar só as parcelas não mexe na entrada
    Quando crio um orçamento de "seguranca" para "Padaria Central"
    E adiciono 4 de "Câmera"
    E defino a entrada deste orçamento em R$ 500,00
    E defino as parcelas deste orçamento em 5
    Então a entrada deve ser R$ 500,00 e o restante R$ 500,00
    E o PDF e o contrato devem descrever a entrada como "R$ 500,00"
