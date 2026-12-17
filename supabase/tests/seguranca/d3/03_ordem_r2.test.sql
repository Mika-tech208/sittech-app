-- D3 (Fase 10) — compatibilidade com a R2 nas DUAS ordens, só catálogo. Banco: cópia de sittech_f10_aud_base (PROD).
-- (a) D3 depois R2  ×  (b) R2 depois D3: catálogo final idêntico; (c) reverter D3 com a R2 aplicada e depois a R2 = base.
-- Tudo numa transação (ROLLBACK no fim). Uso: ver executar.sh.
begin;
\ir base/_comum.sql
create or replace function pg_temp.impressao() returns table (item text) language sql as $f$
  select 'FUN|' || p.oid::regprocedure::text || '|' || p.prosecdef || '|' || md5(pg_get_functiondef(p.oid)) || '|' || coalesce((select string_agg(x::text, ',' order by x::text) from unnest(p.proacl) x), '')
    from pg_proc p where p.pronamespace = 'public'::regnamespace
  union all
  select 'ACL|' || c.relname || '|' || coalesce((select string_agg(x::text, ',' order by x::text) from unnest(c.relacl) x), '') || '|rls=' || c.relrowsecurity
    from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind in ('r','v','m')
  union all
  select 'ATTACL|' || c.relname || '|' || a.attname || '|' || coalesce((select string_agg(x::text, ',' order by x::text) from unnest(a.attacl) x), '') || '|' || format_type(a.atttypid, a.atttypmod) || '|' || coalesce(pg_get_expr(d.adbin, d.adrelid), '')
    from pg_class c join pg_attribute a on a.attrelid = c.oid and a.attnum > 0 and not a.attisdropped
    left join pg_attrdef d on d.adrelid = c.oid and d.adnum = a.attnum
   where c.relnamespace = 'public'::regnamespace and c.relkind in ('r','v')
     and not (c.relname in ('registro_versoes','apontamento_producao_historico','apontamento_regularizacao_historica') and a.attname in ('txid','origem','ator_papel','ator_chaves','autorizacao','apontamento_ref'))
  union all
  select 'TRG|' || tgrelid::regclass::text || '|' || tgname || '|' || md5(pg_get_triggerdef(oid)) || '|' || tgenabled::text from pg_trigger where not tgisinternal and tgrelid::regclass::text not like 'pg_%'
  union all
  select 'POL|' || polrelid::regclass::text || '|' || polname || '|' || polcmd::text || '|' || array_to_string(polroles::regrole[], ',') || '|' || md5(coalesce(pg_get_expr(polqual, polrelid), '') || coalesce(pg_get_expr(polwithcheck, polrelid), '')) from pg_policy
  union all
  select 'CON|' || conrelid::regclass::text || '|' || conname || '|' || md5(pg_get_constraintdef(oid)) from pg_constraint where connamespace = 'public'::regnamespace
  union all
  select 'IDX|' || indexrelid::regclass::text from pg_index i join pg_class c on c.oid = i.indrelid where c.relnamespace = 'public'::regnamespace;
$f$;
create temp table imp_base as select item from pg_temp.impressao();
savepoint s1;
\i :migracao
\i :r2
create temp table imp_d3_r2 as select item from pg_temp.impressao();
select pg_temp.chk(true, '(a) R2 aplica depois da D3 (pré-condições da R2 satisfeitas)');
\i :reverter
create temp table imp_r2_so as select item from pg_temp.impressao();
\i :r2rev
create temp table imp_volta as select item from pg_temp.impressao();
select 'DIFc|' || item from ((select item from imp_base except select item from imp_volta) union all (select item from imp_volta except select item from imp_base)) x;
select pg_temp.chk(not exists (select item from imp_base except select item from imp_volta) and not exists (select item from imp_volta except select item from imp_base),
  '(c) reverter a D3 com a R2 aplicada e depois a R2 devolve o catálogo de PROD (' || (select count(*) from imp_base) || ' itens)');
select jsonb_agg(item)::text as guarda_j from (select item from imp_d3_r2 union all select 'R2SO|' || item from imp_r2_so) x \gset
rollback to savepoint s1;
create temp table guarda as select jsonb_array_elements_text((:'guarda_j')::jsonb) item;
\i :r2
create temp table imp_r2 as select item from pg_temp.impressao();
\i :migracao
create temp table imp_r2_d3 as select item from pg_temp.impressao();
select 'DIFab|' || item from ((select item from guarda where item not like 'R2SO|%' except select item from imp_r2_d3) union all (select item from imp_r2_d3 except select item from guarda where item not like 'R2SO|%')) x;
select pg_temp.chk(not exists (select item from guarda where item not like 'R2SO|%' except select item from imp_r2_d3) and not exists (select item from imp_r2_d3 except select item from guarda where item not like 'R2SO|%'),
  '(b) R2 depois D3 = D3 depois R2: catálogo final idêntico nas duas ordens');
select pg_temp.chk(not exists (select substr(item, 6) from guarda where item like 'R2SO|%' except select item from imp_r2) and not exists (select item from imp_r2 except select substr(item, 6) from guarda where item like 'R2SO|%'),
  '(c2) reverter a D3 sobre a R2 deixa exatamente o catálogo "só R2"');
rollback;
