-- Fase 9, Frente C — SOMENTE LEITURA em PROD (via prod-leitura.ps1). Só contagens, nomes de colunas e papéis; sem nomes, e-mails, quantidades nem preços.
-- Janela: últimos 60 dias (registro_versoes existe desde 26/10/2026).
-- C1: todas as gravações em apontamentos_producao pelo log genérico, por operação, papel e "idade" do apontamento no momento da gravação
select k || '|' || count(*) from (
  select 'C1_ops|' || r.op || '|papel=' || coalesce(u.papel,'(sem ator)') || '|' ||
         case when d <= 0 then 'mesmo_dia' when d <= 2 then '1-2_dias' when d <= 7 then '3-7_dias' else '8+_dias' end k
    from (select r.*, (r.registrado_em at time zone 'America/Sao_Paulo')::date - coalesce((r.linha_anterior->>'data')::date, (r.linha->>'data')::date) d
            from public.registro_versoes r where r.tabela = 'apontamentos_producao' and r.registrado_em >= now() - interval '60 days') r
    left join public.usuarios u on u.id = r.ator) x group by k order by k;
-- C2: cada U/D casado com a trilha "com motivo" (apontamento_producao_historico, ±10 s) ou com a regularização (±10 s)
select k || '|' || count(*) from (
  select 'C2_rastro|' || r.op || '|papel=' || coalesce(u.papel,'(sem ator)') || '|' ||
    case when exists (select 1 from public.apontamento_regularizacao_historica g where g.apontamento_id::text = r.registro_chave and abs(extract(epoch from g.em - r.registrado_em)) < 10) then 'regularizacao'
         when exists (select 1 from public.apontamento_producao_historico h where coalesce(h.apontamento_id::text, h.dados_anteriores->>'apontamento_id') = r.registro_chave and abs(extract(epoch from h.alterado_em - r.registrado_em)) < 10)
           then case when r.op = 'D' then 'historico_exclusao_sem_motivo' else 'historico_com_motivo' end
         else 'SO_LOG_GENERICO' end k
    from public.registro_versoes r left join public.usuarios u on u.id = r.ator
   where r.tabela = 'apontamentos_producao' and r.op in ('U','D') and r.registrado_em >= now() - interval '60 days') x group by k order by k;
-- C3: nos U "só log genérico", quais colunas mudaram (nomes, não valores)
select 'C3_colunas_sem_motivo|' || k || '|' || count(*) from (
  select kk k from public.registro_versoes r, jsonb_object_keys(r.linha) kk
   where r.tabela = 'apontamentos_producao' and r.op = 'U' and r.registrado_em >= now() - interval '60 days'
     and kk <> 'atualizado_em' and (r.linha -> kk) is distinct from (r.linha_anterior -> kk)
     and not exists (select 1 from public.apontamento_producao_historico h where h.apontamento_id::text = r.registro_chave and abs(extract(epoch from h.alterado_em - r.registrado_em)) < 10)
     and not exists (select 1 from public.apontamento_regularizacao_historica g where g.apontamento_id::text = r.registro_chave and abs(extract(epoch from g.em - r.registrado_em)) < 10)) x
 group by k order by k;
-- C4: linhas de apontamento_producao_historico sem versão correspondente no log genérico (histórico inserido sem gravação real)
select 'C4_historico_sem_versao|' || count(*) from public.apontamento_producao_historico h
 where h.alterado_em >= timestamptz '2026-10-27 00:00-03'
   and not exists (select 1 from public.registro_versoes r where r.tabela = 'apontamentos_producao' and r.registro_chave = coalesce(h.apontamento_id::text, h.dados_anteriores->>'apontamento_id')
                    and r.op in ('U','D') and abs(extract(epoch from r.registrado_em - h.alterado_em)) < 10);
select k || '|' || count(*) from (select 'C4b_historico_desde_27_10|' || case when h.apontamento_id is null then 'apontamento_apagado' else 'apontamento_existe' end || '|motivo=' || (h.motivo is not null) k
  from public.apontamento_producao_historico h where h.alterado_em >= timestamptz '2026-10-27 00:00-03') x group by k order by k;
-- C4e: as linhas de histórico sem versão: papel do autor, se o apontamento existe e se há qualquer versão U/D do mesmo apontamento (em qualquer momento)
select k || '|' || count(*) from (select 'C4e_sem_versao|papel=' || coalesce(u.papel,'?') || '|apont_existe=' || exists (select 1 from public.apontamentos_producao a where a.id = h.apontamento_id)
   || '|alguma_versao_UD=' || exists (select 1 from public.registro_versoes r where r.tabela = 'apontamentos_producao' and r.registro_chave = coalesce(h.apontamento_id::text, h.dados_anteriores->>'apontamento_id') and r.op in ('U','D'))
   || '|motivo=' || (h.motivo is not null) || '|chaves_iguais=' || (h.dados_anteriores = h.dados_novos) k
  from public.apontamento_producao_historico h left join public.usuarios u on u.id = h.alterado_por
 where h.alterado_em >= timestamptz '2026-10-27 00:00-03'
   and not exists (select 1 from public.registro_versoes r where r.tabela = 'apontamentos_producao' and r.registro_chave = coalesce(h.apontamento_id::text, h.dados_anteriores->>'apontamento_id')
                    and r.op in ('U','D') and abs(extract(epoch from r.registrado_em - h.alterado_em)) < 10)) x group by k order by k;
select k || '|' || count(*) from (select 'C4c_historico_por_papel|' || coalesce(u.papel,'?') k from public.apontamento_producao_historico h left join public.usuarios u on u.id = h.alterado_por
 where h.alterado_em >= now() - interval '60 days') x group by k order by k;
select 'C4d_fk_historico|' || pg_get_constraintdef(c.oid) from pg_constraint c where c.conrelid = 'public.apontamento_producao_historico'::regclass and c.contype = 'f';
-- C5: inclusões (INSERT) por papel, origem e idade (data do apontamento × dia da gravação)
select k || '|' || count(*) from (
  select 'C5_insert|papel=' || coalesce(u.papel,'(sem ator)') || '|' ||
    case when exists (select 1 from public.apontamento_regularizacao_historica g where g.apontamento_id::text = r.registro_chave) then 'regularizacao' else 'rpc_normal' end || '|' ||
    case when d <= 0 then 'mesmo_dia' when d = 1 then '1_dia' when d <= 7 then '2-7_dias' else '8+_dias' end k
    from (select r.*, (r.registrado_em at time zone 'America/Sao_Paulo')::date - (r.linha->>'data')::date d from public.registro_versoes r
           where r.tabela = 'apontamentos_producao' and r.op = 'I' and r.registrado_em >= now() - interval '60 days') r
    left join public.usuarios u on u.id = r.ator) x group by k order by k;
-- C6: preço/custo congelado alterado num U (contagem, sem valores)
select k || '|' || count(*) from (
  select 'C6_congelado|papel=' || coalesce(u.papel,'(sem ator)') || '|preco_mudou=' || ((r.linha->'valor_unitario_produto_vigente') is distinct from (r.linha_anterior->'valor_unitario_produto_vigente'))
       || '|custo_mudou=' || ((r.linha->'custo_hora_operacao_vigente') is distinct from (r.linha_anterior->'custo_hora_operacao_vigente')) k
    from public.registro_versoes r left join public.usuarios u on u.id = r.ator
   where r.tabela = 'apontamentos_producao' and r.op = 'U' and r.registrado_em >= now() - interval '60 days') x group by k order by k;
-- C7: edições/exclusões de dia passado (idade >= 1) por conta não-admin, por mês
select 'C7_passado_nao_admin|' || mes || '|' || op || '|' || count(*) || '|contas=' || count(distinct ator) from (
  select to_char(r.registrado_em at time zone 'America/Sao_Paulo','YYYY-MM') mes, r.op, r.ator
    from public.registro_versoes r join public.usuarios u on u.id = r.ator
   where r.tabela = 'apontamentos_producao' and r.op in ('U','D') and u.papel <> 'admin' and r.registrado_em >= now() - interval '60 days'
     and (r.registrado_em at time zone 'America/Sao_Paulo')::date > coalesce((r.linha_anterior->>'data')::date, (r.linha->>'data')::date)) x
 group by mes, op order by 1;
-- C8: estado geral
select 'C8_flag|' || chave || '|' || (valor #>> '{}') from public.escala_parametros where chave in ('escala_fechamento_fisico_modo','producao_real_modo','replanejamento_modo','apontamento_simplificado_modo') order by 1;
select 'C8_reaberturas|' || count(*) from public.escala_fechamento_reaberturas;
select 'C8_regularizacao|' || acao || '|' || count(*) from public.apontamento_regularizacao_historica group by acao order by 1;
select 'C8_regularizacao_datas|' || count(*) from public.regularizacao_historica_datas;
select 'C8_log_generico_inicio|' || to_char(min(registrado_em) at time zone 'America/Sao_Paulo','YYYY-MM-DD') from public.registro_versoes where tabela = 'apontamentos_producao';
select 'C8_apontamentos_total|' || count(*) || '|anteriores_ao_log=' || count(*) filter (where criado_em < (select min(registrado_em) from public.registro_versoes where tabela='apontamentos_producao')) from public.apontamentos_producao;
select 'C8_contas|' || papel || '|ativo=' || ativo || '|' || count(*) from public.usuarios group by papel, ativo order by 1;
select 'C8_chave|' || k || '|' || count(distinct id) from (select u.id, up.permissao k from public.usuarios u join public.usuario_permissoes up on up.usuario_id = u.id
 where u.ativo and u.papel <> 'admin' and up.permissao in ('producao_real_apontamento','producao_real_apontamentos_realizados','producao_real_historico','escala_fechamento','escala_fechamento_excecao','auditoria')) x group by k order by 1;
select 'C8_auditoria_total|' || count(*) from public.auditoria;
-- C9: catálogo de PROD (privilégios de escrita direta e gatilhos)
select 'C9_priv|' || t || '|' || p || '|' || has_table_privilege('authenticated', 'public.' || t, p)
  from unnest(array['apontamentos_producao','apontamento_producao_historico','registro_versoes','auditoria']) t cross join unnest(array['INSERT','UPDATE','DELETE']) p order by 1;
select 'C9_trigger|' || tgname || '|' || tgenabled::text from pg_trigger where tgrelid = 'public.apontamentos_producao'::regclass and not tgisinternal order by 1;
select 'C9_policy|' || polname || '|' || polcmd::text from pg_policy where polrelid = 'public.apontamentos_producao'::regclass order by 1;
-- C10: sinais de gravação DIRETA pela API (fora das RPCs) no log genérico
--   I com criado_por diferente do autor real, ou sem idempotency_key (as RPCs sempre gravam a chave)
select 'C10_insert_autor_divergente|' || count(*) from public.registro_versoes r
 where r.tabela = 'apontamentos_producao' and r.op = 'I' and r.ator is not null and (r.linha->>'criado_por') is distinct from r.ator::text;
select 'C10_insert_sem_idempotency|' || count(*) from public.registro_versoes r
 where r.tabela = 'apontamentos_producao' and r.op = 'I' and (r.linha->>'idempotency_key') is null;
select 'C10_update_mudou_data_autor_ou_congelado_sem_motivo|' || count(*) from public.registro_versoes r
 where r.tabela = 'apontamentos_producao' and r.op = 'U'
   and ((r.linha->'data') is distinct from (r.linha_anterior->'data') or (r.linha->'criado_por') is distinct from (r.linha_anterior->'criado_por'))
   and not exists (select 1 from public.apontamento_regularizacao_historica g where g.apontamento_id::text = r.registro_chave and abs(extract(epoch from g.em - r.registrado_em)) < 10);
