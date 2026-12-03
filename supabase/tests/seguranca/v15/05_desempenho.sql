-- V15 / 05 — Desempenho: 50 lançamentos retroativos reais (RPC da tela, como a conta operacional `comum`),
-- SEM e COM o V15, alternados 3× na mesma transação (savepoints; cada rodada é desfeita). Mede o tempo por chamada
-- (clock_timestamp) e um EXPLAIN ANALYZE de uma chamada. Termina em ROLLBACK.
begin;
\ir _v15_comum.sql
\ir ../proposta-correcao.sql
\pset tuples_only on

-- vagas (dia, período) livres para a máquina/produto escolhidos, com meta > 0 no período
create temp table vagas as
select row_number() over (order by d.dia desc, pp.per) n, d.dia, pp.per
  from esc15 e
  cross join lateral (select x::date dia from generate_series((now() at time zone 'America/Sao_Paulo')::date - 1, (now() at time zone 'America/Sao_Paulo')::date - 90, interval '-1 day') x) d
  cross join lateral (select p.per from (values ('m1'), ('m2'), ('m3'), ('t1'), ('t2'), ('t3')) p(per), roteiro_etapas re where re.id = e.etapa and pg_temp.meta(re, p.per) > 0) pp
 where not exists (select 1 from apontamentos_producao a where a.maquina_id = e.maq and a.data = d.dia and a.periodo_id = pp.per);
grant select on vagas to public;

create or replace function pg_temp.lote(p_max int, p_chave int) returns jsonb language plpgsql as $f$
declare v record; e esc15; t0 timestamptz; ms numeric[] := '{}'; ok int := 0; erros int := 0; ultimo text;
begin
  select * into e from esc15;
  -- cada vaga (dia, período) aceita 1 lançamento por operador (uq: máquina+período+dia+produto+operador) → 2 operadores
  for v in select g.*, o.k from vagas g cross join (values (1), (2)) o(k) order by g.n, o.k loop
    exit when ok >= p_max;
    t0 := clock_timestamp();
    begin
      perform public.registrar_apontamento_producao_retroativo(e.maq, e.prod, case v.k when 1 then e.func else e.func2 end, 100, 1,
        ('00000000-0000-4000-8000-' || lpad(to_hex(p_chave), 4, '0') || lpad((v.n * 10 + v.k)::text, 8, '0'))::uuid, v.dia, v.per, 'v15 desempenho', '[]'::jsonb);
      ok := ok + 1;
      ms := ms || (extract(epoch from clock_timestamp() - t0) * 1000)::numeric;
    exception when others then erros := erros + 1; ultimo := sqlerrm;
    end;
  end loop;
  return jsonb_build_object('ok', ok, 'erros', erros, 'ultimo_erro', ultimo,
    'total_ms', round((select sum(x) from unnest(ms) x), 1),
    'media_ms', round((select avg(x) from unnest(ms) x), 3),
    'p50_ms', round((select percentile_cont(0.5) within group (order by x) from unnest(ms) x)::numeric, 3),
    'p95_ms', round((select percentile_cont(0.95) within group (order by x) from unnest(ms) x)::numeric, 3));
end $f$;

select pg_temp.chk((select count(*) from vagas) >= 30 and (select func <> func2 from esc15), 'pré: 30+ vagas (dia, período) livres × 2 operadores para os lançamentos');
savepoint base;

-- aquecimento (não contado)
select pg_temp.como('comum'); select pg_temp.lote(50, 1) \gset aq_
select pg_temp.como_teste(); rollback to savepoint base;

select pg_temp.como('comum'); select pg_temp.lote(50, 2) as r \gset a1_
select pg_temp.como_teste(); rollback to savepoint base;
\ir _v15_aplicar.sql
select pg_temp.como('comum'); select pg_temp.lote(50, 3) as r \gset b1_
select pg_temp.como_teste(); rollback to savepoint base;

select pg_temp.como('comum'); select pg_temp.lote(50, 4) as r \gset a2_
select pg_temp.como_teste(); rollback to savepoint base;
\ir _v15_aplicar.sql
select pg_temp.como('comum'); select pg_temp.lote(50, 5) as r \gset b2_
select pg_temp.como_teste(); rollback to savepoint base;

select pg_temp.como('comum'); select pg_temp.lote(50, 6) as r \gset a3_
select pg_temp.como_teste(); rollback to savepoint base;
\ir _v15_aplicar.sql
select pg_temp.como('comum'); select pg_temp.lote(50, 7) as r \gset b3_
select pg_temp.como_teste(); rollback to savepoint base;

select 'DESEMP|sem_v15|rodada1|' || :'a1_r';
select 'DESEMP|com_v15|rodada1|' || :'b1_r';
select 'DESEMP|sem_v15|rodada2|' || :'a2_r';
select 'DESEMP|com_v15|rodada2|' || :'b2_r';
select 'DESEMP|sem_v15|rodada3|' || :'a3_r';
select 'DESEMP|com_v15|rodada3|' || :'b3_r';
select 'DESEMP|resumo|media_ms sem=' || round(((:'a1_r')::jsonb->>'media_ms')::numeric/3 + ((:'a2_r')::jsonb->>'media_ms')::numeric/3 + ((:'a3_r')::jsonb->>'media_ms')::numeric/3, 3)
    || ' com=' || round(((:'b1_r')::jsonb->>'media_ms')::numeric/3 + ((:'b2_r')::jsonb->>'media_ms')::numeric/3 + ((:'b3_r')::jsonb->>'media_ms')::numeric/3, 3);
select pg_temp.chk(((:'a1_r')::jsonb->>'ok')::int = 50 and ((:'b1_r')::jsonb->>'ok')::int = 50 and ((:'a2_r')::jsonb->>'ok')::int = 50
               and ((:'b2_r')::jsonb->>'ok')::int = 50 and ((:'a3_r')::jsonb->>'ok')::int = 50 and ((:'b3_r')::jsonb->>'ok')::int = 50,
  'desempenho: 6 rodadas × 50 lançamentos aceitos (sem e com V15)');

-- EXPLAIN ANALYZE de uma chamada (sem e com)
\pset tuples_only off
select pg_temp.como('comum');
explain (analyze, costs off, summary on) select * from public.registrar_apontamento_producao_retroativo((select maq from esc15), (select prod from esc15), (select func from esc15), 100, 1,
  '00000000-0000-4000-8000-00000000ff01', (select dia from vagas where n = 1), (select per from vagas where n = 1), 'v15 explain', '[]'::jsonb);
select pg_temp.como_teste(); rollback to savepoint base;
\ir _v15_aplicar.sql
select pg_temp.como('comum');
explain (analyze, costs off, summary on) select * from public.registrar_apontamento_producao_retroativo((select maq from esc15), (select prod from esc15), (select func from esc15), 100, 1,
  '00000000-0000-4000-8000-00000000ff02', (select dia from vagas where n = 1), (select per from vagas where n = 1), 'v15 explain', '[]'::jsonb);
select pg_temp.como_teste(); rollback to savepoint base;

rollback;
