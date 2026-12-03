# language: pt
Funcionalidade: Envio dos dados do navegador para a nuvem e restauração de backup
  Como dono do sistema
  Quero levar os dados antigos para o Supabase sem perder nem duplicar nada
  Para continuar trabalhando com segurança

  Cenário: Todos os registros são copiados para o destino
    Dado que a origem tem 2 clientes, 1 contrato assinado com 1 pagamento e 1 evento de auditoria
    Quando copio os dados da origem para um destino vazio
    Então o destino deve ter 2 clientes, 1 contrato, 1 pagamento e 1 evento de auditoria

  Cenário: Copiar de novo não duplica registros
    Dado que a origem tem 2 clientes, 1 contrato assinado com 1 pagamento e 1 evento de auditoria
    Quando copio os dados da origem para um destino vazio
    E copio os dados da origem para o mesmo destino outra vez
    Então o destino deve ter 2 clientes, 1 contrato, 1 pagamento e 1 evento de auditoria

  Cenário: Contrato já assinado no destino não é sobrescrito
    Dado que o destino tem o contrato "k1" assinado com valor 1000
    E que a origem tem o contrato "k1" assinado com valor 5
    Quando copio os dados da origem para o destino
    Então o contrato "k1" no destino deve continuar com valor 1000
