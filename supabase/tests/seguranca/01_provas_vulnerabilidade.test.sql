-- 01 — PROVAS DE VULNERABILIDADE (estado ATUAL do banco, sem nenhuma correção).
-- Cada "PASS: PROVA DE VULNERABILIDADE …" significa: a brecha EXISTE hoje (foi reproduzida).
-- Quando a correção for implantada, este arquivo passa a FALHAR — é o esperado (ver 02).
-- Só no banco isolado (trava em _comum.sql); tudo em BEGIN … ROLLBACK; sondas desfeitas na hora.
begin;
\ir _seg_comum.sql
\set fase hoje
\ir _matriz.sql

create or replace function pg_temp.ef(p_id text, p_perfil text) returns text language sql as $f$
  select efetivo from mat where id = p_id and perfil = p_perfil and fase = 'hoje';
$f$;

-- ===== P0 — exploráveis hoje pelas contas operacionais reais (comum/comum2) =====
select pg_temp.chk(pg_temp.ef('D01','comum') = 'PERMITIDO' and pg_temp.ef('D01','sem_perm') = 'PERMITIDO' and pg_temp.ef('D02','comum2') = 'PERMITIDO',
  'PROVA DE VULNERABILIDADE V01 [P0]: usuário sem "produtos" altera metas do roteiro e remove máquina elegível (roteiro_etapas / roteiro_etapa_maquinas)');
select pg_temp.chk(pg_temp.ef('D03','comum') = 'PERMITIDO' and pg_temp.ef('D04','comum2') = 'PERMITIDO' and pg_temp.ef('D05','sem_perm') = 'PERMITIDO' and pg_temp.ef('X03','comum') = 'PERMITIDO',
  'PROVA DE VULNERABILIDADE V02 [P0]: usuário sem "previsao" altera/apaga itens da previsão e cria/sobrescreve a previsão da semana (upsert_previsao_semana)');
select pg_temp.chk(pg_temp.ef('D06','comum') = 'PERMITIDO' and pg_temp.ef('D07','comum2') = 'PERMITIDO' and pg_temp.ef('D06','sem_perm') = 'PERMITIDO',
  'PROVA DE VULNERABILIDADE V03 [P0]: usuário sem "custo_hora" altera janelas de turno (periodos) e dias úteis (base do custo/hora e da Escala)');
select pg_temp.chk(pg_temp.ef('D17','comum') = 'PERMITIDO' and pg_temp.ef('X06','comum') = 'NEGADO' and pg_temp.ef('D16','comum2') = 'PERMITIDO',
  'PROVA DE VULNERABILIDADE V04 [P0]: usuário sem "producao_real_historico" APAGA apontamento por DELETE direto (a RPC de excluir recusa o mesmo usuário) e altera por UPDATE direto sem histórico');

-- UPDATE/DELETE direto não deixa rastro em apontamento_producao_historico (só registro_versoes, legível só por admin)
create temp table r_ap0 as select pg_temp.rastro() r;
select pg_temp.exec_como('comum', format('update public.apontamentos_producao set quantidade_produzida = quantidade_produzida where id = %L', (select apont from amostra_seg)), false);
select pg_temp.exec_como('comum', format('delete from public.apontamentos_producao where id = %L', (select apont from amostra_seg)), false);
create temp table r_ap1 as select pg_temp.rastro() r;
select 'RASTRO_V04|' || pg_temp.delta((select r from r_ap0), (select r from r_ap1))::text;
select pg_temp.chk(coalesce((pg_temp.delta((select r from r_ap0), (select r from r_ap1))->>'apontamento_producao_historico')::int, 0) = 0
                   and (pg_temp.delta((select r from r_ap0), (select r from r_ap1))->>'registro_versoes')::int >= 1
                   and not exists (select 1 from apontamentos_producao where id = (select apont from amostra_seg)),
  'PROVA DE VULNERABILIDADE V04b [P0]: o apontamento sumiu sem linha em apontamento_producao_historico (só registro_versoes, visível apenas a admin)');

-- ===== P1 =====
select pg_temp.chk(pg_temp.ef('X01','sem_perm') = 'PERMITIDO' and pg_temp.ef('X01','so_ausencias') = 'PERMITIDO' and pg_temp.ef('X01','so_previsao') = 'PERMITIDO',
  'PROVA DE VULNERABILIDADE V05 [P1]: usuário SEM nenhuma chave de Produção Real edita quantidade de apontamento pela RPC editar_apontamento_producao (SECURITY DEFINER sem checagem)');
select pg_temp.chk(pg_temp.ef('X02','sem_perm') = 'PERMITIDO' and pg_temp.ef('X02','so_previsao') = 'PERMITIDO',
  'PROVA DE VULNERABILIDADE V06 [P1]: usuário sem "producao_real_ocorrencias" abre ocorrência de máquina (gera indisponibilidade na Escala)');
select pg_temp.chk(pg_temp.ef('D12','sem_perm') = 'PERMITIDO' and pg_temp.ef('D13','comum') = 'PERMITIDO' and pg_temp.ef('D14','sem_perm') = 'PERMITIDO',
  'PROVA DE VULNERABILIDADE V07 [P1]: qualquer usuário ativo altera/apaga ocorrências de máquina e paradas de apontamento direto na tabela');
select pg_temp.chk(pg_temp.ef('D15','sem_perm') = 'PERMITIDO',
  'PROVA DE VULNERABILIDADE V08 [P1]: usuário sem nenhuma chave insere apontamento direto na tabela (a RLS só exige usuário ativo)');
select pg_temp.chk(pg_temp.ef('D18','comum2') = 'PERMITIDO' and pg_temp.ef('X07','comum2') = 'NEGADO',
  'PROVA DE VULNERABILIDADE V09 [P1]: usuário sem "ausencias_funcionarios" grava ausência direto na tabela, embora a RPC o recuse');
select pg_temp.chk(pg_temp.ef('D19','sem_perm') = 'PERMITIDO' and pg_temp.ef('D20','sem_perm') = 'PERMITIDO',
  'PROVA DE VULNERABILIDADE V10 [P1]: histórico de apontamento/ausência aceita linha com AUTOR de outro usuário (trilha falsificável)');
-- auditoria: o autor ("quem") é texto livre vindo do navegador
select pg_temp.exec_como('sem_perm', 'insert into public.auditoria (quem, acao, usuario_afetado) values (''Administrador do sistema'', ''SEG: concedeu permissão financeiro'', null)', false);
select pg_temp.chk(exists (select 1 from auditoria where quem = 'Administrador do sistema' and acao = 'SEG: concedeu permissão financeiro'),
  'PROVA DE VULNERABILIDADE V11 [P1]: usuário sem permissão grava linha de auditoria em nome de outra pessoa ("quem" livre)');
-- custo/hora (salários + custos fixos) sem checagem nenhuma — nem de usuário ativo
select pg_temp.chk(pg_temp.ef('X04','inativo') = 'PERMITIDO' and pg_temp.ef('X04','estranho') = 'PERMITIDO' and pg_temp.ef('X04','sem_perm') = 'PERMITIDO' and pg_temp.ef('X04','so_previsao') = 'PERMITIDO',
  'PROVA DE VULNERABILIDADE V12 [P1]: custo/hora (derivado de salários e custos fixos) é calculado para usuário inativo, conta sem cadastro e usuário sem chave');
-- derivação: com uma operação sem funcionários, a função devolve (folha + custos fixos) / horas da empresa
create temp table deriv as select pg_temp.valor_como('estranho', 'public.calcular_custo_hora_operacao_vigente(''00000000-0000-4000-8000-00000000dead'')') v;
select pg_temp.chk((select abs(v::numeric * (select sum(greatest(extract(epoch from (fim - inicio)), 0) / 3600) from periodos)
                                        * (select dias_uteis from configuracoes_empresa limit 1) * (select count(*) from funcionarios where ativo)
                     - ((select coalesce(sum(valor), 0) from fixed_costs where ativo)
                        + (select coalesce(sum(f.salario_base + coalesce((select sum(valor) from funcionario_custos c where c.funcionario_id = f.id), 0)), 0) from funcionarios f where f.ativo))) < 1
                     from deriv),
  'PROVA DE VULNERABILIDADE V12b [P1]: a partir do custo/hora devolvido a uma conta sem cadastro dá para recompor o TOTAL mensal de folha + custos fixos (diferença < R$ 1; valor não exibido)');

-- ===== P2 =====
select pg_temp.chk(pg_temp.ef('L07','inativo') = 'PERMITIDO' and pg_temp.ef('L07','estranho') = 'PERMITIDO' and pg_temp.ef('L07','sem_perm') = 'PERMITIDO'
                   and (pg_temp.ef('L08','sem_perm') = 'PERMITIDO' or (select count(*) from escala_wip_erro) = 0),
  'PROVA DE VULNERABILIDADE V13 [P2]: views de fechamento/WIP (sem security_invoker) legíveis por inativo, conta sem cadastro e usuário sem chave da Escala');
select pg_temp.chk(pg_temp.ef('D08','sem_perm') = 'PERMITIDO' and pg_temp.ef('D09','sem_perm') = 'PERMITIDO' and pg_temp.ef('D10','comum') = 'PERMITIDO' and pg_temp.ef('D11','comum') = 'PERMITIDO',
  'PROVA DE VULNERABILIDADE V14 [P2]: qualquer usuário ativo cria categorias/operações e altera operações e motivos de parada');
select pg_temp.chk(pg_temp.ef('L04','sem_perm') = 'PERMITIDO' and pg_temp.ef('L04','so_ausencias') = 'PERMITIDO' and pg_temp.ef('L05','sem_perm') = 'PERMITIDO',
  'PROVA DE VULNERABILIDADE V15 [P2]: preço de venda (produtos.valor_unitario, previsao_itens.valor_unitario) legível por usuário sem nenhuma chave');
-- riscos potenciais (não alcançáveis pela API REST, mas o privilégio existe)
select pg_temp.chk(pg_temp.ef('D22','anon') = 'PERMITIDO' and pg_temp.ef('D22','sem_perm') = 'PERMITIDO',
  'PROVA DE RISCO R01 [P2]: anon e authenticated têm TRUNCATE (que ignora RLS) — TRUNCATE auditoria executado como anon dentro do teste');
select pg_temp.chk(has_function_privilege('anon', 'public.upsert_previsao_semana(date,jsonb,jsonb,jsonb,jsonb,jsonb)', 'execute')
                   and (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and has_function_privilege('anon', p.oid, 'execute')) >= 30,
  'PROVA DE RISCO R02 [P2]: anon (visitante sem login) tem EXECUTE em 30+ funções do public, inclusive upsert_previsao_semana');
select pg_temp.chk(pg_temp.exec_como('admin', 'update public.usuarios set papel = ''usuario'' where papel = ''admin''') = 'ok:' || (select count(*) from usuarios where papel = 'admin'),
  'PROVA DE RISCO R03 [P2]: um admin consegue rebaixar TODOS os administradores (proteção do último admin só na UI)');

-- ===== Efeito colateral: a fila da Escala =====
create temp table r_fila0 as select (select count(*) from escala_producao_eventos) n, (select count(*) from escala_recurso_indisponivel) ind;
select pg_temp.valor_como('sem_perm', (select sql from sondas where id = 'X02'));   -- ocorrência aberta por quem não tem a chave (fica na transação)
select pg_temp.exec_como('comum', format('update public.previsao_itens set valor_unitario = valor_unitario + 0.01 where previsao_id = (select id from public.previsoes order by semana_inicio desc limit 1)'), false);
\echo '== EFEITO NA ESCALA (eventos na fila, indisponibilidades) após ações de quem não tem a chave =='
select 'FILA|eventos_delta=' || ((select count(*) from escala_producao_eventos) - (select n from r_fila0)) || '|indisponibilidades_delta=' || ((select count(*) from escala_recurso_indisponivel) - (select ind from r_fila0))
    || '|operacao_manual=' || coalesce(public.escala_operacao_manual()::text, 'null');

-- ===== Extensão: contas REAIS que poderiam explorar cada brecha (sem nomes) =====
\echo '== EXTENSAO (EXT|sonda|usuarios_reais_ativos_nao_admin_sem_a_chave|admins_ativos|usuarios_inativos|contas_auth_sem_cadastro) =='
select 'EXT|' || s.id || '|' ||
       (select count(*) from usuarios u where u.ativo and u.papel <> 'admin' and u.id::text not like '00000000-0000-4000-8000-%'
          and not (coalesce(s.chaves, '{}') && coalesce((select array_agg(permissao) from usuario_permissoes up where up.usuario_id = u.id), '{}'))) || '|' ||
       (select count(*) from usuarios u where u.ativo and u.papel = 'admin' and u.id::text not like '00000000-0000-4000-8000-%') || '|' ||
       (select count(*) from usuarios u where not u.ativo and u.id::text not like '00000000-0000-4000-8000-%') || '|' ||
       (select count(*) from auth.users a where a.id::text not like '00000000-0000-4000-8000-%' and not exists (select 1 from usuarios u where u.auth_user_id = a.id))
  from sondas s where s.classe like 'Vulnerab%' order by s.id;
\echo '== CONJUNTOS DE PERMISSAO REAIS (CONJ|papel|ativo|chaves|n) =='
select 'CONJ|' || papel || '|' || ativo || '|' || chaves || '|' || count(*) from (
  select u.papel, u.ativo, coalesce((select string_agg(permissao, ' ' order by permissao) from usuario_permissoes p where p.usuario_id = u.id), '(nenhuma)') chaves
    from usuarios u where u.id::text not like '00000000-0000-4000-8000-%') x group by papel, ativo, chaves order by 1;

\echo '== RESUMO (RES|situacao|celulas) =='
select 'RES|' || situacao || '|' || count(*) from mat group by situacao order by 1;

rollback;
