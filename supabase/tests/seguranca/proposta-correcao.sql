-- =====================================================================================================
-- PROPOSTA DE CORREÇÃO — Autorização no banco (Fase 1 / Frente C)            *** NÃO APLICADA ***
-- -----------------------------------------------------------------------------------------------------
-- Status: PROPOSTA. Só foi executada dentro de transações de teste (BEGIN … ROLLBACK) no banco isolado
-- `sittech_isolado`. Nada disto existe em DEV, Preview ou PROD.
-- Para virar migration: copiar para supabase/migrations/<timestamp>_autorizacao_por_modulo.sql, remover a
-- trava abaixo e seguir o plano de implantação em docs/precision-ui/seguranca/relatorio-autorizacao.md.
-- Reversão: supabase/tests/seguranca/proposta-reversao.sql (testada: 03_proposta_reversao.test.sql).
--
-- Princípio: o banco passa a exigir, na GRAVAÇÃO, a MESMA chave de permissão que a tela já exige
-- (src/lib/permissoes.ts). Leitura dos cadastros continua para qualquer usuário ativo (as telas
-- operacionais dependem dela). Nenhuma regra de negócio, RPC ou dado é alterado — só "quem pode".
--
-- Blocos:
--   0. Funções auxiliares autz_* (checagem única de permissão; reaproveitam is_admin/has_permissao)
--   1. RLS de escrita por módulo em 20 tabelas que hoje aceitam qualquer usuário ativo
--   2. Histórico de apontamento/ausência: autor obrigatoriamente = usuário logado (não falsificável)
--   3. auditoria: autor e data carimbados pelo banco (trigger), não pelo navegador
--   4. RPCs SECURITY DEFINER sem checagem: abrir_ocorrencia_maquina, editar_apontamento_producao,
--      calcular_custo_hora_operacao_vigente, calcular_valor_atribuido_operacao (invólucro com checagem;
--      o corpo original fica intacto como <nome>__nucleo, sem EXECUTE para o navegador)
--   5. Views de fechamento/WIP com security_invoker (respeitam a RLS das tabelas de baixo)
--   6. anon sem EXECUTE em nenhuma função do schema public
--   7. anon/authenticated sem TRUNCATE/REFERENCES/TRIGGER (TRUNCATE ignora RLS) + default privileges
-- =====================================================================================================

do $$ begin
  if current_database() !~ '^sittech_isolado(_[a-z0-9]+)?$'
     and coalesce(current_setting('sittech.aplicar_proposta_autorizacao', true), '') <> 'sim' then
    raise exception 'PROPOSTA NÃO APROVADA: este arquivo só roda no banco isolado (teste). Para aplicar de verdade, transforme em migration revisada.';
  end if;
end $$;

-- ---------------------------------------------------------------------------------------------------
-- 0. Auxiliares
-- ---------------------------------------------------------------------------------------------------
-- Chamada interna = sem JWT (pg_cron, gatilhos de jobs, superusuário) ou com JWT de service_role (rotas Node).
-- Pelo PostgREST toda requisição traz o papel no JWT (anon/authenticated), então o navegador nunca é "interno".
create or replace function public.autz_contexto_interno() returns boolean
language sql stable set search_path = public, pg_temp as $$
  with r as (
    select coalesce(nullif(nullif(current_setting('request.jwt.claims', true), ''), 'null')::jsonb ->> 'role',
                    nullif(current_setting('request.jwt.claim.role', true), '')) papel)
  select papel is null or papel = 'service_role' from r;
$$;

-- Usuário ativo tem PELO MENOS UMA das chaves (admin ativo sempre passa — mesma regra de temPermissao).
create or replace function public.autz_tem(variadic p_chaves text[]) returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select public.is_admin() or exists (select 1 from unnest(p_chaves) k where public.has_permissao(k));
$$;

-- Para RPCs: recusa com 42501 (mesmo código de "permission denied"), mensagem estável para a UI.
create or replace function public.autz_exigir(p_contexto text, variadic p_chaves text[]) returns void
language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  if public.autz_contexto_interno() then return; end if;
  if not public.is_usuario_ativo() then
    raise exception using errcode = '42501', message = 'AUTZ_INATIVO: usuário autenticado não encontrado ou inativo';
  end if;
  if not public.autz_tem(variadic p_chaves) then
    raise exception using errcode = '42501', message = 'AUTZ_SEM_PERMISSAO: ' || p_contexto;
  end if;
end $$;

revoke all on function public.autz_contexto_interno() from public, anon;
revoke all on function public.autz_tem(text[]) from public, anon;
revoke all on function public.autz_exigir(text, text[]) from public, anon;
grant execute on function public.autz_contexto_interno() to authenticated, service_role;
grant execute on function public.autz_tem(text[]) to authenticated, service_role;
grant execute on function public.autz_exigir(text, text[]) to authenticated, service_role;

-- ---------------------------------------------------------------------------------------------------
-- 1. RLS de escrita por módulo
--    leitura: qualquer usuário ativo (como hoje). Escrita: chave do módulo (admin sempre passa).
--    {} = só administrador.
--    Origem de cada chave = quem grava hoje pela UI/RPC (arquivo citado no relatório, seção 7).
-- ---------------------------------------------------------------------------------------------------
create temp table autz_mapa (tabela text primary key, ins text[], upd text[], del text[]) on commit drop;
insert into autz_mapa values
  -- roteiro: ProdutosPage/useProdutos + atualizar_produto_com_roteiro (invoker)
  ('roteiro_etapas',                 '{produtos}', '{produtos}', '{produtos}'),
  ('roteiro_etapa_maquinas',         '{produtos}', '{produtos}', '{produtos}'),
  -- previsão: upsert_previsao_semana (invoker) chamada por usePrevisoes (tela exige "previsao")
  ('previsoes',                      '{previsao}', '{previsao}', '{previsao}'),
  ('previsao_itens',                 '{previsao}', '{previsao}', '{previsao}'),
  ('previsao_item_maquinas',         '{previsao}', '{previsao}', '{previsao}'),
  ('previsao_maquinas_indisponiveis','{previsao}', '{previsao}', '{previsao}'),
  ('previsao_item_adicional_etapa',  '{previsao}', '{previsao}', '{previsao}'),
  ('previsao_equipe_semana',         '{previsao}', '{previsao}', '{previsao}'),
  ('previsao_dias_produtivos',       '{previsao}', '{previsao}', '{previsao}'),
  -- cadastros-base (useCadastrosBase): categoria nasce em Custos (financeiro/custo_hora); operação nasce em
  -- Produtos/Máquinas/Funcionários/Custo-hora; período e dias úteis só em Custo por hora; dias úteis/semana em Capacidade
  ('categorias',                     '{financeiro,custo_hora}', '{}', '{}'),
  ('operacoes',                      '{produtos,maquinas,funcionarios,custo_hora}', '{}', '{}'),
  ('periodos',                       '{}', '{custo_hora}', '{}'),
  ('configuracoes_empresa',          '{}', '{custo_hora,capacidade}', '{}'),
  -- motivos de parada: nenhuma tela grava hoje
  ('motivos_parada',                 '{}', '{}', '{}'),
  -- ocorrências: abrir (RPC) / encerrar_ocorrencia_maquina (invoker) — tela exige producao_real_ocorrencias
  ('ocorrencias_maquina',            '{producao_real_ocorrencias}', '{producao_real_ocorrencias}', '{}'),
  -- paradas do apontamento: registrar (invoker, apontamento), encerrar ocorrência (invoker), editar/converter (definer)
  ('apontamento_paradas',            '{producao_real_apontamento,producao_real_apontamentos_realizados,producao_real_ocorrencias,producao_real_historico}',
                                     '{producao_real_apontamento,producao_real_apontamentos_realizados,producao_real_ocorrencias,producao_real_historico}',
                                     '{producao_real_apontamento,producao_real_apontamentos_realizados,producao_real_ocorrencias,producao_real_historico}');

do $$ declare r record; begin
  for r in select * from autz_mapa loop
    execute format('drop policy if exists usuario_ativo_full_access on public.%I', r.tabela);
    execute format('create policy %I on public.%I for select to authenticated using ((select public.is_usuario_ativo()))', r.tabela || '_leitura_ativo', r.tabela);
    execute format('create policy %I on public.%I for insert to authenticated with check (%s)', r.tabela || '_inserir_modulo', r.tabela,
      case when cardinality(r.ins) = 0 then '(select public.is_admin())' else format('(select public.autz_tem(variadic %L::text[]))', r.ins) end);
    execute format('create policy %1$I on public.%2$I for update to authenticated using (%3$s) with check (%3$s)', r.tabela || '_alterar_modulo', r.tabela,
      case when cardinality(r.upd) = 0 then '(select public.is_admin())' else format('(select public.autz_tem(variadic %L::text[]))', r.upd) end);
    execute format('create policy %I on public.%I for delete to authenticated using (%s)', r.tabela || '_excluir_modulo', r.tabela,
      case when cardinality(r.del) = 0 then '(select public.is_admin())' else format('(select public.autz_tem(variadic %L::text[]))', r.del) end);
  end loop;
end $$;

-- apontamentos_producao: lançar = Apontamento; corrigir = Apontamento/Apontamentos realizados;
-- excluir = Histórico (a MESMA chave que excluir_apontamento_producao já exige). Leitura: inalterada.
drop policy if exists apontamentos_producao_insert on public.apontamentos_producao;
drop policy if exists apontamentos_producao_update on public.apontamentos_producao;
drop policy if exists apontamentos_producao_delete on public.apontamentos_producao;
create policy apontamentos_producao_inserir_modulo on public.apontamentos_producao for insert to authenticated
  with check ((select public.autz_tem('producao_real_apontamento')));
create policy apontamentos_producao_alterar_modulo on public.apontamentos_producao for update to authenticated
  using ((select public.autz_tem('producao_real_apontamento', 'producao_real_apontamentos_realizados')))
  with check ((select public.autz_tem('producao_real_apontamento', 'producao_real_apontamentos_realizados')));
create policy apontamentos_producao_excluir_modulo on public.apontamentos_producao for delete to authenticated
  using ((select public.autz_tem('producao_real_historico')));

-- ausências: mesma chave que as RPCs registrar/editar/atraso já exigem
drop policy if exists ausencias_funcionarios_insert on public.ausencias_funcionarios;
drop policy if exists ausencias_funcionarios_update on public.ausencias_funcionarios;
create policy ausencias_funcionarios_inserir_modulo on public.ausencias_funcionarios for insert to authenticated
  with check ((select public.autz_tem('ausencias_funcionarios')));
create policy ausencias_funcionarios_alterar_modulo on public.ausencias_funcionarios for update to authenticated
  using ((select public.autz_tem('ausencias_funcionarios'))) with check ((select public.autz_tem('ausencias_funcionarios')));

-- ---------------------------------------------------------------------------------------------------
-- 2. Históricos: só quem tem o módulo, e o autor gravado é obrigatoriamente o usuário logado
-- ---------------------------------------------------------------------------------------------------
drop policy if exists usuario_ativo_insert on public.apontamento_producao_historico;
create policy apontamento_producao_historico_inserir_autor on public.apontamento_producao_historico for insert to authenticated
  with check ((select public.autz_tem('producao_real_apontamento', 'producao_real_apontamentos_realizados', 'producao_real_historico'))
              and alterado_por = (select public.escala_usuario_atual()));
drop policy if exists ausencia_funcionario_historico_insert on public.ausencia_funcionario_historico;
create policy ausencia_funcionario_historico_inserir_autor on public.ausencia_funcionario_historico for insert to authenticated
  with check ((select public.autz_tem('ausencias_funcionarios')) and alterado_por = (select public.escala_usuario_atual()));

-- ---------------------------------------------------------------------------------------------------
-- 3. auditoria: o navegador continua registrando eventos (login, troca de senha…), mas "quem" e "quando"
--    passam a ser carimbados pelo banco a partir do JWT — não dá mais para gravar em nome de outro.
-- ---------------------------------------------------------------------------------------------------
create or replace function public.auditoria_carimbar_autor() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if public.autz_contexto_interno() then return new; end if;
  new.quem := coalesce((select u.nome from public.usuarios u where u.auth_user_id = auth.uid() and u.ativo), new.quem);
  new.quando := now();
  return new;
end $$;
revoke all on function public.auditoria_carimbar_autor() from public, anon;
drop trigger if exists trg_auditoria_carimbar_autor on public.auditoria;
create trigger trg_auditoria_carimbar_autor before insert on public.auditoria
  for each row execute function public.auditoria_carimbar_autor();

-- ---------------------------------------------------------------------------------------------------
-- 4. RPCs SECURITY DEFINER sem checagem de permissão: invólucro com checagem; corpo original intocado.
-- ---------------------------------------------------------------------------------------------------
-- 4a. abrir_ocorrencia_maquina — a tela exige producao_real_ocorrencias (ProducaoRealPainelPage.tsx:395)
alter function public.abrir_ocorrencia_maquina(uuid, uuid, uuid, uuid, text) rename to abrir_ocorrencia_maquina__nucleo;
revoke all on function public.abrir_ocorrencia_maquina__nucleo(uuid, uuid, uuid, uuid, text) from public, anon, authenticated;
create function public.abrir_ocorrencia_maquina(p_maquina_id uuid, p_produto_id uuid, p_funcionario_id uuid, p_motivo_id uuid, p_descricao text)
returns public.ocorrencias_maquina language plpgsql security definer set search_path = public, pg_temp as $$
begin
  perform public.autz_exigir('Usuário não tem permissão para registrar ocorrências de máquina', 'producao_real_ocorrencias');
  return public.abrir_ocorrencia_maquina__nucleo(p_maquina_id, p_produto_id, p_funcionario_id, p_motivo_id, p_descricao);
end $$;
revoke all on function public.abrir_ocorrencia_maquina(uuid, uuid, uuid, uuid, text) from public, anon;
grant execute on function public.abrir_ocorrencia_maquina(uuid, uuid, uuid, uuid, text) to authenticated;

-- 4b. editar_apontamento_producao — gap documentado em 20260917100000:38-49. A edição aparece no modal de resumo
--     (ResumoApontamentoModal.tsx:158) aberto pelo Painel (exige producao_real_apontamento, ProducaoRealPainelPage.tsx:365)
--     e por Apontamentos realizados (exige producao_real_apontamentos_realizados, ApontamentosRealizadosPage.tsx:180).
alter function public.editar_apontamento_producao(uuid, uuid, uuid, numeric, numeric, text, text, jsonb) rename to editar_apontamento_producao__nucleo;
revoke all on function public.editar_apontamento_producao__nucleo(uuid, uuid, uuid, numeric, numeric, text, text, jsonb) from public, anon, authenticated;
create function public.editar_apontamento_producao(p_apontamento_id uuid, p_produto_id uuid, p_funcionario_id uuid,
  p_quantidade_produzida numeric, p_quantidade_refugo numeric, p_motivo text, p_observacao text default null, p_paradas jsonb default '[]'::jsonb)
returns public.apontamentos_producao language plpgsql security definer set search_path = public, pg_temp as $$
begin
  perform public.autz_exigir('Usuário não tem permissão para editar apontamentos', 'producao_real_apontamento', 'producao_real_apontamentos_realizados', 'producao_real_historico');
  return public.editar_apontamento_producao__nucleo(p_apontamento_id, p_produto_id, p_funcionario_id, p_quantidade_produzida,
    p_quantidade_refugo, p_motivo, p_observacao, p_paradas);
end $$;
revoke all on function public.editar_apontamento_producao(uuid, uuid, uuid, numeric, numeric, text, text, jsonb) from public, anon;
grant execute on function public.editar_apontamento_producao(uuid, uuid, uuid, numeric, numeric, text, text, jsonb) to authenticated;

-- 4c/4d. custo/hora e valor atribuído (derivados de salários + custos fixos). Continuam acessíveis a quem
--     tem custo/financeiro/funcionários e — por necessidade técnica do snapshot gravado no apontamento
--     (registrar_apontamento_producao_core é invoker e chama estas funções) — aos módulos de Produção Real.
--     Fecha: inativo, conta sem cadastro, usuário sem chave e usuários de outros módulos. Residual: ver relatório.
alter function public.calcular_custo_hora_operacao_vigente(uuid) rename to calcular_custo_hora_operacao_vigente__nucleo;
revoke all on function public.calcular_custo_hora_operacao_vigente__nucleo(uuid) from public, anon, authenticated;
create function public.calcular_custo_hora_operacao_vigente(p_operacao_id uuid) returns numeric
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  perform public.autz_exigir('Usuário não tem permissão para consultar custo por hora', 'custo_hora', 'financeiro', 'funcionarios',
    'producao_real_apontamento', 'producao_real_apontamentos_realizados', 'producao_real_historico', 'producao_real_ocorrencias');
  return public.calcular_custo_hora_operacao_vigente__nucleo(p_operacao_id);
end $$;
revoke all on function public.calcular_custo_hora_operacao_vigente(uuid) from public, anon;
grant execute on function public.calcular_custo_hora_operacao_vigente(uuid) to authenticated;

alter function public.calcular_valor_atribuido_operacao(uuid, uuid, text) rename to calcular_valor_atribuido_operacao__nucleo;
revoke all on function public.calcular_valor_atribuido_operacao__nucleo(uuid, uuid, text) from public, anon, authenticated;
create function public.calcular_valor_atribuido_operacao(p_produto_id uuid, p_operacao_id uuid, p_periodo_id text) returns numeric
language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  perform public.autz_exigir('Usuário não tem permissão para consultar valor atribuído', 'custo_hora', 'financeiro', 'funcionarios',
    'producao_real_apontamento', 'producao_real_apontamentos_realizados', 'producao_real_historico', 'producao_real_ocorrencias');
  return public.calcular_valor_atribuido_operacao__nucleo(p_produto_id, p_operacao_id, p_periodo_id);
end $$;
revoke all on function public.calcular_valor_atribuido_operacao(uuid, uuid, text) from public, anon;
grant execute on function public.calcular_valor_atribuido_operacao(uuid, uuid, text) to authenticated;

-- ---------------------------------------------------------------------------------------------------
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
