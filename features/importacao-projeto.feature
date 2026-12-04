# language: pt
Funcionalidade: Importar a Lista para orçamento do Elitech Projetos
  Como dono do sistema
  Quero montar o orçamento a partir do arquivo exportado pelo Elitech Projetos
  Para não digitar de novo os itens do levantamento e só definir os preços

  Contexto:
    Dado que o catálogo contém os itens:
      | categoria  | grupo           | nome                 | unidade | material  | mão de obra |
      | seguranca  | CFTV · Câmeras  | Câmera IP bullet 2MP | un      | R$ 220,00 | R$ 80,00    |
      | rede       | Cabeamento      | Cabo UTP Cat6        | m       | R$ 4,00   | R$ 3,00     |
    E que existe a empresa cliente "Padaria Boa" com CNPJ "11.222.333/0001-81"

  Cenário: Cliente reconhecido pelo CNPJ e itens do catálogo com preço
    Dado uma lista do projeto "PRJ-2026-0007" versão 1 para o CNPJ "11222333000181" com os itens:
      | tipo        | descricao            | fabricante | codigo | unidade | quantidade |
      | equipamento | Câmera IP bullet 2MP |            |        | un      | 4          |
      | material    | Cabo UTP Cat6        |            |        | metros  | 120        |
    Quando importo a lista do projeto
    Então o orçamento importado deve ser do cliente "Padaria Boa"
    E o orçamento deve ter 2 itens
    E o subtotal de material deve ser R$ 1.360,00
    E o orçamento deve indicar o projeto "PRJ-2026-0007" versão 1

  Cenário: Item que não existe no catálogo é criado sem preço no tipo de serviço escolhido
    Dado uma lista do projeto "PRJ-2026-0008" versão 1 para o CNPJ "11222333000181" com os itens:
      | tipo        | descricao     | fabricante | codigo     | unidade | quantidade |
      | equipamento | Switch PoE 8p | TP-Link    | TL-SG1210P | pç      | 1          |
      | equipamento | Switch PoE 8p | TP-Link    | TL-SG1210P | un      | 1          |
    Quando importo a lista do projeto colocando os itens novos em "rede"
    Então o catálogo deve ter o item "Switch PoE 8p (TP-Link TL-SG1210P)" em "rede" com preço R$ 0,00
    E o orçamento deve ter 1 itens
    E a quantidade de "Switch PoE 8p (TP-Link TL-SG1210P)" no orçamento deve ser 2

  Cenário: Importar outra vez reaproveita o item criado e não duplica o catálogo
    Dado uma lista do projeto "PRJ-2026-0009" versão 1 para o CNPJ "11222333000181" com os itens:
      | tipo     | descricao      | fabricante | codigo | unidade | quantidade |
      | material | Caixa hermética |           |        | un      | 3          |
    E que a lista do projeto já foi importada
    E uma lista do projeto "PRJ-2026-0009" versão 2 para o CNPJ "11222333000181" com os itens:
      | tipo     | descricao      | fabricante | codigo | unidade | quantidade |
      | material | Caixa hermética |           |        | un      | 5          |
    Quando importo a lista do projeto
    Então o catálogo deve ter 1 item com o nome "Caixa hermética"

  Cenário: A mesma versão do projeto não vira dois orçamentos
    Dado uma lista do projeto "PRJ-2026-0010" versão 1 para o CNPJ "11222333000181" com os itens:
      | tipo        | descricao            | fabricante | codigo | unidade | quantidade |
      | equipamento | Câmera IP bullet 2MP |            |        | un      | 2          |
    E que a lista do projeto já foi importada
    Quando importo a lista do projeto
    Então devo ver o erro "PROJETO_JA_IMPORTADO"

  Cenário: Cliente sem CNPJ nem vínculo precisa ser escolhido
    Dado uma lista do projeto "PRJ-2026-0011" versão 1 sem CNPJ com os itens:
      | tipo        | descricao            | fabricante | codigo | unidade | quantidade |
      | equipamento | Câmera IP bullet 2MP |            |        | un      | 1          |
    Quando importo a lista do projeto
    Então devo ver o erro "CLIENTE_DO_PROJETO"

  Cenário: Cliente reconhecido pelo vínculo com o orçamento
    Dado que existe o cliente "Maria Souza" com base legal "execucao_contrato"
    E uma lista do projeto "PRJ-2026-0012" versão 1 vinculada a "Maria Souza" com os itens:
      | tipo        | descricao            | fabricante | codigo | unidade | quantidade |
      | equipamento | Câmera IP bullet 2MP |            |        | un      | 1          |
    Quando importo a lista do projeto
    Então o orçamento importado deve ser do cliente "Maria Souza"

  Cenário: Arquivo que não é lista do projeto é recusado
    Quando importo o arquivo "{\"versao\":1,\"dados\":{}}"
    Então devo ver o erro "LISTA_PROJETO_INVALIDA"
