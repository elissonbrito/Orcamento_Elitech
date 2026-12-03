# LGPD no sistema de orçamentos da Elitech

> Este documento descreve o que o sistema já faz. Não substitui revisão jurídica: confirme os textos e prazos com um advogado e com o contador.

## Dados tratados e finalidade
| Dado | Onde aparece | Finalidade | Base legal (art. 7º) |
|---|---|---|---|
| Nome, telefone, e-mail, endereço do serviço | Cadastro, orçamento, contrato | Elaborar proposta, executar e cobrar o serviço | V — contrato e procedimentos preliminares |
| CPF/CNPJ | Cadastro (opcional) e contrato | Identificar a parte no contrato | V — contrato |
| Assinatura desenhada, data/hora, código de integridade, navegador | Contrato assinado | Prova da assinatura eletrônica | V e IX (exercício regular de direitos) |

A base legal e a finalidade são **obrigatórias no cadastro** do cliente e ficam registradas com data e canal.

## Minimização
- Documento é opcional até a geração do contrato e aparece **mascarado** nas listas (`***.982.***-**`).
- O PDF do orçamento **não traz CPF/CNPJ**; só o contrato traz.
- A trilha de auditoria guarda ações e números (ex.: `ORC-2026-0001`), **nunca** nome, documento ou contato.
- O IP do signatário não é coletado no navegador (será registrado no servidor, quando houver Supabase/Edge Function).

## Direitos do titular (art. 18) já implementados
- **Acesso e portabilidade:** botão "Exportar dados" gera um JSON com cadastro, orçamentos, contratos e pagamentos.
- **Eliminação:** botão "Eliminar dados" anonimiza o cadastro (nome, documento, contato, endereço).
  Fica **bloqueado** enquanto houver contrato assinado dentro do prazo de retenção (padrão 5 anos, configurável em "Empresa").
- **Correção:** edição do cadastro.

## Retenção
Contratos assinados e pagamentos ficam pelo prazo configurado para cumprir obrigações legais/fiscais e defender-se em disputas. Depois disso, o pedido de eliminação é atendido. Confirme o prazo com seu contador.

## Consulta de CNPJ (dados abertos)
- O botão "Buscar dados" envia **somente o CNPJ** para a BrasilAPI (dados públicos da Receita Federal). CPF e demais dados do cliente nunca saem do sistema por esse caminho.
- Os dados retornados são públicos, mas, no caso de MEI, podem conter o nome da pessoa: trate-os como dado pessoal no cadastro.

## Segurança
- Contrato guarda um hash SHA-256 do conteúdo; a assinatura só é aceita se o texto for idêntico ao gerado. Contrato assinado não pode ser alterado.
- Supabase (quando ligado): RLS em todas as tabelas, contrato assinado imutável e pagamento bloqueado por trigger no banco.
- Backup manual (JSON) disponível na tela "Empresa".

## Limitações atuais (resolver antes de usar com clientes reais)
1. Com o Supabase ligado, os dados ficam no banco (login + RLS, região a confirmar no painel). No modo local (`localStorage`) ficam sem criptografia no navegador. Depois de migrar, apague a cópia local na tela "Empresa".
2. A assinatura é "eletrônica simples": vale entre as partes, mas não tem a força de uma assinatura qualificada (ICP-Brasil/gov.br). Para valores altos, considere um provedor como gov.br ou Clicksign.
3. Falta publicar uma **Política de Privacidade** no site da Elitech e indicar o contato do encarregado (o e-mail de privacidade já entra no contrato).
4. Manter um registro das operações de tratamento (ROPA) e avaliar a necessidade de RIPD se passar a tratar imagens em escala.
5. Instalações de CFTV: o **cliente** é o controlador das imagens e deve sinalizar as áreas monitoradas (a cláusula LGPD do contrato já prevê isso). Oriente-o no ato da entrega.
