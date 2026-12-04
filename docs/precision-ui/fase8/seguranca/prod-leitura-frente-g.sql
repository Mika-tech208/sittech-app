-- Frente G (Fase 8) — SOMENTE LEITURA em PROD (via prod-leitura.ps1). Sem nomes, e-mails, valores de preço/custo.
select 'contas|' || papel || '|ativo=' || ativo || '|' || count(*) from public.usuarios group by papel, ativo order by 1;
select 'conjunto_nao_admin|' || coalesce(k, '(nenhuma)') || '|' || count(*) from (
  select u.id, string_agg(up.permissao, ',' order by up.permissao) k from public.usuarios u
  left join public.usuario_permissoes up on up.usuario_id = u.id where u.ativo and u.papel <> 'admin' group by u.id) x group by k order by 1;
select 'chave_sem_financeiro|' || p || '|' || count(distinct u.id) from public.usuarios u join public.usuario_permissoes up on up.usuario_id = u.id
 cross join unnest(array['produtos','previsao','capacidade','custo_hora','producao_real_historico','escala','funcionarios','importar']) p
 where u.ativo and u.papel <> 'admin' and up.permissao = p
   and not exists (select 1 from public.usuario_permissoes f where f.usuario_id = u.id and f.permissao = 'financeiro') group by p order by 1;
select 'flag|' || chave || '|' || (valor #>> '{}') from public.escala_parametros
 where chave in ('escala_fechamento_fisico_modo','producao_real_modo','replanejamento_modo','escala_wip_modo','wip_modo') order by 1;
select 'fn_exec|' || p.oid::regprocedure || '|' || r || '|' || has_function_privilege(r, p.oid, 'execute')
  from pg_proc p cross join unnest(array['service_role','authenticated','anon']) r
 where p.pronamespace = 'public'::regnamespace and p.proname in ('escala_wip_modo','calcular_custo_hora_operacao_vigente','calcular_valor_atribuido_operacao','pode_ver_preco_venda')
 order by 1;
select 'fn_acl|escala_wip_modo|' || coalesce(proacl::text, 'null') || '|secdef=' || prosecdef from pg_proc where proname = 'escala_wip_modo' and pronamespace = 'public'::regnamespace;
select 'col|' || c.relname || '.' || a.attname || '|' || has_column_privilege('authenticated', c.oid, a.attnum, 'select')
  from pg_class c join pg_attribute a on a.attrelid = c.oid and a.attnum > 0 and not a.attisdropped
 where c.relnamespace = 'public'::regnamespace
   and (c.relname, a.attname) in (('produtos','valor_unitario'),('previsao_itens','valor_unitario'),('apontamentos_producao','valor_unitario_produto_vigente'),
        ('apontamentos_producao','custo_hora_operacao_vigente'),('apontamento_producao_historico','dados_novos'),('escala_plano_versoes','entrada'))
 order by 1;
select 'tab_select|' || t || '|' || has_table_privilege('authenticated', 'public.' || t, 'select')
  from unnest(array['produtos','previsao_itens','apontamentos_producao','apontamento_producao_historico']) t order by 1;
-- Item 7: edições de apontamento por conta não admin, por "idade" do apontamento no momento da edição (últimos 45 dias)
select 'edicao|' || k || '|' || count(*) from (
  select 'papel=' || coalesce(u.papel,'?') || '|' || case when a.data is null then 'apont_excluido'
           when (h.alterado_em at time zone 'America/Sao_Paulo')::date - a.data = 0 then 'mesmo_dia'
           when (h.alterado_em at time zone 'America/Sao_Paulo')::date - a.data <= 2 then '1-2_dias'
           else '3+_dias' end k
    from public.apontamento_producao_historico h left join public.apontamentos_producao a on a.id = h.apontamento_id
    left join public.usuarios u on u.id = h.alterado_por
   where h.alterado_em >= now() - interval '45 days') x group by k order by 1;
select 'edicao_0611|' || k || '|' || count(*) from (
  select a.periodo_id || '|papel=' || coalesce(u.papel,'?') || '|editado_em=' || to_char(h.alterado_em at time zone 'America/Sao_Paulo', 'YYYY-MM-DD') k
    from public.apontamento_producao_historico h join public.apontamentos_producao a on a.id = h.apontamento_id
    left join public.usuarios u on u.id = h.alterado_por
   where a.data = date '2026-11-06') x group by k order by 1;
select 'periodos_ids|' || string_agg(distinct periodo_id, ',') from public.apontamentos_producao where data = date '2026-11-06';
select 'regularizacao_datas|' || data || '|liberada_em=' || to_char(liberado_em at time zone 'America/Sao_Paulo','YYYY-MM-DD') from public.regularizacao_historica_datas order by data;
select 'regularizacao_acoes|' || k || '|' || count(*) from (select acao || '|' || data k from public.apontamento_regularizacao_historica) x group by k order by 1;
select 'reaberturas|' || count(*) from public.escala_fechamento_reaberturas;
-- Item 8: produtos com mais de um preço congelado nos apontamentos (receita/peça depende de qual linha vem primeiro)
select 'item8_produtos_multipreco|' || count(*) from (select produto_id from public.apontamentos_producao
  where status = 'produzindo' and valor_unitario_produto_vigente is not null group by produto_id having count(distinct valor_unitario_produto_vigente) > 1) x;
select 'item8_produtos_multipreco_30d|' || count(*) from (select produto_id from public.apontamentos_producao
  where status = 'produzindo' and valor_unitario_produto_vigente is not null and data >= current_date - 30 group by produto_id having count(distinct valor_unitario_produto_vigente) > 1) x;
