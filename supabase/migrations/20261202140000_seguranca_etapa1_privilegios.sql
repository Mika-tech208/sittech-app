-- APLICADA EM PRODUÇÃO em 02/12/2026 ~14:40 (prod-executar.ps1, transação única), após backup antes-etapa1-seguranca-20261202-1434.
-- Validação: banco isolado (aplicar+reverter idêntico) e aplicação real com Playwright 36/36. Reversão: supabase/rollbacks/20261202140000_seguranca_etapa1_privilegios.sql
-- ETAPA 1 de segurança (02/12/2026): blocos 5, 6 e 7 de proposta-correcao.sql, sem alteração.
-- 5: views de fechamento/WIP com security_invoker | 6: anon sem EXECUTE em funções | 7: sem TRUNCATE/REFERENCES/TRIGGER para anon/authenticated.
-- Não toca regras industriais, políticas RLS, dados nem funções. Reversão: etapa1-reversao.sql.
-- 5. Views de fechamento/WIP: passam a respeitar a RLS das tabelas escala_fechamento*/escala_buffer*
--    (que já exigem escala_producao, escala_fechamento ou producao_real_apontamento). O servidor lê com
--    service_role (BYPASSRLS) e não é afetado. funcionarios_elegibilidade NÃO muda (intencional, ver relatório).
-- ---------------------------------------------------------------------------------------------------
alter view public.escala_fechamentos_vigentes set (security_invoker = true);
alter view public.escala_fechamento_estado set (security_invoker = true);
alter view public.escala_contagens_fechamento_para_motor set (security_invoker = true);
alter view public.escala_fechamento_duracao set (security_invoker = true);
alter view public.escala_wip_erro set (security_invoker = true);
alter view public.escala_wip_erro_dia set (security_invoker = true);
alter view public.escala_wip_erro_maquina set (security_invoker = true);
alter view public.escala_wip_erro_produto set (security_invoker = true);

-- ---------------------------------------------------------------------------------------------------
-- 6. anon (visitante sem login) não executa nenhuma função do schema public. Quem já tinha via PUBLIC
--    (authenticated/service_role) continua tendo, de forma explícita.
-- ---------------------------------------------------------------------------------------------------
do $$ declare r record; begin
  for r in select p.oid::regprocedure sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and has_function_privilege('anon', p.oid, 'execute') loop
    execute format('revoke execute on function %s from public, anon', r.sig);
    execute format('grant execute on function %s to authenticated, service_role', r.sig);
  end loop;
end $$;

-- ---------------------------------------------------------------------------------------------------
-- 7. TRUNCATE ignora RLS; REFERENCES/TRIGGER não têm uso para o navegador. Remove de anon/authenticated em
--    tabelas e views existentes e nas futuras (default privileges do dono das migrations).
-- ---------------------------------------------------------------------------------------------------
revoke truncate, references, trigger on all tables in schema public from anon, authenticated;
alter default privileges for role postgres in schema public revoke truncate, references, trigger on tables from anon, authenticated;
