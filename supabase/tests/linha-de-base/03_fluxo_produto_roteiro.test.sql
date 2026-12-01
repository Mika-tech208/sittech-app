-- 03 — Fluxo: criar produto + roteiro (como useProdutos faz: insert em produtos, roteiro_etapas, roteiro_etapa_maquinas)
-- e editar com a RPC atualizar_produto_com_roteiro; ativar/desativar produto.
begin;
\ir _comum.sql

create temp table esc as select
  (select id from operacoes order by id limit 1) op1,
  (select id from operacoes order by id offset 1 limit 1) op2,
  (select id from maquinas where ativo order by id limit 1) maq1,
  (select id from maquinas where ativo order by id offset 1 limit 1) maq2,
  '00000000-0000-4000-8000-0000000d0001'::uuid prod,
  '00000000-0000-4000-8000-0000000d0011'::uuid et1;
grant select on esc to public;
create temp table r0 as select pg_temp.rastro() r;

-- recusas na criação
select pg_temp.chk(pg_temp.exec_como('anon', format('insert into public.produtos (id, nome, valor_unitario) values (%L, %L, 1)', (select prod from esc), 'LB produto anon'))
                   like 'ERRO[42501]: permission denied for table produtos%', 'anon: criar produto recusado (sem GRANT)');
select pg_temp.chk(pg_temp.exec_como('comum', format('insert into public.produtos (id, nome, valor_unitario) values (%L, %L, 1)', (select prod from esc), 'LB produto comum'))
                   like 'ERRO[42501]: new row violates row-level security policy for table "produtos"%', 'comum (sem "produtos"): criar produto recusado pela RLS');

-- criação pelo admin (3 inserts, mesma sequência do hook)
select pg_temp.chk(pg_temp.exec_como('admin', format('insert into public.produtos (id, nome, referencia, valor_unitario, prioridade) values (%L, %L, %L, 0.25, %L)', (select prod from esc), 'LB Produto Teste', 'LB-001', 'alta'), false) = 'ok:1', 'admin: produto criado');
select pg_temp.chk(pg_temp.exec_como('admin', format('insert into public.roteiro_etapas (id, produto_id, operacao_id, ordem, meta_m1, meta_m2, meta_m3, meta_t1, meta_t2, meta_t3) values (%L, %L, %L, 1, 100, 100, 95, 85, 85, 85)', (select et1 from esc), (select prod from esc), (select op1 from esc)), false) = 'ok:1', 'admin: etapa 1 do roteiro criada');
select pg_temp.chk(pg_temp.exec_como('admin', format('insert into public.roteiro_etapa_maquinas (etapa_id, maquina_id) values (%L, %L)', (select et1 from esc), (select maq1 from esc)), false) = 'ok:1', 'admin: máquina elegível vinculada à etapa 1');
select pg_temp.chk((select ativo and prioridade = 'alta' and valor_unitario = 0.25 from produtos where id = (select prod from esc)), 'produto gravado ativo, prioridade e valor corretos');

-- edição via RPC (renomeia, muda metas, acrescenta etapa 2 com máquina 2)
create temp table r_ed as select pg_temp.valor_como('admin', format('public.atualizar_produto_com_roteiro(%L, %L, %L, 0.30, %L, %L::jsonb)', (select prod from esc), 'LB Produto Teste v2', 'LB-002', 'media',
  json_build_array(
    json_build_object('id', (select et1 from esc), 'operacao_id', (select op1 from esc), 'ordem', 1, 'meta_m1', 120, 'meta_m2', 120, 'meta_m3', 110, 'meta_t1', 100, 'meta_t2', 100, 'meta_t3', 100, 'maquinas_ids', json_build_array((select maq1 from esc))),
    json_build_object('operacao_id', (select op2 from esc), 'ordem', 2, 'meta_m1', 50, 'meta_m2', 50, 'meta_m3', 50, 'meta_t1', 50, 'meta_t2', 50, 'meta_t3', 50, 'maquinas_ids', json_build_array((select maq2 from esc))))::text)) v;
select pg_temp.chk((select v from r_ed) = '', 'admin: atualizar_produto_com_roteiro executou');
select pg_temp.chk((select nome = 'LB Produto Teste v2' and referencia = 'LB-002' and valor_unitario = 0.30 and prioridade = 'media' from produtos where id = (select prod from esc))
               and (select count(*) from roteiro_etapas where produto_id = (select prod from esc)) = 2
               and (select meta_m1 from roteiro_etapas where id = (select et1 from esc)) = 120
               and (select count(*) from roteiro_etapa_maquinas rem join roteiro_etapas re on re.id = rem.etapa_id where re.produto_id = (select prod from esc)) = 2,
  'edição aplicada: dados do produto, metas da etapa 1 (mesmo id), etapa 2 nova com máquina');
-- remover a etapa 2 (payload só com a 1) — a ordem é renumerada sem conflito
create temp table r_ed2 as select pg_temp.valor_como('admin', format('public.atualizar_produto_com_roteiro(%L, %L, %L, 0.30, %L, %L::jsonb)', (select prod from esc), 'LB Produto Teste v2', 'LB-002', 'media',
  json_build_array(json_build_object('id', (select et1 from esc), 'operacao_id', (select op1 from esc), 'ordem', 1, 'meta_m1', 120, 'meta_m2', 120, 'meta_m3', 110, 'meta_t1', 100, 'meta_t2', 100, 'meta_t3', 100, 'maquinas_ids', json_build_array((select maq1 from esc))))::text)) v;
select pg_temp.chk((select v from r_ed2) = '' and (select count(*) from roteiro_etapas where produto_id = (select prod from esc)) = 1, 'edição: etapa removida do payload é apagada');

-- comum tentando editar: o UPDATE em produtos não acha a linha (RLS) e a RPC responde "não encontrado"
create temp table r_cm as select pg_temp.valor_como('comum', format('public.atualizar_produto_com_roteiro(%L, %L, null, 1, %L, %L::jsonb)', (select prod from esc), 'LB hack', 'baixa', '[]'), true) v;
select pg_temp.chk((select v from r_cm) like '%Produto % não encontrado%', 'comum: atualizar_produto_com_roteiro recusado com "Produto ... não encontrado" (RLS de produtos)');
-- ... mas o roteiro em si é gravável por qualquer usuário ativo (achado)
select pg_temp.chk(pg_temp.exec_como('sem_perm', format('update public.roteiro_etapas set meta_m1 = 1 where id = %L', (select et1 from esc))) = 'ok:1',
  'ACHADO-BASE: usuário ativo SEM permissão "produtos" altera metas do roteiro direto na tabela roteiro_etapas');
select pg_temp.chk(pg_temp.exec_como('sem_perm', format('delete from public.roteiro_etapa_maquinas where etapa_id = %L', (select et1 from esc))) = 'ok:1',
  'ACHADO-BASE: usuário ativo SEM permissão "produtos" remove máquina elegível do roteiro');

-- ativar/desativar (update ativo) e excluir
select pg_temp.chk(pg_temp.exec_como('comum', format('update public.produtos set ativo = false where id = %L', (select prod from esc))) = 'ok:0', 'comum: desativar produto não afeta nenhuma linha (RLS)');
select pg_temp.chk(pg_temp.exec_como('admin', format('update public.produtos set ativo = false where id = %L', (select prod from esc)), false) = 'ok:1', 'admin: desativa produto (1 linha)');
select pg_temp.chk(not (select ativo from produtos where id = (select prod from esc)), 'produto ficou inativo');
select pg_temp.chk(pg_temp.exec_como('admin', format('delete from public.produtos where id = (select produto_id from public.apontamentos_producao where produto_id is not null order by data desc limit 1)')) like 'ERRO[23503]%',
  'admin: excluir produto com apontamentos é barrado por FK (histórico preservado)');

create temp table r9 as select pg_temp.rastro() r;
\echo '== rastro gerado pelo fluxo produto/roteiro (delta) =='
select pg_temp.delta((select r from r0), (select r from r9)) delta;
select pg_temp.chk(pg_temp.delta((select r from r0), (select r from r9)) = '{}'::jsonb,
  'ACHADO-BASE: criar/editar/desativar produto e roteiro NÃO gera nenhuma linha de auditoria (auditoria, registro_versoes, eventos)');

\echo '== CASOS (perfil | chamada | retorno) =='
select 'CASO|' || perfil || '|' || left(regexp_replace(chamada, '\s+', ' ', 'g'), 110) || '|' || case when retorno like '{%' then 'json{' || (select string_agg(k, ',' order by k) from jsonb_object_keys(retorno::jsonb) k) || '}' else left(regexp_replace(retorno, '\s+', ' ', 'g'), 170) end from casos order by ordem;

rollback;
