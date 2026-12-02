-- V15 — cenário de lançamento executado como as contas da tela (incluído 2× por 02: SEM e COM o V15, cada vez
-- dentro de um savepoint desfeito em seguida). Deixa em :cap a fotografia do que foi GRAVADO (linhas, paradas,
-- histórico, rastro) com os ids trocados por rótulos, e em :ret o que cada RPC DEVOLVEU (preço visível ou não).
-- Requer: esc15 e a tabela cen (criadas antes do savepoint). Como tudo roda na mesma transação, now() é o mesmo
-- nas duas execuções — hora_lancamento/criado_em/alterado_em saem iguais.
select pg_temp.cen_rpc('S1 retroativo produção (m1, com parada)', 'comum', format(
  '(select (r.valor_unitario_produto_vigente is not null)::text || ''|'' || r.id from public.registrar_apontamento_producao_retroativo(%L,%L,%L,1500,15,%L,%L,''m1'',''v15 cenário'',%L::jsonb) r)',
  e.maq, e.prod, e.func, '00000000-0000-4000-8000-0000000e0001', e.dia, jsonb_build_array(jsonb_build_object('motivo_id', e.motivo, 'minutos', 5, 'descricao', 'v15 parada')))) from esc15 e;
select pg_temp.cen_rpc('S2 retroativo sem produção (m2)', 'comum', format(
  '(select (r.valor_unitario_produto_vigente is not null)::text || ''|'' || r.id from public.registrar_sem_producao_retroativo(%L,''falta_material'',%L,%L,''m2'',null) r)',
  e.maq, '00000000-0000-4000-8000-0000000e0002', e.dia)) from esc15 e;
select pg_temp.cen_rpc('S3 tempo real produção', 'comum', format(
  '(select (r.valor_unitario_produto_vigente is not null)::text || ''|'' || r.id from public.registrar_apontamento_producao(%L,%L,%L,40,1,%L,''v15 tempo real'') r)',
  e.maq, e.prod, e.func2, '00000000-0000-4000-8000-0000000e0003')) from esc15 e;
select pg_temp.cen_rpc('S4 tempo real sem produção', 'comum', format(
  '(select (r.valor_unitario_produto_vigente is not null)::text || ''|'' || r.id from public.registrar_sem_producao(%L,''sem_programacao'',%L,null) r)',
  e.maq2, '00000000-0000-4000-8000-0000000e0004')) from esc15 e;
select pg_temp.cen_rpc('S5 editar produção (troca para prod2: preço recongelado)', 'comum', format(
  '(select (r.valor_unitario_produto_vigente is not null)::text || ''|'' || r.id from public.editar_apontamento_producao(%L,%L,%L,1600,16,''v15 correção'') r)',
  (select id from cen where rotulo like 'S1%'), e.prod2, e.func)) from esc15 e;
select pg_temp.cen_rpc('S6 converter sem produção → produção', 'comum', format(
  '(select (r.valor_unitario_produto_vigente is not null)::text || ''|'' || r.id from public.converter_apontamento_sem_producao_para_producao(%L,%L,%L,50,0,''v15 conversão'') r)',
  (select id from cen where rotulo like 'S2%'), e.prod, e.func)) from esc15 e;
select pg_temp.cen_rpc('S7 editar sem produção', 'comum', format(
  '(select (r.valor_unitario_produto_vigente is not null)::text || ''|'' || r.id from public.editar_apontamento_sem_producao(%L,''outro'',''v15 motivo'',''v15 descrição'') r)',
  (select id from cen where rotulo like 'S4%'))) from esc15 e;
select pg_temp.cen_rpc('S8 excluir (so_historico)', 'so_historico', format('(select ''excluido|'' || %L from public.excluir_apontamento_producao(%L))',
  (select id from cen where rotulo like 'S3%'), (select id from cen where rotulo like 'S3%')));

select pg_temp.cen_captura() as cap \gset
select string_agg(split_part(rotulo, ' ', 1) || '=' || coalesce(split_part(retorno, '|', 1), '?'), '; ' order by rotulo) as ret from cen \gset
