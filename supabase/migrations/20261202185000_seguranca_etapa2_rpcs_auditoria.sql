-- APLICADA EM PRODUÇÃO em 02/12/2026 ~18:50 (transação única), após backup antes-etapas2-3-seguranca-20261202-1849. PROD conferido idêntico ao estado testado (1237 itens).
-- ETAPA 2 de segurança: blocos 0 (auxiliares), 3 (auditoria carimbada) e 4 (invólucros com checagem nas RPCs) de proposta-correcao.sql, sem alteração.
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
