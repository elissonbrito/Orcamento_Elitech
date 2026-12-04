# Elitech · Orçamentos e contratos

Sistema web para montar orçamentos por tipo de serviço, gerar PDF no papel timbrado da Elitech, converter o orçamento aprovado em contrato, coletar a assinatura e só então liberar o pagamento.

## Como rodar
```bash
npm install
npm run dev        # abre o sistema (Supabase se o .env existir; senão, navegador)
npm test           # 61 cenários BDD (Gherkin em português)
npm run build      # gera a pasta dist/ (publicável em GitHub Pages ou VM Oracle)
npm run pdf:amostra  # gera PDFs de exemplo em ./amostras
VITE_SIMULAR_ATRASO_MS=400 npm run dev  # (dev) simula a demora do banco na nuvem para testar
```

## Fluxo
Cliente → Novo orçamento (tipos de serviço e itens) → Desconto/condições/garantia → PDF → Cliente aprova → Gerar contrato → Assinatura → Pagamentos.

## Arquitetura (clean code)
```
src/
  domain/        regras puras: orçamento, desconto, contrato, pagamento, cliente (LGPD). Sem React nem banco.
  application/   casos de uso (servicos.ts) e portas (interfaces de repositório).
  infra/         repositórios (localStorage/memória e Supabase) e autenticação.
  data/          catálogo padrão (preços de referência).
  pdf/           papel timbrado, orçamento e contrato em PDF (jsPDF).
  ui/            telas React; só falam com application/.
features/        BDD: *.feature (Gherkin pt-BR) + steps. Rodam sobre o domínio, sem navegador.
supabase/        schema.sql com RLS e travas de integridade.
docs/            LGPD.md e identidade-visual.md.
```
Regra de dependência: `ui → application → domain`; `infra → application/domain`. O domínio não importa nada de fora.

## Supabase (nuvem + login)
Com `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` no `.env` o sistema usa o Supabase e exige login; sem eles, roda no modo local (localStorage).
1. `supabase/schema.sql` no SQL Editor (pode rodar de novo sem perder dados).
2. Usuário criado em Authentication → Users (com "Auto Confirm"); cadastro público desligado em Authentication → Sign In / Providers.
   Todo usuário precisa de um papel na tabela `perfis` (`dono` ou `cliente`); sem papel, não acessa nada.
   O script já transforma em `dono` quem tem dados; para um dono novo:
   `insert into public.perfis (usuario_id, papel) select id, 'dono' from auth.users where email = '...';`
3. Use só a chave **publishable/anon** no `.env`. Nunca a `service_role`/`secret`.
4. Dados antigos do navegador: tela "Empresa" → "Enviar para a nuvem". Backups JSON também podem ser restaurados lá.

## Segurança no banco
- Chave de cada registro é `(owner_id, id)`: dados de donos diferentes nunca se misturam.
- Cliente (papel `cliente`) só **lê** os próprios orçamentos e contratos; não grava nada.
- Contrato só vira "assinado" pela função `assinar_contrato()`, que confere conteúdo e hash e grava o
  carimbo do servidor (data/hora, usuário, IP, hash SHA-256). O app não consegue escrever o carimbo
  nem alterar/apagar contrato assinado. Contrato restaurado de backup entra **sem** carimbo.

## Importar do Elitech Projetos
Em **Novo orçamento → Ou importe do Elitech Projetos**, escolha o arquivo **Lista para orçamento (JSON)** exportado no projeto
(formato `elitech.lista-orcamento`, versão 1). Os dois sistemas continuam independentes: a troca é só por arquivo.
- **Cliente:** reconhecido pelo vínculo (`idNoOrcamento`) e depois pelo CNPJ. Se não for encontrado, você escolhe na lista (o arquivo não traz contato nem endereço, então nenhum cliente é criado sozinho).
- **Itens:** procurados no catálogo pelo nome. Os que não existem são **criados no catálogo com preço R$ 0**, no tipo de serviço que você escolher, no grupo "Do projeto · …". Itens repetidos na lista são somados. Ao importar de novo, os itens já criados são reaproveitados.
- **Unidades** em texto livre (pç, metros, horas…) são convertidas. Uma unidade desconhecida entra como "un" e aparece um aviso na prévia.
- O orçamento guarda o projeto, a versão e o código do documento (`origemProjeto`), e as observações (que saem no PDF) citam o projeto e o escopo. Use o número do orçamento para registrar a aprovação no Elitech Projetos.
- A **mesma versão** do documento não vira dois orçamentos, a não ser que o anterior tenha sido recusado.

## Consulta de CNPJ
No cadastro de cliente PJ e na tela "Empresa", o botão **Buscar dados** preenche razão social, endereço e telefone pela BrasilAPI (gratuita, sem chave). No cliente, só preenche campos vazios; na empresa, substitui os valores de exemplo.

## Pendências / decisões em aberto
- Substituir os **preços de referência** pelos da Tabela de Serviços e Valores 2026 (tela "Catálogo e preços").
- Preencher os dados reais da empresa (tela "Empresa"); hoje são placeholders.
- Revisão jurídica do modelo de contrato e da política de privacidade.
- Assinatura remota por link (cliente assina no próprio celular) depende do Supabase.
