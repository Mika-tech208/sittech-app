-- 05 — Fluxo: criar previsão semanal com itens (upsert_previsao_semana, como usePrevisoes) e
-- encerrar/reabrir produto na semana (previsao_produto_encerrar / previsao_produto_reabrir).
begin;
\ir _comum.sql

-- semana futura sem previsão; produto que já aparece na previsão mais recente (passa pelas guardas de produto único)
create temp table esc as
select (select (date_trunc('week', max(semana_inicio)) + interval '5 weeks')::date from previsoes) semana,
       i.produto_id prod, i.produto_nome nome, i.valor_unitario vu
  from previsao_itens i join previsoes p on p.id = i.previsao_id join produtos pr on pr.id = i.produto_id and pr.ativo
 where i.tipo = 'previsto' order by p.semana_inicio desc, i.produto_id limit 1;
grant select on esc to public;
select pg_temp.chk((select prod is not null and not exists (select 1 from previsoes where semana_inicio = esc.semana) from esc), 'pré: semana futura livre e produto escolhido');
create temp table r0 as select pg_temp.rastro() r;

create or replace function pg_temp.sql_upsert(p_qtd int) returns text language sql as $f$
  select format('public.upsert_previsao_semana(%L, %L::jsonb, %L::jsonb, %L::jsonb, %L::jsonb, null)', e.semana,
    json_build_array(json_build_object('produto_id', e.prod, 'produto_nome', e.nome, 'valor_unitario', e.vu, 'quantidade', p_qtd, 'maquinas_por_etapa', '{}'::json))::text,
    '[]', '[]', json_build_array(e.semana, e.semana + 1, e.semana + 2, e.semana + 3, e.semana + 4)::text) from esc e;
$f$;

select pg_temp.chk(pg_temp.valor_como('anon', pg_temp.sql_upsert(1000)) like 'ERRO[42501]: permission denied for table usuarios%',
  'ACHADO-BASE: anon TEM EXECUTE em upsert_previsao_semana; é barrado só na 1a leitura (sem GRANT em usuarios)');
select pg_temp.chk(pg_temp.valor_como('inativo', pg_temp.sql_upsert(1000), true) like 'ERRO[42501]: new row violates row-level security policy for table "previsoes"%', 'inativo: recusado pela RLS de previsoes');
create temp table r_cm as select pg_temp.valor_como('comum', pg_temp.sql_upsert(1000), true) v;
select pg_temp.chk((select v from r_cm) ~ '^[0-9a-f-]{36}$',
  'ACHADO-BASE: usuário comum SEM permissão "previsao" cria/sobrescreve a previsão da semana (RPC sem checagem; RLS = usuário ativo)');

create temp table r1 as select pg_temp.valor_como('admin', pg_temp.sql_upsert(1000)) v;
create temp table prev as select * from previsoes where semana_inicio = (select semana from esc);
select pg_temp.chk((select count(*) from prev) = 1 and (select id::text from prev) = (select v from r1), 'admin: previsão criada e id devolvido');
select pg_temp.chk((select count(*) = 1 and bool_and(quantidade = 1000 and tipo = 'previsto' and quantidade_adicional = 0) from previsao_itens where previsao_id = (select id from prev)), 'item previsto gravado (1000 peças)');
select pg_temp.chk((select count(*) = 7 and count(*) filter (where ativo) = 5 from previsao_dias_produtivos where previsao_id = (select id from prev)), 'dias produtivos: 7 linhas, 5 ativos (seg–sex)');
select pg_temp.chk((select count(*) from previsao_equipe_semana where previsao_id = (select id from prev)) = (select count(*) from funcionarios where ativo), 'equipe padrão = todos os funcionários ativos');
-- regravar com outra quantidade (substitui itens; não duplica)
create temp table r1b as select pg_temp.valor_como('admin', pg_temp.sql_upsert(1200)) v;
select pg_temp.chk((select v from r1b) = (select v from r1) and (select count(*) = 1 and bool_and(quantidade = 1200) from previsao_itens where previsao_id = (select id from prev) and tipo = 'previsto'),
  'regravar a semana substitui o item (mesma previsão, sem duplicar)');

-- encerrar produto na semana
create or replace function pg_temp.sql_enc(fn text) returns text language sql as $f$
  select format('public.%s(%L, %L%s)', fn, (select id from prev), (select prod from esc), case when fn = 'previsao_produto_encerrar' then ', ''linha-de-base''' else '' end);
$f$;
select pg_temp.chk(pg_temp.valor_como('anon', pg_temp.sql_enc('previsao_produto_encerrar')) like 'ERRO[42501]: permission denied for function%', 'anon: sem EXECUTE para encerrar');
select pg_temp.chk(pg_temp.valor_como('comum', pg_temp.sql_enc('previsao_produto_encerrar')) like '%PREVISAO_ENCERRAR_SEM_PERMISSAO%', 'comum: encerrar recusado (PREVISAO_ENCERRAR_SEM_PERMISSAO)');
create temp table r2 as select pg_temp.valor_como('admin', pg_temp.sql_enc('previsao_produto_encerrar')) v;
select pg_temp.chk((select (v::jsonb->>'quantidade_original')::numeric = 1200 from r2), 'admin: encerrou e devolveu a quantidade original');
select pg_temp.chk((select quantidade = 0 from previsao_itens where previsao_id = (select id from prev) and tipo = 'previsto')
               and (select count(*) = 1 and bool_and(encerrado_por = (select usuario_id from perfis where perfil='admin') and reaberto_em is null and motivo = 'linha-de-base')
                    from previsao_encerramentos where previsao_id = (select id from prev)), 'item zerado + registro de encerramento com autor e motivo');
select pg_temp.chk(pg_temp.valor_como('admin', pg_temp.sql_enc('previsao_produto_encerrar')) like '%PREVISAO_PRODUTO_JA_ENCERRADO%', 'encerrar de novo: recusado (já encerrado)');
create temp table r2b as select pg_temp.valor_como('admin', pg_temp.sql_upsert(500), true) v;
\echo '== regravar a previsão com produto encerrado =='
select v from r2b;
-- reabrir (só admin)
select pg_temp.chk(pg_temp.valor_como('comum', pg_temp.sql_enc('previsao_produto_reabrir')) like '%PREVISAO_REABRIR_SOMENTE_ADMIN%', 'comum: reabrir recusado (PREVISAO_REABRIR_SOMENTE_ADMIN)');
create temp table r3 as select pg_temp.valor_como('admin', pg_temp.sql_enc('previsao_produto_reabrir')) v;
select pg_temp.chk((select (v::jsonb->>'quantidade_restaurada')::numeric = 1200 from r3)
               and (select quantidade = 1200 from previsao_itens where previsao_id = (select id from prev) and tipo = 'previsto')
               and (select reaberto_em is not null and reaberto_por = (select usuario_id from perfis where perfil='admin') from previsao_encerramentos where previsao_id = (select id from prev)),
  'admin: reabriu, quantidade restaurada e reabertura carimbada');

create temp table r9 as select pg_temp.rastro() r;
\echo '== rastro gerado pelo fluxo previsão (delta) =='
select pg_temp.delta((select r from r0), (select r from r9)) delta;
select pg_temp.chk((select (pg_temp.delta((select r from r0), (select r from r9))->>'registro_versoes')::int > 0), 'auditoria: registro_versoes registra dias produtivos/equipe da semana');

\echo '== CASOS (perfil | chamada | retorno) =='
select 'CASO|' || perfil || '|' || left(regexp_replace(chamada, '\s+', ' ', 'g'), 110) || '|' || case when retorno like '{%' then 'json{' || (select string_agg(k, ',' order by k) from jsonb_object_keys(retorno::jsonb) k) || '}' else left(regexp_replace(retorno, '\s+', ' ', 'g'), 170) end from casos order by ordem;

rollback;
