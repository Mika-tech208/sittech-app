-- 08 — Fluxo: fechamento físico / REABRIR PERÍODO. As RPCs só rodam com service_role (a rota Node
-- /api/escala/fechamento/* checa a permissão escala_fechamento e chama com o cliente admin).
-- Parte A: estado atual de PROD (modo físico DESLIGADO). Parte B: o mesmo fluxo com o modo LIGADO,
-- simulado só dentro desta transação (para a linha de base cobrir o caminho que a UI usa quando ligado).
begin;
\ir _comum.sql

create temp table esc as
select (select data from escala_fechamento_estado where estado = 'CONFIRMADO' and not sombra order by data, periodo_id limit 1) dia,
       (select periodo_id from escala_fechamento_estado where estado = 'CONFIRMADO' and not sombra order by data, periodo_id limit 1) per,
       (select data from escala_fechamento_estado where estado <> 'CONFIRMADO' and not sombra order by data, periodo_id limit 1) dia_nc,
       (select periodo_id from escala_fechamento_estado where estado <> 'CONFIRMADO' and not sombra order by data, periodo_id limit 1) per_nc,
       (select usuario_id from perfis where perfil = 'comum2') u2;
grant select on esc to public;
select pg_temp.claims_de('admin');
alter table esc add column maq uuid, add column prod uuid, add column func uuid;
update esc set maq = (select m.id from maquinas m where m.ativo and not exists (select 1 from apontamentos_producao a where a.maquina_id = m.id and a.data = esc.dia and a.periodo_id = esc.per)
                        and exists (select 1 from roteiro_etapa_maquinas rem join roteiro_etapas re on re.id = rem.etapa_id join produtos p on p.id = re.produto_id and p.ativo and not exists (select 1 from produto_canonico c where c.produto_id = p.id)
                                     where rem.maquina_id = m.id and re.meta_m1 > 0 and re.meta_m2 > 0 and re.meta_m3 > 0 and re.meta_t1 > 0
                                       and (select count(*) from roteiro_etapas r2 join roteiro_etapa_maquinas x on x.etapa_id = r2.id where r2.produto_id = re.produto_id and x.maquina_id = m.id) = 1)
                      order by m.id limit 1),
               func = (select id from funcionarios_elegibilidade where ativo order by id limit 1);
update esc set prod = (select re.produto_id from roteiro_etapa_maquinas rem join roteiro_etapas re on re.id = rem.etapa_id join produtos p on p.id = re.produto_id and p.ativo and not exists (select 1 from produto_canonico c where c.produto_id = p.id)
                        where rem.maquina_id = esc.maq and re.meta_m1 > 0
                          and (select count(*) from roteiro_etapas r2 join roteiro_etapa_maquinas x on x.etapa_id = r2.id where r2.produto_id = re.produto_id and x.maquina_id = esc.maq) = 1
                        order by re.produto_id limit 1);
select pg_temp.como_teste();
select pg_temp.chk((select dia is not null and per is not null and dia_nc is not null and maq is not null and prod is not null from esc), 'pré: período CONFIRMADO, período não confirmado, máquina/produto livres');

create or replace function pg_temp.sql_reabrir(p_motivo text, p_dia date default null, p_per text default null) returns text language sql as $f$
  select format('(select row_to_json(x)::text from public.escala_fechamento_reabrir(%L,%L,%L,%L,60) x)', e.u2, coalesce(p_dia, e.dia), coalesce(p_per, e.per), p_motivo) from esc e;
$f$;
create or replace function pg_temp.sql_lanca(p_key text) returns text language sql as $f$
  select format('(public.registrar_apontamento_producao_retroativo(%L,%L,%L,10,0,%L,%L,%L)).id', e.maq, e.prod, e.func, p_key, e.dia, e.per) from esc e;
$f$;

-- ===== A: modo físico desligado (estado do backup) =====
select pg_temp.chk((select public.escala_fechamento_fisico_modo()) = 'desligado', 'A: modo físico de fechamento está DESLIGADO no backup');
select pg_temp.chk(pg_temp.valor_como('comum2', pg_temp.sql_reabrir('lançamento esquecido')) like 'ERRO[42501]: permission denied for function escala_fechamento_reabrir%', 'A: usuário logado não executa a RPC direto (só service_role)');
select pg_temp.chk(pg_temp.valor_como('anon', pg_temp.sql_reabrir('lançamento esquecido')) like 'ERRO[42501]: permission denied for function%', 'A: anon também não');
select pg_temp.chk(pg_temp.valor_como('service_role', pg_temp.sql_reabrir('lançamento esquecido')) like '%REABERTURA_INDISPONIVEL%', 'A: service_role recebe REABERTURA_INDISPONIVEL (modo desligado)');
select pg_temp.chk(pg_temp.valor_como('comum2', pg_temp.sql_lanca('00000000-0000-4000-8000-0000000e0001'), true) ~ '^[0-9a-f-]{36}$', 'A: com o modo desligado, lançar em período CONFIRMADO é aceito (sem trava de fechamento)');

-- ===== B: modo físico ligado (simulado só nesta transação) =====
update escala_parametros set valor = '"ativo"'::jsonb where chave = 'escala_fechamento_fisico_modo';
select pg_temp.chk((select public.escala_fechamento_fisico_modo()) = 'ativo', 'B: modo físico ligado (simulação)');
select pg_temp.chk(pg_temp.valor_como('comum2', pg_temp.sql_lanca('00000000-0000-4000-8000-0000000e0002'), true) like '%FECHAMENTO_PERIODO_EM_FECHAMENTO%', 'B: lançar em período CONFIRMADO é barrado (FECHAMENTO_PERIODO_EM_FECHAMENTO)');
select pg_temp.chk(pg_temp.valor_como('service_role', pg_temp.sql_reabrir('ok')) like '%REABERTURA_MOTIVO%', 'B: motivo curto recusado (REABERTURA_MOTIVO)');
select pg_temp.chk(pg_temp.valor_como('service_role', pg_temp.sql_reabrir('lançamento esquecido', (select dia_nc from esc), (select per_nc from esc))) like '%REABERTURA_PERIODO_NAO_CONFIRMADO%', 'B: período não confirmado não reabre');
create temp table r0 as select pg_temp.rastro() r, (select count(*) from escala_fechamento_aberturas) ab;
create temp table r1 as select pg_temp.valor_como('service_role', pg_temp.sql_reabrir('lançamento esquecido'))::jsonb j;
select pg_temp.chk((select j ? 'abertura_id' and (j->>'valido_ate')::timestamptz > now() and (j->>'renovada')::boolean = false from r1), 'B: reabertura criada (janela de 60 min, não renovada)');
select pg_temp.chk((select count(*) = 1 and bool_and(reaberto_por = (select u2 from esc) and motivo = 'lançamento esquecido') from escala_fechamento_reaberturas where abertura_id = (select (j->>'abertura_id')::uuid from r1)),
  'B: auditoria de reabertura (quem, motivo, validade)');
select pg_temp.chk(pg_temp.valor_como('comum2', pg_temp.sql_lanca('00000000-0000-4000-8000-0000000e0003'), true) ~ '^[0-9a-f-]{36}$', 'B: quem reabriu consegue lançar no período reaberto');
select pg_temp.chk(pg_temp.valor_como('comum', pg_temp.sql_lanca('00000000-0000-4000-8000-0000000e0004'), true) ~ '^[0-9a-f-]{36}$', 'B: a janela reaberta vale para qualquer usuário (regra: reabertura válida, não dono da janela)');
create temp table r2 as select pg_temp.valor_como('service_role', pg_temp.sql_reabrir('mais um ajuste'))::jsonb j;
select pg_temp.chk((select (j->>'renovada')::boolean from r2), 'B: reabrir de novo dentro da janela = renovação');
select pg_temp.chk(pg_temp.valor_como('service_role', format('public.escala_fechamento_abrir(%L,%L,%L,%L,%L,30,false)', date_trunc('week', (select dia from esc))::date, (select dia from esc), (select per from esc), (select u2 from esc), 'linha-de-base')) like '%FECHAMENTO_JA_CONFIRMADO%',
  'B: abrir novo fechamento num período já confirmado é recusado (FECHAMENTO_JA_CONFIRMADO)');
create temp table r9 as select pg_temp.rastro() r;
\echo '== rastro gerado pela reabertura (delta) =='
select pg_temp.delta((select r from r0), (select r from r9)) delta;

\echo '== CASOS (perfil | chamada | retorno) =='
select 'CASO|' || perfil || '|' || left(regexp_replace(chamada, '\s+', ' ', 'g'), 110) || '|' || case when retorno like '{%' then 'json{' || (select string_agg(k, ',' order by k) from jsonb_object_keys(retorno::jsonb) k) || '}' else left(regexp_replace(retorno, '\s+', ' ', 'g'), 170) end from casos order by ordem;

rollback;
