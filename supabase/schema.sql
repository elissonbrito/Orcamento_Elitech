-- Elitech Orçamentos · esquema do Supabase (rodar no SQL Editor do projeto)
-- Pode ser rodado de novo sem perder dados (tudo é "if not exists" / "drop ... if exists").
-- Também serve como MIGRAÇÃO da versão anterior: ajusta chaves, papéis e travas sem apagar nada.
--
-- Modelo: uma tabela por coleção, com o documento completo em `dados` (jsonb) + colunas para consulta/BI.
-- Segurança:
--   * Papéis em `perfis`: "dono" (você, acesso total aos próprios dados) e "cliente" (só lê o que é dele).
--     Usuário sem perfil não acessa nada.
--   * RLS ligado em tudo; a chave de cada registro é (owner_id, id), por dono.
--   * Contrato só passa a "assinado" pela função assinar_contrato(), que confere o conteúdo e grava
--     um carimbo do servidor (data/hora, usuário, IP e hash) que o navegador não consegue escrever.

create extension if not exists pgcrypto with schema extensions;

-- =====================================================================
-- 1) Tabelas de dados
-- =====================================================================
do $$
declare t text;
begin
  foreach t in array array['clientes','categorias','itens_catalogo','orcamentos','contratos','pagamentos','empresa','auditoria']
  loop
    execute format($f$
      create table if not exists public.%I (
        id            text not null,
        owner_id      uuid not null default auth.uid() references auth.users(id) on delete cascade,
        dados         jsonb not null,
        atualizado_em timestamptz not null default now(),
        constraint %I primary key (owner_id, id)
      )$f$, t, t || '_pkey');
    execute format('alter table public.%I enable row level security', t);
    execute format('create index if not exists %I on public.%I (owner_id)', t || '_owner_idx', t);

    -- Migração: versões antigas tinham "id" como chave única do banco inteiro.
    -- Agora a chave é por dono, para dois usuários poderem ter o mesmo id (ex.: catálogo padrão).
    if (select array_length(conkey, 1) from pg_constraint
        where conrelid = format('public.%I', t)::regclass and contype = 'p') = 1 then
      execute format('alter table public.%I drop constraint %I', t, t || '_pkey');
      execute format('alter table public.%I add constraint %I primary key (owner_id, id)', t, t || '_pkey');
    end if;
  end loop;
end $$;

-- Colunas geradas para consultas e dashboards (Power BI / SQL)
alter table public.orcamentos add column if not exists status text generated always as (dados->>'status') stored;
alter table public.orcamentos add column if not exists cliente_id text generated always as (dados->>'clienteId') stored;
alter table public.contratos  add column if not exists status text generated always as (dados->>'status') stored;
alter table public.contratos  add column if not exists cliente_id text generated always as (dados->>'clienteId') stored;
alter table public.pagamentos add column if not exists contrato_id text generated always as (dados->>'contratoId') stored;
-- O cast texto→timestamptz não é "immutable" para o Postgres; o app sempre grava ISO-8601 em UTC
-- (toISOString), então esta conversão é determinística e pode ser marcada como immutable.
create or replace function public.iso_para_timestamptz(t text) returns timestamptz
language sql immutable strict set search_path = pg_catalog as $$ select t::timestamptz $$;
alter table public.auditoria  add column if not exists quando timestamptz generated always as (public.iso_para_timestamptz(dados->>'quando')) stored;

-- Carimbo do servidor na assinatura. Só a função assinar_contrato() escreve aqui.
alter table public.contratos add column if not exists carimbo jsonb;

-- =====================================================================
-- 2) Papéis: dono e cliente
-- =====================================================================
create table if not exists public.perfis (
  usuario_id uuid primary key references auth.users(id) on delete cascade,
  papel      text not null check (papel in ('dono', 'cliente')),
  -- Só para clientes: de qual dono ele é cliente e qual é o id dele no cadastro de clientes.
  dono_id    uuid references auth.users(id) on delete cascade,
  cliente_id text,
  criado_em  timestamptz not null default now(),
  constraint perfis_coerentes check (
    (papel = 'dono'    and dono_id is null     and cliente_id is null) or
    (papel = 'cliente' and dono_id is not null and cliente_id is not null)
  )
);
alter table public.perfis enable row level security;
create unique index if not exists perfis_cliente_unico on public.perfis (dono_id, cliente_id) where papel = 'cliente';

-- Migração: quem já tem dados no sistema vira "dono" (senão perderia o acesso ao rodar este script).
insert into public.perfis (usuario_id, papel)
select distinct owner_id, 'dono' from (
  select owner_id from public.clientes  union select owner_id from public.orcamentos
  union select owner_id from public.contratos union select owner_id from public.empresa
  union select owner_id from public.categorias
) donos
on conflict (usuario_id) do nothing;

-- Funções usadas pelas regras de acesso. "security definer" para lerem `perfis` sem depender do RLS.
create or replace function public.eh_dono() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.perfis where usuario_id = auth.uid() and papel = 'dono')
$$;

create or replace function public.sou_cliente_de(p_dono uuid, p_cliente text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.perfis
    where usuario_id = auth.uid() and papel = 'cliente' and dono_id = p_dono and cliente_id = p_cliente
  )
$$;

create or replace function public.meu_papel() returns text
language sql stable security definer set search_path = public as $$
  select papel from public.perfis where usuario_id = auth.uid()
$$;

-- =====================================================================
-- 3) Regras de acesso (RLS)
-- =====================================================================

-- Dono: lê e grava só as próprias linhas, e só se for mesmo "dono".
do $$
declare t text;
begin
  foreach t in array array['clientes','categorias','itens_catalogo','orcamentos','contratos','pagamentos','empresa']
  loop
    execute format('drop policy if exists "dono_select" on public.%I', t);
    execute format('drop policy if exists "dono_insert" on public.%I', t);
    execute format('drop policy if exists "dono_update" on public.%I', t);
    execute format('drop policy if exists "dono_delete" on public.%I', t);
    execute format('create policy "dono_select" on public.%I for select to authenticated using (owner_id = (select auth.uid()) and (select public.eh_dono()))', t);
    execute format('create policy "dono_insert" on public.%I for insert to authenticated with check (owner_id = (select auth.uid()) and (select public.eh_dono()))', t);
    execute format('create policy "dono_update" on public.%I for update to authenticated using (owner_id = (select auth.uid()) and (select public.eh_dono())) with check (owner_id = (select auth.uid()) and (select public.eh_dono()))', t);
    execute format('create policy "dono_delete" on public.%I for delete to authenticated using (owner_id = (select auth.uid()) and (select public.eh_dono()))', t);
  end loop;
end $$;

-- Auditoria é "só acrescenta": sem update nem delete.
drop policy if exists "dono_select" on public.auditoria;
drop policy if exists "dono_insert" on public.auditoria;
create policy "dono_select" on public.auditoria for select to authenticated using (owner_id = (select auth.uid()) and (select public.eh_dono()));
create policy "dono_insert" on public.auditoria for insert to authenticated with check (owner_id = (select auth.uid()) and (select public.eh_dono()));

-- Cliente: só LÊ os próprios orçamentos e contratos. Não cria, não altera, não apaga.
-- (Aprovar e assinar acontecem por funções do banco, que conferem tudo.)
drop policy if exists "cliente_select" on public.orcamentos;
drop policy if exists "cliente_select" on public.contratos;
create policy "cliente_select" on public.orcamentos for select to authenticated using (public.sou_cliente_de(owner_id, cliente_id));
create policy "cliente_select" on public.contratos  for select to authenticated using (public.sou_cliente_de(owner_id, cliente_id));

-- Perfis: cada um vê só o próprio. Criar/alterar perfis só pelo painel do Supabase ou pelo servidor.
drop policy if exists "proprio_select" on public.perfis;
create policy "proprio_select" on public.perfis for select to authenticated using (usuario_id = (select auth.uid()));

-- =====================================================================
-- 4) Travas de integridade (defesa em profundidade)
-- =====================================================================

-- O navegador (papéis anon/authenticated da API) não consegue: assinar sem a função assinar_contrato(),
-- escrever o carimbo, nem alterar ou apagar contrato assinado.
create or replace function public.proteger_contrato() returns trigger
language plpgsql set search_path = public as $$
declare
  pela_api boolean := current_user in ('anon', 'authenticated');
begin
  if tg_op = 'INSERT' then
    if pela_api then new.carimbo := null; end if;   -- contrato restaurado de backup fica SEM carimbo
    return new;
  end if;

  if old.dados->>'status' = 'assinado' then
    raise exception 'Contrato assinado não pode ser alterado nem excluído.' using errcode = 'P0001';
  end if;
  if tg_op = 'DELETE' then return old; end if;

  if pela_api then
    new.carimbo := old.carimbo;
    if new.dados->>'status' = 'assinado' then
      raise exception 'A assinatura só pode ser registrada pela função de assinatura.' using errcode = 'P0001';
    end if;
  end if;
  return new;
end $$;

drop trigger if exists contratos_imutaveis on public.contratos;
drop trigger if exists contratos_protegidos on public.contratos;
drop function if exists public.bloquear_contrato_assinado();
create trigger contratos_protegidos before insert or update or delete on public.contratos
  for each row execute function public.proteger_contrato();

-- Pagamento só entra (ou muda) se o contrato do MESMO dono estiver assinado.
create or replace function public.exigir_contrato_assinado() returns trigger
language plpgsql set search_path = public as $$
begin
  if not exists (
    select 1 from public.contratos c
    where c.owner_id = new.owner_id and c.id = new.dados->>'contratoId' and c.dados->>'status' = 'assinado'
  ) then
    raise exception 'Pagamento só é liberado após a assinatura do contrato.' using errcode = 'P0001';
  end if;
  return new;
end $$;

drop trigger if exists pagamentos_exigem_assinatura on public.pagamentos;
create trigger pagamentos_exigem_assinatura before insert or update on public.pagamentos
  for each row execute function public.exigir_contrato_assinado();

-- Carimbo de atualização
create or replace function public.tocar_atualizado_em() returns trigger
language plpgsql set search_path = public as $$
begin new.atualizado_em = now(); return new; end $$;

do $$
declare t text;
begin
  foreach t in array array['clientes','categorias','itens_catalogo','orcamentos','contratos','pagamentos','empresa']
  loop
    execute format('drop trigger if exists %I on public.%I', t || '_tocar', t);
    execute format('create trigger %I before update on public.%I for each row execute function public.tocar_atualizado_em()', t || '_tocar', t);
  end loop;
end $$;

-- =====================================================================
-- 5) Assinatura de contrato (única forma de um contrato virar "assinado")
-- =====================================================================
-- Confere que: quem assina é o dono do contrato ou o cliente dele; o contrato aguarda assinatura;
-- nada do conteúdo mudou (só status e assinatura); o hash é o mesmo gerado com o contrato.
-- Grava o carimbo do servidor: data/hora do banco, usuário, papel, IP, navegador e hash SHA-256
-- do documento assinado. Devolve o carimbo.
create or replace function public.assinar_contrato(p_id text, p_dados jsonb) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare
  v_uid     uuid := auth.uid();
  v_atual   public.contratos%rowtype;
  v_papel   text;
  v_headers json := coalesce(nullif(current_setting('request.headers', true), ''), '{}')::json;
  v_carimbo jsonb;
begin
  if v_uid is null then
    raise exception 'É preciso estar logado para assinar.' using errcode = '42501';
  end if;

  -- Contrato do próprio dono, ou do cliente vinculado a este usuário.
  select c.* into v_atual from public.contratos c
  where c.id = p_id
    and ((c.owner_id = v_uid and public.eh_dono()) or public.sou_cliente_de(c.owner_id, c.cliente_id))
  for update;
  if not found then
    raise exception 'Contrato não encontrado.' using errcode = '42501';
  end if;

  if v_atual.dados->>'status' is distinct from 'aguardando_assinatura' then
    raise exception 'Este contrato não está aguardando assinatura.' using errcode = 'P0001';
  end if;
  if p_dados->>'status' is distinct from 'assinado' or jsonb_typeof(p_dados->'assinatura') is distinct from 'object' then
    raise exception 'Dados de assinatura incompletos.' using errcode = 'P0001';
  end if;
  if (p_dados - 'status' - 'assinatura' - 'carimboServidor') <> (v_atual.dados - 'status' - 'assinatura' - 'carimboServidor') then
    raise exception 'O conteúdo do contrato foi alterado. Assinatura recusada.' using errcode = 'P0001';
  end if;
  if p_dados->'assinatura'->>'hashConteudo' is distinct from v_atual.dados->>'hashConteudo' then
    raise exception 'O hash do conteúdo não confere. Assinatura recusada.' using errcode = 'P0001';
  end if;
  if coalesce(trim(p_dados->'assinatura'->>'signatarioNome'), '') = ''
     or coalesce(trim(p_dados->'assinatura'->>'signatarioDocumento'), '') = '' then
    raise exception 'Informe nome e CPF/CNPJ de quem está assinando.' using errcode = 'P0001';
  end if;

  select papel into v_papel from public.perfis where usuario_id = v_uid;
  v_carimbo := jsonb_build_object(
    'assinadoNoServidorEm', to_jsonb(now()),
    'usuarioId', v_uid,
    'papel', v_papel,
    'ip', nullif(trim(split_part(coalesce(v_headers->>'x-forwarded-for', ''), ',', 1)), ''),
    'navegador', left(v_headers->>'user-agent', 300),
    'hashDocumento', encode(extensions.digest(convert_to(p_dados::text, 'UTF8'), 'sha256'), 'hex')
  );

  update public.contratos
     set dados = p_dados - 'carimboServidor', carimbo = v_carimbo
   where owner_id = v_atual.owner_id and id = p_id;

  return v_carimbo;
end $$;

-- =====================================================================
-- 6) Permissões dos papéis da API
-- =====================================================================
-- Visitantes sem login (anon) não têm acesso a nada. Usuários logados (authenticated) passam pelo RLS.
grant usage on schema public to authenticated;
revoke all on
  public.clientes, public.categorias, public.itens_catalogo, public.orcamentos,
  public.contratos, public.pagamentos, public.empresa, public.auditoria, public.perfis
  from anon;
revoke all on
  public.clientes, public.categorias, public.itens_catalogo, public.orcamentos,
  public.contratos, public.pagamentos, public.empresa, public.auditoria, public.perfis
  from authenticated;

grant select, insert, update, delete on
  public.clientes, public.categorias, public.itens_catalogo, public.orcamentos,
  public.pagamentos, public.empresa
  to authenticated;
-- Contratos: a coluna `carimbo` não pode ser escrita pela API.
grant select, delete on public.contratos to authenticated;
grant insert (id, dados), update (id, dados) on public.contratos to authenticated;
grant select, insert on public.auditoria to authenticated;
grant select on public.perfis to authenticated;

-- Funções: só usuários logados executam; visitantes não.
revoke execute on function
  public.eh_dono(), public.sou_cliente_de(uuid, text), public.meu_papel(),
  public.assinar_contrato(text, jsonb)
  from public, anon;
grant execute on function
  public.eh_dono(), public.sou_cliente_de(uuid, text), public.meu_papel(),
  public.assinar_contrato(text, jsonb)
  to authenticated;

-- =====================================================================
-- 7) Conferência (o resultado aparece embaixo, no SQL Editor)
-- =====================================================================
-- Deve listar o SEU e-mail como "dono". Se aparecer outro usuário que não deveria, apague a linha
-- dele em perfis. Se o seu não aparecer, rode:
--   insert into public.perfis (usuario_id, papel)
--   select id, 'dono' from auth.users where email = 'SEU-EMAIL' on conflict do nothing;
select u.email, p.papel from auth.users u left join public.perfis p on p.usuario_id = u.id order by p.papel nulls last;
