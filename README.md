# Elitech · Orçamentos e contratos

Sistema web para montar orçamentos por tipo de serviço, gerar PDF no papel timbrado da Elitech, converter o orçamento aprovado em contrato, coletar a assinatura e só então liberar o pagamento.

## Como rodar
```bash
npm install
npm run dev        # abre o sistema (Supabase se o .env existir; senão, navegador)
npm test           # 54 cenários BDD (Gherkin em português)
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
3. Use só a chave **publishable/anon** no `.env`. Nunca a `service_role`/`secret`.
4. Dados antigos do navegador: tela "Empresa" → "Enviar para a nuvem". Backups JSON também podem ser restaurados lá.

## Consulta de CNPJ
No cadastro de cliente PJ e na tela "Empresa", o botão **Buscar dados** preenche razão social, endereço e telefone pela BrasilAPI (gratuita, sem chave). No cliente, só preenche campos vazios; na empresa, substitui os valores de exemplo.

## Pendências / decisões em aberto
- Substituir os **preços de referência** pelos da Tabela de Serviços e Valores 2026 (tela "Catálogo e preços").
- Preencher os dados reais da empresa (tela "Empresa"); hoje são placeholders.
- Revisão jurídica do modelo de contrato e da política de privacidade.
- Assinatura remota por link (cliente assina no próprio celular) depende do Supabase.
