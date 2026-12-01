-- 02 — PROPOSTA APLICADA (só dentro desta transação, no banco isolado) → as brechas fecham e os acessos legítimos continuam.
-- Mesma matriz do 01, agora com proposta-correcao.sql aplicada. Termina em ROLLBACK (nada fica no banco).
begin;
\ir _seg_comum.sql
\ir proposta-correcao.sql
\set fase proposta
\ir _matriz.sql

-- (a) toda divergência que a proposta pretende fechar ficou fechada (para TODOS os perfis)
select pg_temp.chk(not exists (select 1 from mat m join sondas s using (id) where s.corrige and m.situacao not in ('OK', 'TOLERADO (técnico)', 'NAO VERIFICADO (tabela vazia)')),
  'PROPOSTA: todas as brechas marcadas "corrige" estão fechadas (efetivo = esperado em todas as células)');
-- (b) nenhum acesso legítimo foi perdido (nenhuma célula "esperado PERMITIDO" virou NEGADO), em nenhuma sonda
select pg_temp.chk(not exists (select 1 from mat where situacao = 'MAIS RESTRITIVO QUE O ESPERADO'),
  'PROPOSTA: nenhum acesso legítimo perdido (todas as células esperadas como PERMITIDO continuam PERMITIDO)');
select 'LEGITIMOS|esperado_permitido=' || count(*) filter (where esperado = 'PERMITIDO' and situacao not like 'NAO VERIFICADO%') || '|continuam_permitidos=' || count(*) filter (where esperado = 'PERMITIDO' and efetivo = 'PERMITIDO' and situacao not like 'NAO VERIFICADO%') from mat;
select pg_temp.chk((select count(*) filter (where esperado = 'PERMITIDO' and situacao not like 'NAO VERIFICADO%') = count(*) filter (where esperado = 'PERMITIDO' and efetivo = 'PERMITIDO' and situacao not like 'NAO VERIFICADO%')
                           and count(*) filter (where esperado = 'PERMITIDO' and situacao not like 'NAO VERIFICADO%') >= 100 from mat),
  'PROPOSTA: a matriz exercitou os acessos legítimos (100+ células esperado=PERMITIDO, todas ainda PERMITIDO)');

-- (c) provas específicas
select pg_temp.chk((select efetivo from mat where id = 'X03' and perfil = 'so_previsao') = 'PERMITIDO' and (select efetivo from mat where id = 'X03' and perfil = 'comum') = 'NEGADO',
  'PROPOSTA: previsão — quem tem "previsao" grava; operador sem a chave é recusado');
select pg_temp.chk((select efetivo from mat where id = 'D17' and perfil = 'comum') = 'NEGADO' and (select efetivo from mat where id = 'D17' and perfil = 'so_historico') = 'PERMITIDO'
                   and (select efetivo from mat where id = 'X06' and perfil = 'so_historico') = 'PERMITIDO',
  'PROPOSTA: excluir apontamento — DELETE direto agora exige a mesma chave da RPC (producao_real_historico)');
select pg_temp.chk((select efetivo from mat where id = 'X01' and perfil = 'sem_perm') = 'NEGADO' and (select efetivo from mat where id = 'X01' and perfil = 'so_realizados') = 'PERMITIDO'
                   and (select efetivo from mat where id = 'X01' and perfil = 'so_apont') = 'PERMITIDO' and (select efetivo from mat where id = 'X01' and perfil = 'so_previsao') = 'NEGADO',
  'PROPOSTA: editar_apontamento_producao exige uma chave de Produção Real que edita na UI (apontamento, realizados ou histórico)');
select pg_temp.chk((select retorno from mat where id = 'X01' and perfil = 'sem_perm') like '%AUTZ_SEM_PERMISSAO%' and (select retorno from mat where id = 'X04' and perfil = 'inativo') like '%AUTZ_INATIVO%',
  'PROPOSTA: recusas das RPCs têm mensagem estável (AUTZ_SEM_PERMISSAO / AUTZ_INATIVO, código 42501)');

-- auditoria: o "quem" passa a ser o usuário logado, qualquer que seja o texto enviado
select pg_temp.exec_como('sem_perm', 'insert into public.auditoria (quem, acao, usuario_afetado) values (''Administrador do sistema'', ''SEG: tentativa de forjar autor'', null)', false);
select pg_temp.chk((select quem from auditoria where acao = 'SEG: tentativa de forjar autor') = 'Teste sem permissao',
  'PROPOSTA: auditoria carimba o autor real (texto "quem" enviado pelo navegador é ignorado)');

-- privilégios
select pg_temp.chk(not exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and has_function_privilege('anon', p.oid, 'execute')),
  'PROPOSTA: anon não executa nenhuma função do schema public');
select pg_temp.chk(not exists (select 1 from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and c.relkind in ('r','v','p')
                                and (has_table_privilege('anon', c.oid, 'truncate') or has_table_privilege('authenticated', c.oid, 'truncate'))),
  'PROPOSTA: ninguém além do dono/service_role tem TRUNCATE');
select pg_temp.chk(not has_function_privilege('authenticated', 'public.editar_apontamento_producao__nucleo(uuid,uuid,uuid,numeric,numeric,text,text,jsonb)', 'execute')
                   and not has_function_privilege('authenticated', 'public.calcular_custo_hora_operacao_vigente__nucleo(uuid)', 'execute')
                   and not has_function_privilege('authenticated', 'public.abrir_ocorrencia_maquina__nucleo(uuid,uuid,uuid,uuid,text)', 'execute'),
  'PROPOSTA: corpos originais (__nucleo) não são chamáveis pelo navegador — só pelo invólucro com checagem');
select pg_temp.chk((select bool_and(coalesce(array_to_string(reloptions, ',') like '%security_invoker=true%', false)) from pg_class
                    where relname in ('escala_fechamentos_vigentes','escala_fechamento_estado','escala_contagens_fechamento_para_motor','escala_fechamento_duracao','escala_wip_erro','escala_wip_erro_dia','escala_wip_erro_maquina','escala_wip_erro_produto')),
  'PROPOSTA: 8 views de fechamento/WIP com security_invoker');
-- jobs internos (sem JWT) não são afetados pela checagem das RPCs; os EXECUTE de service_role não mudam (conferido no 03 pela impressão digital)
select pg_temp.chk(public.calcular_custo_hora_operacao_vigente((select op from amostra_seg)) is not null,
  'PROPOSTA: chamada interna sem JWT (pg_cron/superusuário) continua funcionando');

\echo '== RESIDUAL (não coberto pela proposta, ver relatório): RESID|sonda|perfil|situacao =='
select 'RESID|' || id || '|' || perfil || '|' || situacao from mat where situacao not in ('OK', 'TOLERADO (técnico)', 'NAO VERIFICADO (tabela vazia)') order by id, perfil;
\echo '== RESUMO (RES|situacao|celulas) =='
select 'RES|' || situacao || '|' || count(*) from mat group by situacao order by 1;

rollback;
