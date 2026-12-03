# language: pt
Funcionalidade: Alterações rápidas no orçamento não se perdem
  Como quem monta o orçamento com o banco na nuvem (cada gravação demora)
  Quero que todas as alterações feitas em sequência rápida fiquem salvas
  Para que os valores não "voltem" sozinhos

  Cenário: Duas quantidades alteradas quase ao mesmo tempo ficam salvas
    Dado que o banco demora 30 ms para responder
    E que o catálogo da nuvem tem "Câmera" a R$ 300,00 e "DVR" a R$ 550,00
    E um orçamento na nuvem
    Quando altero ao mesmo tempo a quantidade de "Câmera" para 4 e de "DVR" para 1
    Então o orçamento salvo na nuvem deve ter 2 itens
    E o total salvo na nuvem deve ser R$ 1.750,00

  Cenário: Quantidade, preço, desconto e entrada em sequência rápida ficam salvos
    Dado que o banco demora 30 ms para responder
    E que o catálogo da nuvem tem "Câmera" a R$ 300,00 e "DVR" a R$ 550,00
    E um orçamento na nuvem
    Quando faço sem esperar: quantidade de "Câmera" 4, desconto 10%, entrada 30% e quantidade de "DVR" 1
    Então o orçamento salvo na nuvem deve ter 2 itens
    E o total salvo na nuvem deve ser R$ 1.575,00
    E a entrada salva na nuvem deve ser 30%
