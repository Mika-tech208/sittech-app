-- REVERSÃO da D3 (supabase/pendentes/20261211100000_seguranca_d3_auditoria_apontamentos.sql).
-- Devolve o catálogo de antes (funções, ACL, privilégios, gatilhos, policies, constraints). Mantém as linhas de auditoria
-- já gravadas (append-only) e as colunas novas (txid, origem, ator_papel, ator_chaves, autorizacao, apontamento_ref), que ficam inertes.
-- Provado em supabase/tests/seguranca/d3/01_d3_auditoria.test.sql (impressão do catálogo antes × depois da reversão).
-- Atenção: depois da reversão a tela nova continua mandando p_motivo; a exclusão só volta a funcionar com o app anterior
-- (ou seja: reverter banco E app juntos; ver o pacote de publicação).

-- 6. leitura
drop view if exists public.auditoria_apontamentos;
drop policy if exists apontamento_producao_historico_leitura_admin on public.apontamento_producao_historico;
create policy usuario_ativo_full_access on public.apontamento_producao_historico
  for select to authenticated using (is_usuario_ativo());

-- 5. exclusão: volta o invólucro de 1 argumento da V15-1
drop function if exists public.excluir_apontamento_producao(uuid, text);
create function public.excluir_apontamento_producao(p_apontamento_id uuid) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  perform public.excluir_apontamento_producao__nucleo(p_apontamento_id);
end $$;
revoke all on function public.excluir_apontamento_producao(uuid) from public, anon;
grant execute on function public.excluir_apontamento_producao(uuid) to authenticated;

-- 4. trilhas
drop trigger if exists trg_apontamento_historico_imutavel on public.apontamento_producao_historico;
drop trigger if exists trg_apontamento_historico_imutavel_trunc on public.apontamento_producao_historico;
drop trigger if exists trg_registro_versoes_imutavel_trunc on public.registro_versoes;
drop function if exists public.apontamento_historico_trg_imutavel();
drop trigger if exists trg_apontamento_historico_ref on public.apontamento_producao_historico;
drop function if exists public.apontamento_historico_trg_ref();

-- 3. registro automático
drop trigger if exists trg_registro_versoes on public.apontamento_paradas;
drop trigger if exists trg_registro_versoes_exclusao on public.apontamento_producao_historico;
alter table public.registro_versoes alter column txid drop default;
alter table public.apontamento_producao_historico alter column txid drop default;
alter table public.apontamento_regularizacao_historica alter column txid drop default;
drop index if exists public.idx_registro_versoes_txid;
drop index if exists public.idx_apontamento_producao_historico_txid;
drop index if exists public.idx_apontamento_regularizacao_historica_txid;
-- a constraint volta à lista original. Se já houver versões das tabelas novas (paradas / exclusão de histórico gravadas
-- enquanto a D3 esteve no ar), ela volta como NOT VALID: as linhas da trilha ficam intactas e as gravações novas seguem a
-- regra original. Sem essas linhas, volta idêntica à de antes (validada).
do $$ begin
  alter table public.registro_versoes drop constraint registro_versoes_tabela_check;
  if exists (select 1 from public.registro_versoes where tabela in ('apontamento_paradas', 'apontamento_producao_historico')) then
    alter table public.registro_versoes add constraint registro_versoes_tabela_check
      check (tabela = any (array['apontamentos_producao','ausencias_funcionarios','previsao_equipe_semana','previsao_dias_produtivos'])) not valid;
  else
    alter table public.registro_versoes add constraint registro_versoes_tabela_check
      check (tabela = any (array['apontamentos_producao','ausencias_funcionarios','previsao_equipe_semana','previsao_dias_produtivos']));
  end if;
end $$;
-- função do gatilho: corpo original (migration 20261102100000)
create or replace function public.registro_versoes_trg()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_old jsonb; v_new jsonb; v_base jsonb; v_chave text; v_ator uuid;
begin
  if tg_op in ('UPDATE', 'DELETE') then v_old := to_jsonb(old); end if;
  if tg_op in ('INSERT', 'UPDATE') then v_new := to_jsonb(new); end if;
  -- UPDATE que só mexe em atualizado_em (ou nada) não é uma versão
  if tg_op = 'UPDATE' and (v_old - 'atualizado_em') = (v_new - 'atualizado_em') then return null; end if;
  v_base := coalesce(v_new, v_old);
  v_chave := case tg_table_name
    when 'previsao_equipe_semana' then (v_base ->> 'previsao_id') || '|' || (v_base ->> 'funcionario_id')
    when 'previsao_dias_produtivos' then (v_base ->> 'previsao_id') || '|' || (v_base ->> 'dia')
    else v_base ->> 'id' end;
  select id into v_ator from public.usuarios where auth_user_id = auth.uid();
  insert into public.registro_versoes (tabela, registro_chave, op, ator, linha, linha_anterior)
  values (tg_table_name, v_chave, left(tg_op, 1), v_ator, v_new, v_old);
  return null;
end;
$$;
revoke all on function public.registro_versoes_trg() from public, anon, authenticated;

-- 2. paradas/ocorrências
grant execute on function public.vincular_ocorrencias_encerradas_ao_apontamento(uuid) to authenticated;
drop function if exists public.encerrar_ocorrencia_maquina(uuid, text);
alter function public.encerrar_ocorrencia_maquina__nucleo(uuid, text) rename to encerrar_ocorrencia_maquina;
grant execute on function public.encerrar_ocorrencia_maquina(uuid, text) to authenticated;

-- 1. escrita direta
grant insert, update, delete on public.apontamentos_producao to authenticated;
grant insert, update, delete on public.apontamento_paradas to authenticated;
grant insert, update, delete on public.ocorrencias_maquina to authenticated;
grant insert on public.apontamento_producao_historico to authenticated;

-- PostgREST: recarrega o cache de funções na hora do COMMIT (volta a assinatura de 1 argumento)
notify pgrst, 'reload schema';
