-- 07 — Fluxo: regularização histórica (Produção Real > Regularização): estado, incluir produção,
-- incluir "sem produção", excluir — e recusas por perfil/data.
begin;
\ir _comum.sql

select pg_temp.claims_de('admin');
create temp table esc as
select d.data dia,
  (select m.id from maquinas m where m.ativo and not exists (select 1 from apontamentos_producao a where a.maquina_id = m.id and a.data = d.data and a.periodo_id in ('m1','m2'))
     and exists (select 1 from roteiro_etapa_maquinas rem join roteiro_etapas re on re.id = rem.etapa_id join produtos p on p.id = re.produto_id and p.ativo and not exists (select 1 from produto_canonico c where c.produto_id = p.id) where rem.maquina_id = m.id and re.meta_m1 > 0
                   and (select count(*) from roteiro_etapas r2 join roteiro_etapa_maquinas x on x.etapa_id = r2.id where r2.produto_id = re.produto_id and x.maquina_id = m.id) = 1)
   order by m.id limit 1) maq,
  (select id from funcionarios_elegibilidade where ativo order by id limit 1) func
from regularizacao_historica_datas d order by d.data limit 1;
select pg_temp.como_teste();
alter table esc add column prod uuid;
update esc set prod = (select re.produto_id from roteiro_etapa_maquinas rem join roteiro_etapas re on re.id = rem.etapa_id join produtos p on p.id = re.produto_id and p.ativo and not exists (select 1 from produto_canonico c where c.produto_id = p.id)
                        where rem.maquina_id = esc.maq and re.meta_m1 > 0
                          and (select count(*) from roteiro_etapas r2 join roteiro_etapa_maquinas x on x.etapa_id = r2.id where r2.produto_id = re.produto_id and x.maquina_id = esc.maq) = 1
                        order by re.produto_id limit 1);
grant select on esc to public;
select pg_temp.chk((select dia is not null and maq is not null and prod is not null and func is not null from esc), 'pré: data liberada, máquina sem apontamento em m1/m2, produto e operador');
create temp table r0 as select pg_temp.rastro() r;

-- tela de estado
select pg_temp.chk(pg_temp.valor_como('comum', format('public.regularizacao_historica_estado(%L)', (select dia from esc))) like '%REGULARIZACAO_SEM_PERMISSAO%', 'comum: tela de regularização recusada');
select pg_temp.chk(pg_temp.valor_como('comum2', format('public.regularizacao_historica_estado(%L)', (select dia from esc))) like '%REGULARIZACAO_SEM_PERMISSAO%', 'comum2 (escala_fechamento, sem _excecao): recusado');
create temp table r_est as select pg_temp.valor_como('admin', format('public.regularizacao_historica_estado(%L)', (select dia from esc)))::jsonb j;
select pg_temp.chk((select j ? 'datas' and j ? 'apontamentos' and j ? 'estado_periodos' and jsonb_array_length(j->'datas') >= 1 from r_est), 'admin: estado da data liberada (datas, períodos, apontamentos)');

-- incluir produção (m1)
create or replace function pg_temp.sql_reg(p_per text, p_qtd int, p_data date default null) returns text language sql as $f$
  select format('public.regularizar_apontamento_historico(%L,%L,%L,%L,%L,%s,0)', coalesce(p_data, e.dia), p_per, e.maq, e.func, e.prod, p_qtd) from esc e;
$f$;
select pg_temp.chk(pg_temp.valor_como('anon', pg_temp.sql_reg('m1', 100)) like 'ERRO[42501]: permission denied for function%', 'anon: sem EXECUTE');
select pg_temp.chk(pg_temp.valor_como('comum', pg_temp.sql_reg('m1', 100)) like '%REGULARIZACAO_SEM_PERMISSAO%', 'comum: regularizar recusado (REGULARIZACAO_SEM_PERMISSAO)');
select pg_temp.chk(pg_temp.valor_como('admin', pg_temp.sql_reg('m1', 100, (select dia from esc) - 1)) like '%REGULARIZACAO_DATA_NAO_LIBERADA%' or exists (select 1 from regularizacao_historica_datas where data = (select dia from esc) - 1),
  'admin: data não liberada recusada (REGULARIZACAO_DATA_NAO_LIBERADA)');
select pg_temp.chk(pg_temp.valor_como('admin', pg_temp.sql_reg('m1', 100, (now() at time zone 'America/Sao_Paulo')::date + 1)) like '%REGULARIZACAO_DATA_INVALIDA%', 'admin: data futura recusada');
create temp table r1 as select pg_temp.valor_como('admin', pg_temp.sql_reg('m1', 777))::jsonb j;
select pg_temp.chk((select j->>'acao' = 'INCLUIDO' from r1), 'admin: produção regularizada (INCLUIDO)');
select pg_temp.chk((select quantidade_produzida = 777 and status = 'produzindo' and observacao = 'Ajuste devido à realocação física de máquinas e operadores' and criado_por = (select usuario_id from perfis where perfil='admin')
                    from apontamentos_producao where id = (select (j->>'apontamento_id')::uuid from r1)), 'linha gravada com observação automática e autor');
select pg_temp.chk((select count(*) = 1 and bool_and(acao = 'INCLUIDO' and anterior is null and novo is not null and usuario_id = (select usuario_id from perfis where perfil='admin'))
                    from apontamento_regularizacao_historica where apontamento_id = (select (j->>'apontamento_id')::uuid from r1)), 'auditoria própria da regularização gravada');
select pg_temp.chk(pg_temp.valor_como('admin', pg_temp.sql_reg('m1', 5)) like '%REGULARIZACAO_JA_EXISTE%', 'sem pedir substituição, não duplica (REGULARIZACAO_JA_EXISTE)');

-- incluir "sem produção" (m2)
create temp table r2 as select pg_temp.valor_como('admin', format('public.regularizar_sem_producao_historico(%L,%L,%L,%L)', (select dia from esc), 'm2', (select maq from esc), 'falta_operador'))::jsonb j;
select pg_temp.chk((select j->>'acao' = 'INCLUIDO' and j->>'status' = 'sem_producao' from r2), 'admin: sem produção regularizado');
select pg_temp.chk(pg_temp.valor_como('admin', format('public.regularizar_sem_producao_historico(%L,%L,%L,%L)', (select dia from esc), 'm2', (select maq from esc), 'outro')) like '%MOTIVO_INVALIDO%', 'motivo "outro" sem descrição recusado');

-- excluir regularizado
select pg_temp.chk(pg_temp.valor_como('comum', format('public.regularizar_excluir_apontamento_historico(%L)', (select (j->>'apontamento_id') from r2))) like '%REGULARIZACAO_SEM_PERMISSAO%', 'comum: excluir regularização recusado');
create temp table r3 as select pg_temp.valor_como('admin', format('public.regularizar_excluir_apontamento_historico(%L)', (select (j->>'apontamento_id') from r2))) v;
select pg_temp.chk((select v not like 'ERRO%' from r3) and not exists (select 1 from apontamentos_producao where id = (select (j->>'apontamento_id')::uuid from r2)), 'admin: regularização excluída');

create temp table r9 as select pg_temp.rastro() r;
\echo '== rastro gerado pelo fluxo regularização (delta) =='
select pg_temp.delta((select r from r0), (select r from r9)) delta;
select pg_temp.chk((select (pg_temp.delta((select r from r0), (select r from r9))->>'apontamento_regularizacao_historica')::int = 3), 'auditoria: 3 registros de regularização (2 inclusões + 1 exclusão)');

\echo '== CASOS (perfil | chamada | retorno) =='
select 'CASO|' || perfil || '|' || left(regexp_replace(chamada, '\s+', ' ', 'g'), 110) || '|' || case when retorno like '{%' then 'json{' || (select string_agg(k, ',' order by k) from jsonb_object_keys(retorno::jsonb) k) || '}' else left(regexp_replace(retorno, '\s+', ' ', 'g'), 170) end from casos order by ordem;

rollback;
