-- 11 — Fluxo: desativar / reativar funcionário (excluir = desativar) — desativar_funcionario / reativar_funcionario.
begin;
\ir _comum.sql

create temp table esc as
select (select f.id from funcionarios f where f.ativo and not exists (select 1 from ausencias_funcionarios a where a.funcionario_id = f.id and a.em_aberto)
         order by (select count(*) from previsao_equipe_semana e join previsoes p on p.id = e.previsao_id where e.funcionario_id = f.id and e.produtivo and p.semana_inicio > now()) desc, f.id limit 1) func;
grant select on esc to public;
select pg_temp.chk((select func is not null from esc), 'pré: funcionário ativo sem atraso em aberto');
create temp table r0 as select pg_temp.rastro() r,
  (select count(*) from previsao_equipe_semana e join previsoes p on p.id = e.previsao_id where e.funcionario_id = (select func from esc) and e.produtivo and p.semana_inicio > date_trunc('week', now() at time zone 'America/Sao_Paulo')) futuras;

select pg_temp.chk(pg_temp.valor_como('anon', format('public.desativar_funcionario(%L, null, %L)', (select func from esc), 'x')) like 'ERRO[42501]: permission denied for function%', 'anon: sem EXECUTE');
select pg_temp.chk(pg_temp.valor_como('comum', format('public.desativar_funcionario(%L, null, %L)', (select func from esc), 'x')) like '%FUNC_SOMENTE_ADMIN%', 'comum: desativar recusado (FUNC_SOMENTE_ADMIN)');
select pg_temp.chk(pg_temp.valor_como('admin', format('public.desativar_funcionario(%L, %L, %L)', (select func from esc), now() + interval '1 day', 'x')) like '%FUNC_DESLIGAMENTO_FUTURO%', 'data efetiva no futuro recusada');
select pg_temp.chk(pg_temp.exec_como('admin', format('update public.funcionarios set ativo = false where id = %L', (select func from esc))) like 'ERRO%', 'desativar por UPDATE direto é barrado (guarda de situação: só via RPC)');

create temp table r1 as select pg_temp.valor_como('admin', format('public.desativar_funcionario(%L, null, %L)', (select func from esc), 'linha-de-base'))::jsonb j;
select pg_temp.chk((select (j->>'ok')::boolean and (j->>'equipes_futuras_ajustadas')::int = (select futuras from r0) from r1), 'admin: desativado; equipes de semanas futuras ajustadas');
select pg_temp.chk((select not ativo and desligado_em is not null and desligado_por = (select usuario_id from perfis where perfil='admin') and motivo_desligamento = 'linha-de-base' from funcionarios where id = (select func from esc)),
  'cadastro: inativo, com data, autor e motivo (linha preservada)');
select pg_temp.chk((select count(*) from funcionario_situacao_historico where funcionario_id = (select func from esc) and acao = 'desativado' and registrado_por = (select usuario_id from perfis where perfil='admin')) = 1, 'histórico de situação: desativado');
select pg_temp.chk(not exists (select 1 from funcionarios_elegibilidade where id = (select func from esc) and ativo), 'sai da lista de elegíveis (para apontar/escalar)');
select pg_temp.chk((select (j->>'ja_inativo')::boolean from (select pg_temp.valor_como('admin', format('public.desativar_funcionario(%L, null, null)', (select func from esc)))::jsonb j) x), 'desativar de novo: idempotente (ja_inativo)');

select pg_temp.chk(pg_temp.valor_como('comum', format('public.reativar_funcionario(%L, null, null)', (select func from esc))) like '%FUNC_SOMENTE_ADMIN%', 'comum: reativar recusado');
create temp table r2 as select pg_temp.valor_como('admin', format('public.reativar_funcionario(%L, null, %L)', (select func from esc), 'linha-de-base volta'))::jsonb j;
select pg_temp.chk((select (j->>'ok')::boolean from r2) and (select ativo and desligado_em is null from funcionarios where id = (select func from esc))
               and (select count(*) from funcionario_situacao_historico where funcionario_id = (select func from esc) and acao = 'reativado') = 1, 'admin: reativado + histórico');

create temp table r9 as select pg_temp.rastro() r;
\echo '== rastro gerado (delta) =='
select pg_temp.delta((select r from r0), (select r from r9)) delta;

\echo '== CASOS (perfil | chamada | retorno) =='
select 'CASO|' || perfil || '|' || left(regexp_replace(chamada, '\s+', ' ', 'g'), 110) || '|' || case when retorno like '{%' then 'json{' || (select string_agg(k, ',' order by k) from jsonb_object_keys(retorno::jsonb) k) || '}' else left(regexp_replace(retorno, '\s+', ' ', 'g'), 170) end from casos order by ordem;

rollback;
