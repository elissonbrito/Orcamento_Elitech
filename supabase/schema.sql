-- Elitech Orçamentos · esquema do Supabase (rodar no SQL Editor do projeto)
-- Pode ser rodado de novo sem perder dados (tudo é "if not exists" / "drop ... if exists").
-- Modelo: uma tabela por coleção, com o documento completo em `dados` (jsonb) + colunas para consulta/BI.
-- Segurança: RLS ligado em tudo; cada usuário (você) só enxerga as próprias linhas.

create extension if not exists pgcrypto;

-- ---------- tabelas ----------
do $$
declare t text;
begin
  foreach t in array array['clientes','categorias','itens_catalogo','orcamentos','contratos','pagamentos','empresa','auditoria']
  loop
    execute format($f$
      create table if not exists public.%I (
        id            text primary key,
        owner_id      uuid not null default auth.uid() references auth.users(id) on delete cascade,
        dados         jsonb not null,
        atualizado_em timestamptz not null default now()
      )$f$, t);
    execute format('alter table public.%I enable row level security', t);
    execute format('create index if not exists %I on public.%I (owner_id)', t || '_owner_idx', t);
  end loop;
end $$;

-- Colunas geradas para consultas e dashboards (Power BI / SQL)
alter table public.orcamentos add column if not exists status text generated always as (dados->>'status') stored;
alter table public.orcamentos add column if not exists cliente_id text generated always as (dados->>'clienteId') stored;
alter table public.contratos  add column if not exists status text generated always as (dados->>'status') stored;
alter table public.pagamentos add column if not exists contrato_id text generated always as (dados->>'contratoId') stored;
-- O cast texto→timestamptz não é "immutable" para o Postgres; o app sempre grava ISO-8601 em UTC
-- (toISOString), então esta conversão é determinística e pode ser marcada como immutable.
create or replace function public.iso_para_timestamptz(t text) returns timestamptz
language sql immutable strict as $$ select t::timestamptz $$;
alter table public.auditoria  add column if not exists quando timestamptz generated always as (public.iso_para_timestamptz(dados->>'quando')) stored;

-- ---------- políticas (RLS): só o dono lê e grava ----------
do $$
declare t text;
begin
  foreach t in array array['clientes','categorias','itens_catalogo','orcamentos','contratos','pagamentos','empresa']
  loop
    execute format('drop policy if exists "dono_select" on public.%I', t);
    execute format('drop policy if exists "dono_insert" on public.%I', t);
    execute format('drop policy if exists "dono_update" on public.%I', t);
    execute format('drop policy if exists "dono_delete" on public.%I', t);
    execute format('create policy "dono_select" on public.%I for select using (owner_id = auth.uid())', t);
    execute format('create policy "dono_insert" on public.%I for insert with check (owner_id = auth.uid())', t);
    execute format('create policy "dono_update" on public.%I for update using (owner_id = auth.uid()) with check (owner_id = auth.uid())', t);
    execute format('create policy "dono_delete" on public.%I for delete using (owner_id = auth.uid())', t);
  end loop;
end $$;

-- Auditoria é "só acrescenta": sem update nem delete.
drop policy if exists "dono_select" on public.auditoria;
drop policy if exists "dono_insert" on public.auditoria;
create policy "dono_select" on public.auditoria for select using (owner_id = auth.uid());
create policy "dono_insert" on public.auditoria for insert with check (owner_id = auth.uid());

-- ---------- regras de integridade no banco (defesa em profundidade) ----------

-- 1) Contrato assinado é imutável e não pode ser apagado.
create or replace function public.bloquear_contrato_assinado() returns trigger
language plpgsql as $$
begin
  if old.dados->>'status' = 'assinado' then
    raise exception 'Contrato assinado não pode ser alterado nem excluído.' using errcode = 'P0001';
  end if;
  return case tg_op when 'DELETE' then old else new end;
end $$;

drop trigger if exists contratos_imutaveis on public.contratos;
create trigger contratos_imutaveis before update or delete on public.contratos
  for each row execute function public.bloquear_contrato_assinado();

-- 2) Pagamento só entra se o contrato estiver assinado.
create or replace function public.exigir_contrato_assinado() returns trigger
language plpgsql as $$
begin
  if not exists (
    select 1 from public.contratos c
    where c.id = new.dados->>'contratoId' and c.dados->>'status' = 'assinado'
  ) then
    raise exception 'Pagamento só é liberado após a assinatura do contrato.' using errcode = 'P0001';
  end if;
  return new;
end $$;

drop trigger if exists pagamentos_exigem_assinatura on public.pagamentos;
create trigger pagamentos_exigem_assinatura before insert on public.pagamentos
  for each row execute function public.exigir_contrato_assinado();

-- 3) Carimbo de atualização
create or replace function public.tocar_atualizado_em() returns trigger
language plpgsql as $$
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

-- ---------- permissões dos papéis da API ----------
-- Só quem fez login (authenticated) acessa; o RLS acima ainda limita cada um às próprias linhas.
-- Visitantes sem login (anon) não têm acesso a nada.
grant usage on schema public to authenticated;
grant select, insert, update, delete on
  public.clientes, public.categorias, public.itens_catalogo, public.orcamentos,
  public.contratos, public.pagamentos, public.empresa
  to authenticated;
grant select, insert on public.auditoria to authenticated;
revoke all on
  public.clientes, public.categorias, public.itens_catalogo, public.orcamentos,
  public.contratos, public.pagamentos, public.empresa, public.auditoria
  from anon;
