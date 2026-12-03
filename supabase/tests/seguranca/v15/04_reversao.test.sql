-- V15 / 04 — REVERSÃO: (proposta etapas 1–3) → +V15 → reversão V15 = catálogo idêntico ao "proposta etapas 1–3".
-- Impressão digital = a do 03_proposta_reversao + privilégios EFETIVOS POR COLUNA (o V15 mexe em coluna) + ACL e
-- volatilidade/segurança das funções. Termina em ROLLBACK.
begin;
\ir ../../linha-de-base/_comum.sql
\ir ../proposta-correcao.sql

create or replace function pg_temp.impressao() returns table (item text) language sql as $f$
  select 'POL|' || tablename || '|' || policyname || '|' || permissive || '|' || cmd || '|' || array_to_string(roles, ',') || '|' || coalesce(qual, '') || '|' || coalesce(with_check, '')
    from pg_policies where schemaname = 'public'
  union all
  select 'TAB|' || c.relname || '|' || r || '|' || string_agg(pv, ',' order by pv) filter (where has_table_privilege(r, c.oid, pv))
    from pg_class c join pg_namespace n on n.oid = c.relnamespace, unnest(array['anon','authenticated','service_role']) r,
         unnest(array['select','insert','update','delete','truncate','references','trigger']) pv
   where n.nspname = 'public' and c.relkind in ('r','v','m','p') group by c.relname, r
  union all
  select 'COL|' || c.relname || '|' || a.attname || '|' || r || '|' || string_agg(pv, ',' order by pv) filter (where has_column_privilege(r, c.oid, a.attnum, pv))
    from pg_class c join pg_namespace n on n.oid = c.relnamespace join pg_attribute a on a.attrelid = c.oid and a.attnum > 0 and not a.attisdropped,
         unnest(array['anon','authenticated','service_role']) r, unnest(array['select','insert','update','references']) pv
   where n.nspname = 'public' and c.relkind in ('r','v','m','p') group by c.relname, a.attname, r
  union all
  select 'FUN|' || p.oid::regprocedure::text || '|secdef=' || p.prosecdef || '|vol=' || p.provolatile::text || '|' || coalesce(array_to_string(p.proconfig, ';'), '') || '|' || md5(p.prosrc)
         || '|ret=' || pg_get_function_result(p.oid) || '|args=' || pg_get_function_arguments(p.oid)
         || '|anon=' || has_function_privilege('anon', p.oid, 'execute') || '|auth=' || has_function_privilege('authenticated', p.oid, 'execute')
         || '|srv=' || has_function_privilege('service_role', p.oid, 'execute') || '|pub=' || coalesce(aclcontains(p.proacl, makeaclitem(0, p.proowner, 'EXECUTE', false))::text, 'default')
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public'
  union all
  select 'VIEW|' || c.relname || '|' || coalesce(array_to_string(c.reloptions, ','), '') || '|' || md5(pg_get_viewdef(c.oid))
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
-- 03/12: reversão POR ETAPA das migrations de publicação. base → V15-1 → V15-4 → reverte V15-4 (= V15-1) → reverte V15-1 (= base)
\ir migracoes/migrations/20261203120000_seguranca_v15_1_preco_protegido.sql
create temp table imp_v1 as select item from pg_temp.impressao();
\ir migracoes/migrations/20261203120100_seguranca_v15_4_revogacao_coluna_preco.sql
create temp table imp_meio as select item from pg_temp.impressao();
\ir migracoes/rollbacks/20261203120100_seguranca_v15_4_revogacao_coluna_preco.sql
create temp table imp_v1_rev as select item from pg_temp.impressao();
\echo '== V15-1 x (V15-1 + V15-4 + reversão da V15-4) (deve ser vazio) =='
select 'SO_V1|' || item from (select item from imp_v1 except select item from imp_v1_rev) x
union all select 'SO_V1REV|' || item from (select item from imp_v1_rev except select item from imp_v1) y;
select pg_temp.chk(not exists (select item from imp_v1 except select item from imp_v1_rev) and not exists (select item from imp_v1_rev except select item from imp_v1),
  'REVERSÃO V15-4: V15-1 + V15-4 + reversão da V15-4 = catálogo idêntico ao da V15-1 (inclui privilégios por coluna)');
select pg_temp.chk(not exists (select item from imp_antes where item like 'TAB|%' or item like 'COL|%' except select item from imp_v1)
                   and not exists (select item from imp_v1 where (item like 'TAB|%' or item like 'COL|%') and item not like '%preco_venda|%' except select item from imp_antes),
  'V15-1: privilégios de tabela e de coluna das tabelas existentes IDÊNTICOS aos de hoje (só entram as 3 views novas) — compatível com o app atual');
select pg_temp.chk((select count(*) from imp_v1 where item like 'TAB|%preco_venda|authenticated|select') = 3
                   and not exists (select 1 from imp_v1 where item like 'TAB|%preco_venda|anon|%_%'),
  'V15-1: as 3 views de preço: authenticated só SELECT; anon nada');
\ir migracoes/rollbacks/20261203120000_seguranca_v15_1_preco_protegido.sql
create temp table imp_depois as select item from pg_temp.impressao();

select 'DIF_V15|' || count(*) from ((select item from imp_antes except select item from imp_meio) union all (select item from imp_meio except select item from imp_antes)) x;
\echo '== diferenças antes x depois da reversão (deve ser vazio) =='
select 'SO_ANTES|' || item from (select item from imp_antes except select item from imp_depois) x
union all select 'SO_DEPOIS|' || item from (select item from imp_depois except select item from imp_antes) y;

select pg_temp.chk((select count(*) from imp_antes) > 2000, 'pré: impressão digital coletada (políticas, privilégios de tabela e de coluna, funções, views, gatilhos, default ACL)');
select pg_temp.chk(exists (select item from imp_meio except select item from imp_antes), 'V15 altera o catálogo (sanidade)');
select pg_temp.chk((select count(*) from imp_meio where item like 'FUN|%__nucleo%') - (select count(*) from imp_antes where item like 'FUN|%__nucleo%') = 8,
  'V15: 8 corpos originais preservados como __nucleo (4 de lançamento + converter + editar sem produção + excluir + obter_indicadores_producao)');
-- os corpos dos núcleos são byte a byte os originais (md5 do prosrc igual ao da função de mesmo nome antes)
select pg_temp.chk(not exists (
    select 1 from imp_meio m where m.item like 'FUN|%__nucleo(%' and m.item not like 'FUN|editar_apontamento_producao__nucleo%' and m.item not like 'FUN|calcular_%' and m.item not like 'FUN|abrir_%'
       and not exists (select 1 from imp_antes a where a.item like 'FUN|' || replace(split_part(split_part(m.item, '|', 2), '(', 1), '__nucleo', '') || '(%'
                          and split_part(a.item, '|', 6) = split_part(m.item, '|', 6))),
  'V15: corpo (md5 do prosrc) de cada __nucleo = corpo da função original');
select pg_temp.chk(not exists (select item from imp_antes except select item from imp_depois) and not exists (select item from imp_depois except select item from imp_antes),
  'REVERSÃO V15: proposta+V15+reversão = catálogo idêntico ao da proposta (inclui privilégios por coluna e ACL de funções)');

rollback;
