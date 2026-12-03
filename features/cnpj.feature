# language: pt
Funcionalidade: Preencher dados pelo CNPJ (dados abertos da Receita)
  Como quem cadastra clientes e a própria empresa
  Quero digitar o CNPJ e trazer razão social, endereço e contato
  Para não digitar tudo à mão nem errar os dados do contrato

  Cenário: Dados da Receita chegam formatados
    Dado que a Receita responde para o CNPJ "33.000.167/0001-01" com a empresa "PETROLEO BRASILEIRO S A PETROBRAS"
    Quando consulto o CNPJ "33.000.167/0001-01"
    Então a razão social deve ser "PETROLEO BRASILEIRO S A PETROBRAS"
    E o endereço deve ser "Avenida Republica do Chile, 65, Centro, Rio de Janeiro/RJ, CEP 20031-170"
    E a cidade deve ser "Rio de Janeiro/RJ"
    E o telefone deve ser "(21) 2166-0000"
    E a empresa deve constar como ativa

  Cenário: CNPJ inválido não é enviado para a internet
    Quando consulto o CNPJ "11.111.111/1111-11"
    Então devo ver o erro "CNPJ_INVALIDO"
    E nenhuma consulta deve ter sido feita na internet

  Cenário: CNPJ que não existe na Receita
    Dado que a Receita não conhece o CNPJ "11.222.333/0001-81"
    Quando consulto o CNPJ "11.222.333/0001-81"
    Então devo ver o erro "CNPJ_NAO_ENCONTRADO"

  Cenário: Serviço fora do ar
    Dado que o serviço de CNPJ está fora do ar
    Quando consulto o CNPJ "11.222.333/0001-81"
    Então devo ver o erro "CNPJ_INDISPONIVEL"
