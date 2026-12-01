-- 03 — REVERSÃO: proposta + reversão numa mesma transação devolvem o catálogo exatamente ao estado original.
-- Compara políticas, privilégios EFETIVOS (anon/authenticated/service_role) em tabelas/views/funções, corpo e
-- configuração das funções, opções das views, gatilhos e default privileges. Termina em ROLLBACK.
begin;
\ir ../linha-de-base/_comum.sql

create or replace function pg_temp.impressao() returns table (item text) language sql as $f$
  select 'POL|' || tablename || '|' || policyname || '|' || permissive || '|' || cmd || '|' || array_to_string(roles, ',') || '|' || coalesce(qual, '') || '|' || coalesce(with_check, '')
    from pg_policies where schemaname = 'public'
  union all
  select 'TAB|' || c.relname || '|' || r || '|' || string_agg(pv, ',' order by pv) filter (where has_table_privilege(r, c.oid, pv))
    from pg_class c join pg_namespace n on n.oid = c.relnamespace, unnest(array['anon','authenticated','service_role']) r,
         unnest(array['select','insert','update','delete','truncate','references','trigger']) pv
   where n.nspname = 'public' and c.relkind in ('r','v','m','p') group by c.relname, r
  union all
  select 'FUN|' || p.oid::regprocedure::text || '|secdef=' || p.prosecdef || '|' || coalesce(array_to_string(p.proconfig, ';'), '') || '|' || md5(p.prosrc)
         || '|anon=' || has_function_privilege('anon', p.oid, 'execute') || '|auth=' || has_function_privilege('authenticated', p.oid, 'execute')
         || '|srv=' || has_function_privilege('service_role', p.oid, 'execute')
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public'
  union all
  select 'VIEW|' || c.relname || '|' || coalesce(array_to_string(c.reloptions, ','), '')
    from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and c.relkind = 'v'
  union all
  select 'TRG|' || c.relname || '|' || t.tgname || '|' || t.tgfoid::regproc::text || '|' || t.tgenabled::text
    from pg_trigger t join pg_class c on c.oid = t.tgrelid join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and not t.tgisinternal
  union all
  select 'DEFACL|' || pg_get_userbyid(d.defaclrole) || '|' || coalesce(n.nspname, '') || '|' || d.defaclobjtype::text || '|' || r || '|' ||
         coalesce((select string_agg(a.privilege_type, ',' order by a.privilege_type) from aclexplode(d.defaclacl) a where a.grantee = r::regrole), '')
    from pg_default_acl d left join pg_namespace n on n.oid = d.defaclnamespace, unnest(array['anon','authenticated','service_role']) r;
$f$;

create temp table imp_antes as select item from pg_temp.impressao();
\ir proposta-correcao.sql
create temp table imp_meio as select item from pg_temp.impressao();
\ir proposta-reversao.sql
create temp table imp_depois as select item from pg_temp.impressao();

select 'DIF_PROPOSTA|' || count(*) from ((select item from imp_antes except select item from imp_meio) union all (select item from imp_meio except select item from imp_antes)) x;
\echo '== diferenças antes x depois da reversão (deve ser vazio) =='
select 'SO_ANTES|' || item from (select item from imp_antes except select item from imp_depois) x
union all select 'SO_DEPOIS|' || item from (select item from imp_depois except select item from imp_antes) y;

select pg_temp.chk((select count(*) from imp_antes) > 500, 'pré: impressão digital do catálogo coletada (políticas, privilégios, funções, views, gatilhos, default ACL)');
select pg_temp.chk(exists (select item from imp_meio except select item from imp_antes), 'a proposta altera o catálogo (sanidade)');
select pg_temp.chk(not exists (select item from imp_antes except select item from imp_depois) and not exists (select item from imp_depois except select item from imp_antes),
  'REVERSÃO: proposta + reversão = catálogo idêntico ao original (políticas, privilégios efetivos, funções, views, gatilhos, default ACL)');

rollback;
