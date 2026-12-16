-- CÓPIA (D3, Fase 10) da cópia da Fase 9 Frente C (analise/fase9-auditoria-historica 817f6e5), que veio de chore/precision-ui-fase0 (e931c28). Mudanças: trava que aceita sittech_f9_ana_* e sittech_f10_aud_*; no _cenario_operador, a coluna txid fora da foto do histórico.
-- V15 — utilitários comuns (incluído logo após `begin;`). Reaproveita _seg_comum (trava do banco isolado, 17 perfis,
-- pg_temp.como/valor_como/exec_como/chk) e acrescenta o perfil sintético so_financeiro + a escolha determinística
-- dos dados de lançamento. Tudo nasce dentro da transação do teste (ROLLBACK no fim).
\ir _seg_comum.sql

insert into auth.users (id, email) values ('00000000-0000-4000-8000-0000000a0020', 'seg-so_financeiro@exemplo.invalid');
insert into usuarios (id, auth_user_id, nome, email, papel, ativo)
  values ('00000000-0000-4000-8000-0000000b0020', '00000000-0000-4000-8000-0000000a0020', 'Teste seg so_financeiro', 'seg-so_financeiro@exemplo.invalid', 'usuario', true);
insert into usuario_permissoes (usuario_id, permissao) values ('00000000-0000-4000-8000-0000000b0020', 'financeiro');
insert into perfis values ('so_financeiro', '00000000-0000-4000-8000-0000000a0020', '00000000-0000-4000-8000-0000000b0020', 'authenticated');
insert into perfil_chaves values ('so_financeiro', false, true, '{financeiro}');

-- Período "agora" para o lançamento em tempo real: se o relógio não cai em nenhum período (almoço/noite),
-- a janela de m3 é movida para [agora-1min, agora+1min) SÓ nesta transação (o mesmo estado vale para as
-- duas medições "sem V15" e "com V15", então a comparação continua justa).
create temp table v15_agora as select (now() at time zone 'America/Sao_Paulo')::time h, null::text per, false fixture;
do $$ declare v text; begin
  begin select periodo_id into v from public.resolver_periodo_por_horario((select h from v15_agora));
  exception when others then v := null; end;
  if v is null then
    update periodos set inicio = (select h from v15_agora) - interval '1 minute', fim = (select h from v15_agora) + interval '1 minute' where id = 'm3';
    update v15_agora set per = 'm3', fixture = true;
  else
    update v15_agora set per = v;
  end if;
end $$;

-- máquina+produto já apontados, UMA etapa elegível, meta em m1, m2 e no período de agora; dia D (até ontem) livre em m1/m2
create or replace function pg_temp.meta(re roteiro_etapas, p text) returns numeric language sql immutable as $f$
  select case p when 'm1' then re.meta_m1 when 'm2' then re.meta_m2 when 'm3' then re.meta_m3 when 't1' then re.meta_t1 when 't2' then re.meta_t2 when 't3' then re.meta_t3 end;
$f$;
select pg_temp.claims_de('admin');
create temp table esc15 as
with elegivel as (
  select rem.maquina_id maq, re.produto_id prod, re.id etapa, re
    from roteiro_etapas re join roteiro_etapa_maquinas rem on rem.etapa_id = re.id
    join produtos p on p.id = re.produto_id and p.ativo join maquinas m on m.id = rem.maquina_id and m.ativo
   where (select count(*) from roteiro_etapas r2 join roteiro_etapa_maquinas x on x.etapa_id = r2.id where r2.produto_id = re.produto_id and x.maquina_id = rem.maquina_id) = 1
     and pg_temp.meta(re, 'm1') > 0 and pg_temp.meta(re, 'm2') > 0 and pg_temp.meta(re, (select per from v15_agora)) > 0),
par as (
  select e.maq, e.prod, e.etapa from elegivel e
   where exists (select 1 from apontamentos_producao a where a.maquina_id = e.maq and a.produto_id = e.prod and a.status = 'produzindo' and a.data >= current_date - 21)
   order by (select count(*) from elegivel e2 where e2.maq = e.maq) desc, (select count(*) from apontamentos_producao a where a.maquina_id = e.maq and a.produto_id = e.prod) desc, e.maq, e.prod
   limit 1)
select par.maq, par.prod, par.etapa,
  coalesce((select e.prod from elegivel e where e.maq = par.maq and e.prod <> par.prod order by e.prod limit 1), par.prod) prod2,
  (select d::date from generate_series((now() at time zone 'America/Sao_Paulo')::date - 1, (now() at time zone 'America/Sao_Paulo')::date - 10, interval '-1 day') d
    where not exists (select 1 from apontamentos_producao a where a.maquina_id = par.maq and a.data = d::date and a.periodo_id in ('m1','m2')) limit 1) dia,
  (select id from funcionarios_elegibilidade where ativo order by id limit 1) func,
  (select id from funcionarios_elegibilidade where ativo order by id desc limit 1) func2,
  (select m.id from maquinas m where m.ativo and m.id <> par.maq
      and not exists (select 1 from apontamentos_producao a where a.maquina_id = m.id and a.data = (now() at time zone 'America/Sao_Paulo')::date)
    order by m.id limit 1) maq2,
  (select id from motivos_parada where ativo order by id limit 1) motivo,
  (select per from v15_agora) per_agora
from par;
select pg_temp.como_teste();
grant select on esc15, v15_agora to public;
select pg_temp.chk((select maq is not null and prod is not null and dia is not null and func is not null and maq2 is not null and motivo is not null from esc15),
  'pré-V15: máquina/produto/data/operador/motivo escolhidos');

-- produto cujo valor atribuído, somado nas operações do roteiro (m1), devolve exatamente o preço (prova de derivação)
create temp table esc15_va as
select p.id prod, p.valor_unitario preco, array_agg(distinct re.operacao_id) ops
  from produtos p join roteiro_etapas re on re.produto_id = p.id
 where p.ativo and p.valor_unitario > 0
 group by p.id, p.valor_unitario
having count(*) = count(distinct re.operacao_id)
   and abs(sum(public.calcular_valor_atribuido_operacao(p.id, re.operacao_id, 'm1')) - p.valor_unitario) < 0.000001
 order by p.id limit 1;
grant select on esc15_va to public;
