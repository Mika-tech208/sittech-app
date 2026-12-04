-- SOMENTE LEITURA (Frente B, Fase 9): contagens e ACL, sem nomes nem valores
select 'wip_modo', (select valor #>> '{}' from escala_parametros where chave = 'wip_modo')
union all select 'escala_wip_modo_acl', (select proacl::text from pg_proc where oid = 'public.escala_wip_modo()'::regprocedure)
union all select 'wip_controle_total', (select count(*)::text from wip_controle)
union all select 'wip_confirmacoes_total', (select count(*)::text from wip_confirmacoes)
union all select 'wip_ajustes_total', (select count(*)::text from wip_ajustes)
union all select 'wip_saldo_semanal_total', (select count(*)::text from wip_saldo_semanal)
union all select 'contas_ativas_so_capacidade', (select count(*)::text from usuarios u where u.ativo and u.papel <> 'admin' and exists (select 1 from usuario_permissoes p where p.usuario_id = u.id and p.permissao = 'capacidade') and not exists (select 1 from usuario_permissoes p where p.usuario_id = u.id and p.permissao = 'previsao'))
union all select 'contas_ativas_custo_hora_sem_fin', (select count(*)::text from usuarios u where u.ativo and u.papel <> 'admin' and exists (select 1 from usuario_permissoes p where p.usuario_id = u.id and p.permissao = 'custo_hora') and not exists (select 1 from usuario_permissoes p where p.usuario_id = u.id and p.permissao = 'financeiro'))
union all select 'contas_ativas_nao_admin', (select count(*)::text from usuarios u where u.ativo and u.papel <> 'admin')
union all select 'contas_nao_admin_com_fin_func_ch_hist_prod_prev_cap', (select count(distinct u.id)::text from usuarios u join usuario_permissoes p on p.usuario_id = u.id where u.ativo and u.papel <> 'admin' and p.permissao in ('financeiro','funcionarios','custo_hora','producao_real_historico','produtos','previsao','capacidade'))
union all select 'apontamentos_custo_congelado_nao_nulo', (select count(custo_hora_operacao_vigente)::text from apontamentos_producao)
union all select 'previsao_maquinas_indisponiveis_total', (select count(*)::text from previsao_maquinas_indisponiveis);
