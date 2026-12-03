# language: pt
Funcionalidade: Valor do orçamento atualizado enquanto digito
  Como quem monta o orçamento
  Quero ver o total mudar a cada número digitado
  Para negociar com o cliente sem esperar salvar

  Contexto:
    Dado o item de catálogo "cam" "Câmera" com material R$ 200,00 e mão de obra R$ 100,00
    E o item de catálogo "dvr" "DVR" com material R$ 500,00 e mão de obra R$ 50,00
    E o orçamento em edição tem 2 "cam"

  Cenário: Sem nada digitado, vale o que está salvo
    Então o total da prévia deve ser R$ 600,00

  Cenário: Mudar a quantidade atualiza o total na hora
    Quando digito a quantidade 5 em "cam"
    Então o total da prévia deve ser R$ 1.500,00

  Cenário: Item novo entra na prévia com o preço do catálogo
    Quando digito a quantidade 1 em "dvr"
    Então o total da prévia deve ser R$ 1.150,00

  Cenário: Quantidade zero tira o item da prévia
    Quando digito a quantidade 0 em "cam"
    Então o total da prévia deve ser R$ 0,00

  Cenário: Preço digitado vale só para a prévia daquele item
    Quando digito o preço de material R$ 250,00 em "cam"
    Então o total da prévia deve ser R$ 700,00

  Cenário: Simulação de entrada e parcelas
    Então com entrada de 30% e 2 parcelas, um total de R$ 1.000,00 fica entrada R$ 300,00 e parcelas de R$ 350,00
