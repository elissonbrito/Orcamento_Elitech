-- Diagnóstico (só leitura — não altera nada). Cole no SQL Editor, rode e copie o resultado.

-- 1) Orçamentos mais recentes: quantos itens o banco tem guardado em cada um
select dados->>'numero' as numero,
       dados->>'status' as status,
       jsonb_array_length(coalesce(dados->'itens', '[]'::jsonb)) as itens_no_banco,
       dados->>'atualizadoEm' as atualizado_pelo_app,
       atualizado_em as atualizado_no_banco,
       owner_id
from public.orcamentos
order by atualizado_em desc
limit 5;

-- 2) Últimas gravações registradas pela auditoria
select dados->>'acao' as acao, dados->>'detalhe' as detalhe, quando
from public.auditoria
order by quando desc
limit 10;

-- 3) Permissões e regras da tabela de orçamentos
select 'grant' as tipo, grantee as quem, privilege_type as o_que
from information_schema.role_table_grants
where table_schema = 'public' and table_name = 'orcamentos' and grantee in ('authenticated', 'anon')
union all
select 'policy', policyname, cmd from pg_policies where schemaname = 'public' and tablename = 'orcamentos'
union all
select 'trigger', tgname, pg_get_triggerdef(oid) from pg_trigger where tgrelid = 'public.orcamentos'::regclass and not tgisinternal;

-- 4) Usuários e quantos orçamentos cada um tem
select u.email, count(o.id) as orcamentos
from auth.users u left join public.orcamentos o on o.owner_id = u.id
group by u.email;
