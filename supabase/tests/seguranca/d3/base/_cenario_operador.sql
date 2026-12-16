-- CÓPIA (D3, Fase 10) da cópia da Fase 9 Frente C (analise/fase9-auditoria-historica 817f6e5), que veio de chore/precision-ui-fase0 (e931c28). Mudanças: trava que aceita sittech_f9_ana_* e sittech_f10_aud_*; no _cenario_operador, as colunas txid/apontamento_ref fora da foto do histórico e S8 (abrir ocorrência) na máquina elegível do S3 (com a base de 01/12, maq2 não tem etapa elegível para o produto; assim o S9 também cria a parada no apontamento do S3).
-- R2 / cenário do OPERADOR (incluído por 02_r2_operadores.test.sql, dentro de um savepoint desfeito em seguida).
-- Variável psql :op = perfil de teste ('comum' = operador com Ausências; 'comum2' = operador com Fechamento).
-- Executa, COMO o operador (papel authenticated + JWT dele), tudo o que as telas dele gravam e leem:
--   lançar (tempo real), retroativo com refugo e parada, sem produção (tempo real e retroativo), editar produção,
--   editar sem produção, converter sem produção → produção, ocorrência (abrir/encerrar), ausência (registrar/editar,
--   atraso abrir/encerrar — só quem tem Ausências) e as leituras de Realizados/painel/trechos/ausências/ocorrências.
-- Deixa em :cap a fotografia do que foi GRAVADO (todas as colunas, inclusive custo/hora e preço congelados, lidas
-- como superusuário) + o md5 de cada LEITURA feita como o operador, com os ids trocados por rótulos.
-- now() é o mesmo em todas as execuções (mesma transação): carimbos de hora saem iguais.
truncate cen;
select pg_temp.cen_rpc('S1 retroativo produção (m1, refugo, parada)', :'op', format(
  '(select ''ok|'' || r.id from public.registrar_apontamento_producao_retroativo(%L,%L,%L,1500,15,%L,%L,''m1'',''r2 cenário'',%L::jsonb) r)',
  e.maq, e.prod, e.func, '00000000-0000-4000-8000-0000000e0001', e.dia, jsonb_build_array(jsonb_build_object('motivo_id', e.motivo, 'minutos', 5, 'descricao', 'r2 parada')))) from esc15 e;
select pg_temp.cen_rpc('S2 retroativo sem produção (m2)', :'op', format(
  '(select ''ok|'' || r.id from public.registrar_sem_producao_retroativo(%L,''falta_material'',%L,%L,''m2'',null) r)',
  e.maq, '00000000-0000-4000-8000-0000000e0002', e.dia)) from esc15 e;
select pg_temp.cen_rpc('S3 tempo real produção', :'op', format(
  '(select ''ok|'' || r.id from public.registrar_apontamento_producao(%L,%L,%L,40,1,%L,''r2 tempo real'') r)',
  e.maq, e.prod, e.func2, '00000000-0000-4000-8000-0000000e0003')) from esc15 e;
select pg_temp.cen_rpc('S4 tempo real sem produção', :'op', format(
  '(select ''ok|'' || r.id from public.registrar_sem_producao(%L,''sem_programacao'',%L,null) r)',
  e.maq2, '00000000-0000-4000-8000-0000000e0004')) from esc15 e;
select pg_temp.cen_rpc('S5 editar produção (troca de produto: preço e custo recongelados)', :'op', format(
  '(select ''ok|'' || r.id from public.editar_apontamento_producao(%L,%L,%L,1600,16,''r2 correção'') r)',
  (select id from cen where rotulo like 'S1 %'), e.prod2, e.func)) from esc15 e;
select pg_temp.cen_rpc('S6 converter sem produção → produção', :'op', format(
  '(select ''ok|'' || r.id from public.converter_apontamento_sem_producao_para_producao(%L,%L,%L,50,0,''r2 conversão'') r)',
  (select id from cen where rotulo like 'S2 %'), e.prod, e.func)) from esc15 e;
select pg_temp.cen_rpc('S7 editar sem produção', :'op', format(
  '(select ''ok|'' || r.id from public.editar_apontamento_sem_producao(%L,''outro'',''r2 motivo'',''r2 descrição'') r)',
  (select id from cen where rotulo like 'S4 %'))) from esc15 e;
select pg_temp.cen_rpc('S8 abrir ocorrência (parada de máquina)', :'op', format(
  '(select ''ok|'' || r.id from public.abrir_ocorrencia_maquina(%L,%L,%L,%L,''r2 ocorrência'') r)',
  e.maq, e.prod, e.func, (select id from motivos_parada where ativo and vinculavel_ocorrencia order by id limit 1))) from esc15 e;
select pg_temp.cen_rpc('S9 encerrar ocorrência', :'op', format(
  '(select ''ok|'' || r.id from public.encerrar_ocorrencia_maquina(%L,''r2 solução'') r)', (select id from cen where rotulo like 'S8 %')));
-- Ausências: só para quem tem a chave (o outro operador recebe a MESMA recusa antes e depois: comparada também)
select pg_temp.cen_rpc('A1 registrar ausência (falta dia inteiro, retroativa)', :'op', format(
  '(select ''ok|'' || r.id from public.registrar_ausencia_funcionario(%L,%L,''falta_dia_inteiro'',null,null,528,''r2 ausência'',%L) r)',
  e.func2, e.dia, '00000000-0000-4000-8000-0000000e0011')) from esc15 e;
select pg_temp.cen_rpc('A2 editar ausência', :'op', format(
  '(select ''ok|'' || r.id from public.editar_ausencia_funcionario(%L,''falta_justificada'',null,null,528,''r2 ausência editada'',''r2 motivo'') r)',
  (select id from cen where rotulo like 'A1 %')));
select pg_temp.cen_rpc('A3 abrir atraso (hoje)', :'op', format(
  '(select ''ok|'' || r.id from public.abrir_atraso_funcionario(%L,%L,%L::time,''r2 atraso'',%L) r)',
  e.func, (public._agora() at time zone 'America/Sao_Paulo')::date, (select inicio from periodos where id = 'm1'), '00000000-0000-4000-8000-0000000e0013')) from esc15 e;
select pg_temp.cen_rpc('A4 encerrar atraso', :'op', format(
  '(select ''ok|'' || r.id from public.encerrar_atraso_funcionario(%L,%L::time) r)',
  (select id from cen where rotulo like 'A3 %'), (select inicio + interval '20 minutes' from periodos where id = 'm1')));

-- Leituras das telas do operador (Apontamento, Realizados, painel, Ausências, ocorrências): md5 do que ELE recebe
create temp table if not exists cen_leit (rotulo text primary key, valor text);
grant all on cen_leit to public;
truncate cen_leit;
insert into cen_leit select l, pg_temp.valor_como(:'op', x) from (values
  ('L1 Realizados (select da tela + embeds)', '(select md5(coalesce(string_agg(to_jsonb(t)::text, ''|'' order by to_jsonb(t)::text), '''')) from (select a.data, a.periodo_id, a.maquina_id, a.produto_id, a.funcionario_id, a.quantidade_produzida, a.quantidade_refugo, a.status, a.motivo_sem_producao, a.descricao_sem_producao, a.observacao, a.meta_periodo_vigente, a.duracao_periodo_horas_vigente, (select m.nome from public.maquinas m where m.id = a.maquina_id) mq, (select p.nome from public.produtos p where p.id = a.produto_id) pr, (select pe.nome from public.periodos pe where pe.id = a.periodo_id) pe, (select jsonb_agg(ap.minutos order by ap.minutos) from public.apontamento_paradas ap where ap.apontamento_id = a.id) par from public.apontamentos_producao a where a.data >= current_date - 40) t)'),
  ('L2 painel (status por máquina)', '(select md5(coalesce(string_agg(x, ''|'' order by x), '''')) from (select concat_ws('';'', a.maquina_id, a.status, a.quantidade_produzida, a.motivo_sem_producao, (select p.nome from public.produtos p where p.id = a.produto_id)) x from public.apontamentos_producao a where a.data >= current_date - 2) y)'),
  ('L3 trechos de ocorrência sem apontamento', '(select md5(coalesce(string_agg(to_jsonb(t)::text, ''|'' order by to_jsonb(t)::text), '''')) from public.obter_trechos_ocorrencia_sem_apontamento(current_date - 30, current_date) t)'),
  ('L4 ausências', '(select md5(coalesce(string_agg(x, ''|'' order by x), '''')) from (select (to_jsonb(t) - ''id'')::text x from public.ausencias_funcionarios t) y)'),
  ('L5 ocorrências', '(select md5(coalesce(string_agg(x, ''|'' order by x), '''')) from (select (to_jsonb(t) - ''id'')::text x from public.ocorrencias_maquina t) y)'),
  ('L6 paradas do apontamento', '(select md5(coalesce(string_agg(x, ''|'' order by x), '''')) from (select (to_jsonb(t) - ''id'' - ''apontamento_id'' - ''ocorrencia_id'')::text x from public.apontamento_paradas t) y)'),
  ('L7 período agora', '(select periodo_id from public.resolver_periodo_por_horario((select h from v15_agora)))'),
  ('L8 cadastros (máquinas, produtos id/nome, funcionários elegíveis, motivos, roteiro)', '(select md5(concat((select string_agg(to_jsonb(m)::text, ''|'' order by m.id) from public.maquinas m), (select string_agg(p.id || p.nome, ''|'' order by p.id) from public.produtos p), (select string_agg(to_jsonb(f)::text, ''|'' order by f.id) from public.funcionarios_elegibilidade f), (select string_agg(to_jsonb(mp)::text, ''|'' order by mp.id) from public.motivos_parada mp), (select string_agg(re.id::text || re.produto_id || re.operacao_id, ''|'' order by re.id) from public.roteiro_etapas re))))')
) v(l, x);

select jsonb_build_object(
  'apontamentos', (select jsonb_agg(to_jsonb(a) - 'id' order by a.idempotency_key) from apontamentos_producao a where a.idempotency_key::text like '00000000-0000-4000-8000-0000000e000%'),
  'paradas', (select jsonb_agg(to_jsonb(p) - 'id' - 'apontamento_id' order by a.idempotency_key, p.minutos, p.descricao)
                from apontamento_paradas p join apontamentos_producao a on a.id = p.apontamento_id where a.idempotency_key::text like '00000000-0000-4000-8000-0000000e000%'),
  'historico', (select jsonb_agg(to_jsonb(h) - 'id' - 'apontamento_id' - 'txid' - 'apontamento_ref' order by h.alterado_em, coalesce(h.motivo, ''), (coalesce(h.dados_novos, '{}') - 'id')::text, (coalesce(h.dados_anteriores, '{}') - 'id')::text)
                  from apontamento_producao_historico h where h.apontamento_id in (select id from cen where id is not null)),
  'ocorrencias', (select jsonb_agg(to_jsonb(o) - 'id' order by o.criado_em) from ocorrencias_maquina o where o.descricao = 'r2 ocorrência'),
  'ausencias', (select jsonb_agg(to_jsonb(a) - 'id' order by a.idempotency_key) from ausencias_funcionarios a where a.idempotency_key::text like '00000000-0000-4000-8000-0000000e001%'),
  'ausencia_hist', (select jsonb_agg(to_jsonb(h) - 'id' - 'ausencia_id' order by h.alterado_em, coalesce(h.motivo, ''), h.origem, (coalesce(h.dados_novos, '{}') - 'id')::text, (coalesce(h.dados_anteriores, '{}') - 'id')::text) from ausencia_funcionario_historico h where h.ausencia_id in (select id from cen where id is not null)),
  'rastro', pg_temp.rastro(),
  'retornos', (select jsonb_object_agg(split_part(rotulo, ' ', 1), case when retorno ~ '^ERRO' then retorno else 'ok' end) from cen),
  'leituras', (select jsonb_object_agg(rotulo, valor) from cen_leit),
  'custo_congelado_nao_nulo', (select count(custo_hora_operacao_vigente) from apontamentos_producao a where a.idempotency_key::text like '00000000-0000-4000-8000-0000000e000%' and a.status = 'produzindo'),
  'preco_congelado_nao_nulo', (select count(valor_unitario_produto_vigente) from apontamentos_producao a where a.idempotency_key::text like '00000000-0000-4000-8000-0000000e000%' and a.status = 'produzindo'))::text as cap0 \gset
select pg_temp.rotular(:'cap0') as cap \gset
