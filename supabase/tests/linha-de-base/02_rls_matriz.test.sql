-- 02 — Matriz RLS: para cada tabela principal e cada perfil, o que LER / INSERIR / ALTERAR / EXCLUIR realmente faz.
-- Sondas genéricas, cada uma desfeita na hora (subtransação):
--   LER     : select count(*)            -> nº de linhas visíveis, ou ERRO
--   INSERIR : insert de uma cópia de uma linha existente (capturada como superusuário)
--   ALTERAR : update <pk> = <pk> na mesma linha (por ctid)
--   EXCLUIR : delete da mesma linha (por ctid)
-- Classificação: NEG_GRANT (sem privilégio na tabela), NEG_RLS (política barrou / 0 linhas afetadas),
-- OK (gravou), OK_RLS* (a política deixou passar e quem barrou depois foi constraint/trigger — conta como permitido pela RLS).
begin;
\ir _comum.sql

create temp table alvos (tabela text primary key, pk text);
insert into alvos values
 ('produtos','id'),('roteiro_etapas','id'),('roteiro_etapa_maquinas','etapa_id'),('maquinas','id'),('operacoes','id'),('motivos_parada','id'),('periodos','id'),
 ('funcionarios','id'),('funcionario_custos','id'),('fixed_costs','id'),('faturamentos','id'),('receitas','id'),('variable_entries','id'),('configuracoes_empresa','id'),
 ('previsoes','id'),('previsao_itens','id'),('previsao_equipe_semana','previsao_id'),('previsao_encerramentos','id'),
 ('apontamentos_producao','id'),('apontamento_paradas','id'),('apontamento_producao_historico','id'),('apontamento_regularizacao_historica','id'),
 ('ocorrencias_maquina','id'),('ausencias_funcionarios','id'),('jornada_oficial_ausencias','id'),
 ('escala_producao_alocacoes','data'),('escala_producao_dias','data'),('escala_recurso_indisponivel','id'),('escala_producao_eventos','id'),('escala_parametros','chave'),
 ('escala_fechamentos','id'),('escala_relatorios','id'),('wip_controle','id'),
 ('usuarios','id'),('usuario_permissoes','usuario_id'),('auditoria','id'),('registro_versoes','id'),('funcionario_situacao_historico','id'),('push_subscriptions','id');

-- confere a coluna pk informada (falha cedo se o esquema mudar)
select pg_temp.chk(not exists (select 1 from alvos a where not exists (select 1 from information_schema.columns c where c.table_schema='public' and c.table_name=a.tabela and c.column_name=a.pk)),
                   'pré: todas as tabelas-alvo e colunas-chave existem');

-- uma linha-amostra por tabela (como superusuário), copiada para tabela temporária legível por todos
create temp table amostra (tabela text primary key, ctid_txt text, n_total bigint);
do $$ declare r record; v_ctid text; v_n bigint; begin
  for r in select * from alvos loop
    execute format('select ctid::text from public.%I order by ctid limit 1', r.tabela) into v_ctid;
    execute format('select count(*) from public.%I', r.tabela) into v_n;
    insert into amostra values (r.tabela, v_ctid, v_n);
    execute format('create temp table %I as select * from public.%I where ctid::text = %L', 'cp_' || r.tabela, r.tabela, v_ctid);
    execute format('grant select on %I to public', 'cp_' || r.tabela);
  end loop;
end $$;
grant select on alvos, amostra to public;

create or replace function pg_temp.classifica(res text, op text) returns text language sql as $f$
  select case
    when res like 'ERRO[42501]: permission denied%' then 'NEG_GRANT'
    when res like 'ERRO[42501]: new row violates row-level security%' then 'NEG_RLS'
    when res like 'ERRO[42501]%' then 'NEG_RLS'
    when res = 'ok:0' and op <> 'LER' then 'NEG_RLS'
    when res like 'ok:%' then 'OK'
    when res like 'ERRO[23%' then 'OK_RLS(constraint)'
    -- no INSERT o trigger BEFORE roda antes da checagem da RLS: não dá para saber se a RLS deixaria
    when res like 'ERRO[P0001]%' and op = 'INS' then 'BLOQ_TRIGGER'
    when res like 'ERRO[P0001]%' then 'OK_RLS(trigger)'
    when res like 'ERRO[428C9]%' then 'OK_RLS(col.gerada)'
    else 'OUTRO:' || left(res, 60) end;
$f$;

create temp table matriz (tabela text, perfil text, ler text, inserir text, alterar text, excluir text, primary key (tabela, perfil));
do $$ declare a record; p record; v_ler text; v_ins text; v_upd text; v_del text; v_cols text; begin
  for a in select al.*, am.ctid_txt from alvos al join amostra am using (tabela) order by tabela loop
    select string_agg(quote_ident(column_name), ',' order by ordinal_position) into v_cols
      from information_schema.columns where table_schema='public' and table_name=a.tabela and is_generated='NEVER' and coalesce(identity_generation,'') <> 'ALWAYS';
    for p in select perfil from perfis where perfil <> 'service_role' order by perfil loop
      v_ler := pg_temp.valor_como(p.perfil, format('(select count(*) from public.%I)', a.tabela), true);
      if a.ctid_txt is null then
        v_ins := 'sem_linha'; v_upd := 'sem_linha'; v_del := 'sem_linha';
      else
        v_ins := pg_temp.classifica(pg_temp.exec_como(p.perfil, format('insert into public.%I (%s) select %s from %I', a.tabela, v_cols, v_cols, 'cp_' || a.tabela)), 'INS');
        v_upd := pg_temp.classifica(pg_temp.exec_como(p.perfil, format('update public.%I set %I = %I where ctid = %L::tid', a.tabela, a.pk, a.pk, a.ctid_txt)), 'UPD');
        v_del := pg_temp.classifica(pg_temp.exec_como(p.perfil, format('delete from public.%I where ctid = %L::tid', a.tabela, a.ctid_txt)), 'DEL');
      end if;
      insert into matriz values (a.tabela, p.perfil,
        case when v_ler like 'ERRO[42501]%' then 'NEG_GRANT' when v_ler like 'ERRO%' then left(v_ler, 60)
             when v_ler::bigint = 0 and (select n_total from amostra where tabela = a.tabela) > 0 then 'NEG_RLS(0)'
             when v_ler::bigint = (select n_total from amostra where tabela = a.tabela) then 'TUDO(' || v_ler || ')'
             else 'PARCIAL(' || v_ler || '/' || (select n_total from amostra where tabela = a.tabela) || ')' end,
        v_ins, v_upd, v_del);
    end loop;
  end loop;
end $$;

\echo '== MATRIZ RLS (ler | inserir | alterar | excluir) =='
\pset pager off
select tabela, perfil, ler, inserir, alterar, excluir from matriz
 order by tabela, array_position(array['anon','inativo','sem_perm','comum','comum2','admin'], perfil);

-- ===== asserts sobre o comportamento atual (linha de base) =====
select pg_temp.chk(not exists (select 1 from matriz where perfil = 'anon' and (ler <> 'NEG_GRANT' or inserir not in ('NEG_GRANT','sem_linha') or alterar not in ('NEG_GRANT','sem_linha') or excluir not in ('NEG_GRANT','sem_linha'))),
  'anon: nenhuma tabela legível nem gravável (sem GRANT)');
select pg_temp.chk(not exists (select 1 from matriz where perfil = 'inativo' and ler not like 'NEG_RLS%' and ler <> 'TUDO(0)'),
  'inativo: não lê nenhuma das tabelas-alvo');
select pg_temp.chk(not exists (select 1 from matriz where perfil = 'inativo' and (inserir like 'OK%' or alterar like 'OK%' or excluir like 'OK%')),
  'inativo: não grava em nenhuma tabela-alvo');
select pg_temp.chk(not exists (select 1 from matriz where perfil = 'admin' and ler not like 'TUDO%' and tabela not in ('push_subscriptions')),
  'admin: lê todas as tabelas-alvo (exceto push_subscriptions, que é só do próprio usuário)');
select pg_temp.chk((select ler like 'TUDO%' from matriz where perfil = 'admin' and tabela = 'escala_relatorios') or (select n_total from amostra where tabela='escala_relatorios') = 0,
  'admin: escala_relatorios via has_permissao (admin passa)');
-- financeiro/custos: comum e sem_perm não veem nem gravam
select pg_temp.chk(not exists (select 1 from matriz where perfil in ('sem_perm','comum','comum2') and tabela in ('faturamentos','receitas','variable_entries','fixed_costs','funcionario_custos','funcionarios')
                               and ((ler like 'TUDO%' and ler <> 'TUDO(0)') or ler like 'PARCIAL%' or inserir like 'OK%' or alterar like 'OK%' or excluir like 'OK%')),
  'financeiro/custos/funcionarios: comum e sem_perm não leem nem gravam');
select pg_temp.chk(not exists (select 1 from matriz where perfil in ('sem_perm','comum','comum2') and tabela in ('produtos','maquinas') and (inserir like 'OK%' or alterar like 'OK%' or excluir like 'OK%')),
  'produtos/maquinas: só leitura para quem não tem a permissão');
select pg_temp.chk(not exists (select 1 from matriz where perfil in ('sem_perm','comum','comum2') and tabela in ('usuarios','usuario_permissoes') and (inserir like 'OK%' or alterar like 'OK%' or excluir like 'OK%')),
  'usuarios/usuario_permissoes: só admin grava');
select pg_temp.chk((select ler from matriz where perfil='sem_perm' and tabela='usuarios') = 'PARCIAL(1/' || (select n_total from amostra where tabela='usuarios') || ')',
  'usuarios: usuário comum só enxerga a própria linha');
select pg_temp.chk(not exists (select 1 from matriz where perfil in ('sem_perm','comum','comum2') and tabela in ('auditoria','registro_versoes','funcionario_situacao_historico','escala_parametros') and (ler like 'TUDO%' or ler like 'PARCIAL%')),
  'auditoria/versões/histórico de situação/parâmetros: comum não lê');
select pg_temp.chk((select ler like 'NEG_RLS%' from matriz where perfil='sem_perm' and tabela='apontamentos_producao') and (select ler like 'TUDO%' from matriz where perfil='comum' and tabela='apontamentos_producao'),
  'apontamentos: leitura exige permissão de Produção Real (sem_perm não lê, comum lê)');
-- COMPORTAMENTO ATUAL (registrado como achado): gravação aberta a qualquer usuário ativo
select pg_temp.chk((select inserir like 'OK%' and alterar = 'NEG_RLS' and excluir = 'NEG_RLS' from matriz where perfil='sem_perm' and tabela='apontamentos_producao'),
  'ACHADO-BASE: apontamentos_producao aceita INSERT direto de qualquer usuário ativo, mesmo sem permissão (UPDATE/DELETE barrados só porque ele não enxerga as linhas)');
select pg_temp.chk((select alterar = 'OK' and excluir = 'OK' from matriz where perfil='comum' and tabela='apontamentos_producao'),
  'ACHADO-BASE: usuário comum SEM producao_real_historico consegue UPDATE/DELETE direto em apontamentos_producao (a RPC excluir_apontamento_producao exigiria a permissão)');
select pg_temp.chk((select bool_and(inserir like 'OK%' and alterar like 'OK%') from matriz where perfil='sem_perm' and tabela in ('previsoes','previsao_itens','roteiro_etapas','roteiro_etapa_maquinas','ocorrencias_maquina','periodos','operacoes','motivos_parada','configuracoes_empresa')),
  'ACHADO-BASE: previsões, roteiro, ocorrências, períodos, operações, motivos e configuração da empresa graváveis por qualquer usuário ativo');
select pg_temp.chk((select inserir like 'NEG%' and ler like 'TUDO%' from matriz where perfil='admin' and tabela='escala_producao_alocacoes'),
  'escala_producao_alocacoes: nem admin grava direto (só via RPC/servidor)');
select pg_temp.chk((select alterar like '%record "new" has no field "atualizado_em"%' from matriz where perfil='admin' and tabela='jornada_oficial_ausencias'),
  'ACHADO-BASE: UPDATE em jornada_oficial_ausencias falha até para admin (trigger set_atualizado_em x coluna updated_at); a UI hoje só lê');
select pg_temp.chk((select excluir = 'NEG_RLS' from matriz where perfil='admin' and tabela='funcionarios'),
  'funcionarios: ninguém exclui direto (sem política DELETE; excluir = desativar via RPC)');
select pg_temp.chk((select bool_and(inserir = 'NEG_GRANT' and alterar = 'NEG_GRANT' and excluir = 'NEG_GRANT') from matriz where tabela in ('escala_fechamentos','escala_relatorios','escala_recurso_indisponivel','escala_producao_eventos','previsao_encerramentos','funcionario_situacao_historico','registro_versoes','apontamento_regularizacao_historica')),
  'tabelas de escala/fechamento/encerramento/históricos: nenhum perfil grava direto (só RPC SECURITY DEFINER)');

-- leitura das views sem security_invoker (rodam com o dono e ignoram a RLS da tabela de baixo)
create temp table views_res as
select p.perfil,
  pg_temp.valor_como(p.perfil, '(select count(*) from public.funcionarios_elegibilidade)', true) funcionarios_elegibilidade,
  pg_temp.valor_como(p.perfil, '(select count(*) from public.funcionarios)', true) funcionarios_tabela,
  pg_temp.valor_como(p.perfil, '(select count(*) from public.escala_fechamento_estado)', true) escala_fechamento_estado
from perfis p where perfil <> 'service_role';
\echo '== views (contagens) =='
select * from views_res order by perfil;
select pg_temp.chk((select funcionarios_elegibilidade::bigint > 0 and funcionarios_tabela = '0' from views_res where perfil='sem_perm'),
  'ACHADO-BASE: funcionarios_elegibilidade (view sem security_invoker) lista funcionários para quem não lê a tabela funcionarios');
select pg_temp.chk((select funcionarios_elegibilidade from views_res where perfil='inativo') = '0',
  'funcionarios_elegibilidade: usuário inativo não vê nada (filtro interno por auth.uid)');
select pg_temp.chk((select escala_fechamento_estado::bigint > 0 from views_res where perfil='inativo') and (select ler from matriz where perfil='inativo' and tabela='escala_fechamentos') like 'NEG_RLS%',
  'ACHADO-BASE: escala_fechamento_estado (view sem security_invoker) é legível até por usuário inativo/sem permissão, embora escala_fechamentos não seja');

rollback;
