-- D3 (Fase 10) — auditoria das alterações de apontamento. PENDENTE: NÃO aplicar em DEV/PROD sem autorização do usuário.
-- Base: origin/main f10e322 + V15-4 (estado de PROD em 04/12). Compatível com a R2 aplicada antes ou depois (provado em
-- supabase/tests/seguranca/d3). Reversão: supabase/rollbacks/20261211100000_seguranca_d3_auditoria_apontamentos.sql
--
-- O que faz (detalhe e provas em docs/precision-ui/fase10/D3-AUDITORIA.md, branch chore/precision-ui-fase0):
--   1. Fecha a escrita DIRETA pela API (papel authenticated/anon) em apontamentos_producao, apontamento_paradas,
--      ocorrencias_maquina e apontamento_producao_historico. Nenhuma tela usa essas vias: todas gravam por RPC.
--      Os serviços internos (service_role) já não tinham esses privilégios: continuam usando as mesmas RPCs.
--   2. Paradas e ocorrências: encerrar_ocorrencia_maquina e vincular_ocorrencias_encerradas_ao_apontamento gravavam como o
--      próprio usuário (SECURITY INVOKER). A primeira vira invólucro do dono (mesmo nome, assinatura e retorno; corpo
--      original intocado em __nucleo) com a mesma chave que a RLS exigia (admin ou producao_real_ocorrencias). A segunda só é
--      chamada de dentro do lançamento (funções do dono): sai da chamada direta pelo navegador.
--   3. O registro automático (registro_versoes, append-only desde 26/10) passa a guardar txid, origem (método + rota que o
--      PostgREST registrou; sem rota = servidor/SQL), papel e chaves do autor no momento, e a autorização administrativa
--      (data liberada da regularização ou reabertura válida). Passa a cobrir também apontamento_paradas e a exclusão
--      física de linhas do histórico (só a exclusão de funcionário faz isso, e copia tudo para o próprio log).
--   4. Trilhas imutáveis: histórico com motivo sem UPDATE (exceto o SET NULL automático da FK) e sem TRUNCATE;
--      registro_versoes sem TRUNCATE (UPDATE/DELETE já eram barrados).
--   5. Motivo obrigatório na exclusão: excluir_apontamento_producao(p_apontamento_id, p_motivo). O motivo vai para o
--      histórico. Chamada sem motivo = erro MOTIVO_EXCLUSAO_OBRIGATORIO (a tela nova pede o motivo).
--   6. Leitura: o histórico com motivo deixa de ser legível por qualquer usuário ativo e passa a ser só do admin (nenhuma
--      tela de operador o lê). View auditoria_apontamentos para admin ou chave `auditoria`, com preço e custo congelados
--      ocultos para quem não pode vê-los (mesmas regras da V15 e da R2).
-- O que NÃO muda: regras de lançamento, edição, retroativo, regularização, reabertura e fechamento físico; flags; motores;
-- dados existentes; leituras das telas; prazos (dia anterior continua editável como hoje).

do $$ begin
  if has_table_privilege('authenticated', 'public.apontamentos_producao', 'select') then
    raise exception 'D3 depende da V15-4 (apontamentos_producao com privilégio de SELECT por coluna)';
  end if;
  if to_regprocedure('public.excluir_apontamento_producao(uuid)') is null
     or to_regprocedure('public.excluir_apontamento_producao__nucleo(uuid)') is null then
    raise exception 'D3 depende da V15-1 (excluir_apontamento_producao(uuid) como invólucro de __nucleo)';
  end if;
  if to_regprocedure('public.encerrar_ocorrencia_maquina__nucleo(uuid,text)') is not null then
    raise exception 'D3 já aplicada (encerrar_ocorrencia_maquina__nucleo existe)';
  end if;
end $$;

-- ===== 1. escrita direta pela API =====
revoke insert, update, delete on public.apontamentos_producao from authenticated, anon;
revoke insert, update, delete on public.apontamento_paradas from authenticated, anon;
revoke insert, update, delete on public.ocorrencias_maquina from authenticated, anon;
revoke insert on public.apontamento_producao_historico from authenticated, anon;
-- As policies de escrita ficam no lugar, inertes (sem o privilégio não são avaliadas): a reversão só devolve o GRANT.

-- ===== 2. paradas/ocorrências gravadas pelo dono =====
alter function public.encerrar_ocorrencia_maquina(uuid, text) rename to encerrar_ocorrencia_maquina__nucleo;
revoke all on function public.encerrar_ocorrencia_maquina__nucleo(uuid, text) from public, anon, authenticated;
create function public.encerrar_ocorrencia_maquina(p_ocorrencia_id uuid, p_descricao_solucao text)
returns public.ocorrencias_maquina language plpgsql security definer set search_path = public, pg_temp as $$
begin
  -- Mesma chave que a RLS cobrava do usuário (UPDATE em ocorrencias_maquina = admin ou producao_real_ocorrencias; o INSERT
  -- das paradas aceitava um conjunto que a contém). Usuário inativo/inexistente: segue para o núcleo, que dá a MESMA
  -- mensagem de hoje.
  if not public.autz_contexto_interno() and public.is_usuario_ativo() and not public.autz_tem('producao_real_ocorrencias') then
    raise exception using errcode = '42501', message = 'AUTZ_SEM_PERMISSAO: Usuário não tem permissão para encerrar ocorrências';
  end if;
  return public.encerrar_ocorrencia_maquina__nucleo(p_ocorrencia_id, p_descricao_solucao);
end $$;
revoke all on function public.encerrar_ocorrencia_maquina(uuid, text) from public, anon;
grant execute on function public.encerrar_ocorrencia_maquina(uuid, text) to authenticated;
comment on function public.encerrar_ocorrencia_maquina(uuid, text) is
  'D3: invólucro do dono (grava as paradas sem privilégio direto do usuário); corpo original em __nucleo.';
-- só é chamada pelos núcleos do lançamento (SECURITY DEFINER, dono postgres); nenhuma tela a chama
revoke execute on function public.vincular_ocorrencias_encerradas_ao_apontamento(uuid) from authenticated;

-- ===== 3. registro automático enriquecido =====
-- colunas novas SEM default no ADD (linhas antigas ficam NULL = "antes da auditoria completa"); default depois.
alter table public.registro_versoes add column if not exists txid bigint, add column if not exists origem text,
  add column if not exists ator_papel text, add column if not exists ator_chaves text[], add column if not exists autorizacao text;
alter table public.registro_versoes alter column txid set default txid_current();
alter table public.apontamento_producao_historico add column if not exists txid bigint;
alter table public.apontamento_producao_historico alter column txid set default txid_current();
alter table public.apontamento_regularizacao_historica add column if not exists txid bigint;
alter table public.apontamento_regularizacao_historica alter column txid set default txid_current();
-- apontamento_ref: cópia do apontamento_id que NÃO é zerada quando o apontamento é excluído (a FK zera apontamento_id;
-- sem isto, as edições de um apontamento excluído perdem o vínculo — já são 94 linhas assim). Preenchida por gatilho.
alter table public.apontamento_producao_historico add column if not exists apontamento_ref uuid;
create or replace function public.apontamento_historico_trg_ref()
returns trigger language plpgsql set search_path = public, pg_temp as $$
begin
  new.apontamento_ref := coalesce(new.apontamento_id, (new.dados_anteriores ->> 'apontamento_id')::uuid);
  return new;
end;
$$;
revoke all on function public.apontamento_historico_trg_ref() from public, anon, authenticated;
drop trigger if exists trg_apontamento_historico_ref on public.apontamento_producao_historico;
create trigger trg_apontamento_historico_ref before insert on public.apontamento_producao_historico
  for each row execute function public.apontamento_historico_trg_ref();
create index if not exists idx_registro_versoes_txid on public.registro_versoes (txid) where txid is not null;
create index if not exists idx_apontamento_producao_historico_txid on public.apontamento_producao_historico (txid) where txid is not null;
create index if not exists idx_apontamento_regularizacao_historica_txid on public.apontamento_regularizacao_historica (txid) where txid is not null;

alter table public.registro_versoes drop constraint registro_versoes_tabela_check;
alter table public.registro_versoes add constraint registro_versoes_tabela_check
  check (tabela = any (array['apontamentos_producao','ausencias_funcionarios','previsao_equipe_semana','previsao_dias_produtivos',
                             'apontamento_paradas','apontamento_producao_historico']));

create or replace function public.registro_versoes_trg()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_old jsonb; v_new jsonb; v_base jsonb; v_chave text; v_ator uuid; v_papel text; v_chaves text[];
  v_origem text; v_aut text; v_data date; v_per text; v_ab uuid; v_role text;
begin
  if tg_op in ('UPDATE', 'DELETE') then v_old := to_jsonb(old); end if;
  if tg_op in ('INSERT', 'UPDATE') then v_new := to_jsonb(new); end if;
  -- UPDATE que só mexe em atualizado_em (ou nada) não é uma versão (regra original, mantida)
  if tg_op = 'UPDATE' and (v_old - 'atualizado_em') = (v_new - 'atualizado_em') then return null; end if;
  v_base := coalesce(v_new, v_old);
  v_chave := case tg_table_name
    when 'previsao_equipe_semana' then (v_base ->> 'previsao_id') || '|' || (v_base ->> 'funcionario_id')
    when 'previsao_dias_produtivos' then (v_base ->> 'previsao_id') || '|' || (v_base ->> 'dia')
    else v_base ->> 'id' end;
  select u.id, u.papel into v_ator, v_papel from public.usuarios u where u.auth_user_id = auth.uid();
  if v_ator is not null then
    select array_agg(up.permissao order by up.permissao) into v_chaves from public.usuario_permissoes up where up.usuario_id = v_ator;
  else
    -- sem usuário: papel do JWT (service_role = rotas /api, cron) ou 'sql' (migration/console)
    v_role := coalesce(nullif(nullif(current_setting('request.jwt.claims', true), ''), 'null')::jsonb ->> 'role',
                       nullif(current_setting('request.jwt.claim.role', true), ''));
    v_papel := coalesce(v_role, 'sql');
  end if;
  -- origem: o PostgREST define request.method/request.path em toda requisição (é a rota chamada; o cliente não escolhe
  -- o valor). Sem eles = servidor ou SQL direto.
  v_origem := case
    when nullif(current_setting('request.method', true), '') is not null
      then current_setting('request.method', true) || ' ' || coalesce(nullif(current_setting('request.path', true), ''), '?')
    when auth.uid() is not null then 'jwt_sem_rota'
    else 'servidor_ou_sql' end;
  -- autorização administrativa que valeu para esta gravação
  if tg_table_name = 'apontamentos_producao' then
    v_data := coalesce((v_old ->> 'data')::date, (v_new ->> 'data')::date);
    v_per := coalesce(v_old ->> 'periodo_id', v_new ->> 'periodo_id');
    if public.regularizacao_em_curso() then
      v_aut := 'REGULARIZACAO_DATA_LIBERADA:' || v_data;
    else
      select a.id into v_ab from public.escala_fechamento_aberturas a
       where a.data = v_data and a.periodo_id = v_per and a.dispositivo = 'reabertura' and a.valido_ate > now()
       order by a.aberto_em desc limit 1;
      if v_ab is not null then v_aut := 'REABERTURA:' || v_ab; end if;
    end if;
  end if;
  insert into public.registro_versoes (tabela, registro_chave, op, ator, linha, linha_anterior, origem, ator_papel, ator_chaves, autorizacao)
  values (tg_table_name, v_chave, left(tg_op, 1), v_ator, v_new, v_old, v_origem, v_papel, v_chaves, v_aut);
  return null;
end;
$$;
revoke all on function public.registro_versoes_trg() from public, anon, authenticated;

drop trigger if exists trg_registro_versoes on public.apontamento_paradas;
create trigger trg_registro_versoes after insert or update or delete on public.apontamento_paradas
  for each row execute function public.registro_versoes_trg();
-- exclusão física de linha do histórico (só a exclusão de funcionário sem unificação faz isso) fica no registro automático
drop trigger if exists trg_registro_versoes_exclusao on public.apontamento_producao_historico;
create trigger trg_registro_versoes_exclusao after delete on public.apontamento_producao_historico
  for each row execute function public.registro_versoes_trg();

-- ===== 4. trilhas imutáveis =====
create or replace function public.apontamento_historico_trg_imutavel()
returns trigger language plpgsql set search_path = public, pg_temp as $$
begin
  if tg_op = 'TRUNCATE' then
    raise exception 'APONTAMENTO_HISTORICO_IMUTAVEL: o histórico de apontamentos é append-only';
  end if;
  -- única alteração permitida: a FK (ON DELETE SET NULL) zera apontamento_id quando o apontamento é excluído
  if old.apontamento_id is not null and new.apontamento_id is null
     and (to_jsonb(old) - 'apontamento_id') = (to_jsonb(new) - 'apontamento_id') then
    return new;
  end if;
  raise exception 'APONTAMENTO_HISTORICO_IMUTAVEL: o histórico de apontamentos é append-only';
end;
$$;
revoke all on function public.apontamento_historico_trg_imutavel() from public, anon, authenticated;
drop trigger if exists trg_apontamento_historico_imutavel on public.apontamento_producao_historico;
create trigger trg_apontamento_historico_imutavel before update on public.apontamento_producao_historico
  for each row execute function public.apontamento_historico_trg_imutavel();
drop trigger if exists trg_apontamento_historico_imutavel_trunc on public.apontamento_producao_historico;
create trigger trg_apontamento_historico_imutavel_trunc before truncate on public.apontamento_producao_historico
  for each statement execute function public.apontamento_historico_trg_imutavel();
drop trigger if exists trg_registro_versoes_imutavel_trunc on public.registro_versoes;
create trigger trg_registro_versoes_imutavel_trunc before truncate on public.registro_versoes
  for each statement execute function public.registro_versoes_trg_imutavel();

-- ===== 5. motivo obrigatório na exclusão =====
-- O invólucro de 1 argumento (V15-1) sai; o novo tem o mesmo nome, p_motivo com default (a chamada antiga recebe a mensagem
-- MOTIVO_EXCLUSAO_OBRIGATORIO em vez de "função não encontrada"). Mesmas checagens e mensagens do núcleo de hoje, na mesma
-- ordem; a única diferença é o motivo, exigido e gravado no histórico. O núcleo antigo fica intocado (sem EXECUTE).
drop function public.excluir_apontamento_producao(uuid);
create function public.excluir_apontamento_producao(p_apontamento_id uuid, p_motivo text default null)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_usuario_id uuid;
  v_apontamento apontamentos_producao;
  v_paradas_manuais jsonb;
  v_ocorrencias_desvinculadas jsonb;
  v_dados_anteriores jsonb;
begin
  select id into v_usuario_id from usuarios where auth_user_id = auth.uid() and ativo = true;
  if v_usuario_id is null then
    raise exception 'Usuário autenticado não encontrado ou inativo';
  end if;

  if not (public.is_admin() or public.has_permissao('producao_real_historico')) then
    raise exception 'Usuário não tem permissão para excluir apontamentos';
  end if;

  if p_motivo is null or length(trim(p_motivo)) = 0 then
    raise exception 'MOTIVO_EXCLUSAO_OBRIGATORIO: informe o motivo da exclusão';
  end if;

  select * into v_apontamento from apontamentos_producao where id = p_apontamento_id;
  if not found then
    raise exception 'Apontamento % não encontrado', p_apontamento_id;
  end if;

  select coalesce(jsonb_agg(jsonb_build_object(
    'motivo_id', motivo_id, 'minutos', minutos, 'descricao', descricao
  )), '[]'::jsonb)
  into v_paradas_manuais
  from apontamento_paradas
  where apontamento_id = p_apontamento_id and ocorrencia_id is null;

  select coalesce(jsonb_agg(distinct ocorrencia_id), '[]'::jsonb)
  into v_ocorrencias_desvinculadas
  from apontamento_paradas
  where apontamento_id = p_apontamento_id and ocorrencia_id is not null;

  v_dados_anteriores := jsonb_build_object(
    'apontamento_id', v_apontamento.id,
    'maquina_id', v_apontamento.maquina_id,
    'produto_id', v_apontamento.produto_id,
    'funcionario_id', v_apontamento.funcionario_id,
    'data', v_apontamento.data,
    'periodo_id', v_apontamento.periodo_id,
    'status', v_apontamento.status,
    'quantidade_produzida', v_apontamento.quantidade_produzida,
    'quantidade_refugo', v_apontamento.quantidade_refugo,
    'motivo_sem_producao', v_apontamento.motivo_sem_producao,
    'descricao_sem_producao', v_apontamento.descricao_sem_producao,
    'observacao', v_apontamento.observacao,
    'paradas_manuais', v_paradas_manuais,
    'ocorrencias_desvinculadas', v_ocorrencias_desvinculadas
  );

  insert into apontamento_producao_historico (apontamento_id, dados_anteriores, dados_novos, alterado_por, motivo)
  values (p_apontamento_id, v_dados_anteriores, jsonb_build_object('excluido', true), v_usuario_id, trim(p_motivo));

  delete from apontamentos_producao where id = p_apontamento_id;
end;
$$;
revoke all on function public.excluir_apontamento_producao(uuid, text) from public, anon;
grant execute on function public.excluir_apontamento_producao(uuid, text) to authenticated;
comment on function public.excluir_apontamento_producao(uuid, text) is
  'D3: exclusão com motivo obrigatório (gravado no histórico). Mesmas checagens do núcleo da V15-1.';

-- ===== 6. leitura =====
-- 6a. histórico com motivo: só admin (antes: qualquer usuário ativo lia autor, data e motivo de todas as correções).
--     Nenhuma tela lê esta tabela; as funções que a leem são do dono (não passam pela RLS).
drop policy if exists usuario_ativo_full_access on public.apontamento_producao_historico;
create policy apontamento_producao_historico_leitura_admin on public.apontamento_producao_historico
  for select to authenticated using ((select public.is_admin()));

-- 6b. leitura pronta da auditoria. Roda como dono e FILTRA por regra: admin ou chave `auditoria` (a mesma da tabela
--     public.auditoria). Preço e custo congelados saem de antes/depois para quem não pode vê-los (V15 e R2).
create or replace view public.auditoria_apontamentos with (security_barrier = true) as
with base as (
  select r.*,
         case when r.tabela = 'apontamentos_producao' then r.registro_chave
              when r.tabela = 'apontamento_paradas' then coalesce(r.linha, r.linha_anterior) ->> 'apontamento_id'
              when r.tabela = 'apontamento_producao_historico' then coalesce(r.linha_anterior ->> 'apontamento_ref', r.linha_anterior ->> 'apontamento_id', r.linha_anterior -> 'dados_anteriores' ->> 'apontamento_id')
         end as apontamento_ref,
         (public.is_admin() or public.pode_ver_preco_venda()) as ver_preco,
         public.autz_tem('financeiro', 'custo_hora') as ver_custo
    from public.registro_versoes r
   where r.tabela in ('apontamentos_producao', 'apontamento_paradas', 'apontamento_producao_historico')
     and (public.is_admin() or public.has_permissao('auditoria'))
)
select b.registrado_em as quando,
       b.ator as usuario_id,
       b.ator_papel as papel,
       b.ator_chaves as chaves,
       b.tabela,
       b.registro_chave as registro,
       b.apontamento_ref as apontamento_id,
       coalesce(ap.linha ->> 'data', ap.linha_anterior ->> 'data')::date as data_apontamento,
       coalesce(ap.linha ->> 'periodo_id', ap.linha_anterior ->> 'periodo_id') as periodo_id,
       case b.op when 'I' then 'INCLUSAO' when 'U' then 'ALTERACAO' else 'EXCLUSAO' end as tipo,
       (select array_agg(k order by k) from jsonb_object_keys(coalesce(b.linha, b.linha_anterior)) k
         where k <> 'atualizado_em' and (b.linha -> k) is distinct from (b.linha_anterior -> k)) as campos_alterados,
       case when b.linha_anterior is null then null else b.linha_anterior
         - case when b.ver_preco then '{}'::text[] else array['valor_unitario_produto_vigente'] end
         - case when b.ver_custo then '{}'::text[] else array['custo_hora_operacao_vigente', 'custo_operacional_periodo_vigente', 'custo_unitario_referencia_periodo_vigente'] end end as antes,
       case when b.linha is null then null else b.linha
         - case when b.ver_preco then '{}'::text[] else array['valor_unitario_produto_vigente'] end
         - case when b.ver_custo then '{}'::text[] else array['custo_hora_operacao_vigente', 'custo_operacional_periodo_vigente', 'custo_unitario_referencia_periodo_vigente'] end end as depois,
       coalesce(h.motivo, case when g.id is not null then coalesce(g.observacao, 'Regularização histórica (data liberada)') end) as motivo,
       case
         when g.id is not null then 'REGULARIZACAO_HISTORICA'
         when b.origem like 'POST /rpc/%' then 'RPC:' || substr(b.origem, 11)
         when b.origem like 'PATCH %' or b.origem like 'POST /%' or b.origem like 'DELETE %' or b.origem like 'PUT %' then 'API_DIRETA:' || b.origem
         when b.origem is null then 'ANTERIOR_A_AUDITORIA'
         else upper(b.origem) end as origem,
       b.autorizacao,
       (b.registrado_em at time zone 'America/Sao_Paulo')::date
         - coalesce(ap.linha ->> 'data', ap.linha_anterior ->> 'data')::date as idade_dias,
       b.txid
  from base b
  -- data/período do apontamento: da própria linha (apontamento) ou da última versão do apontamento (paradas/histórico)
  left join lateral (select x.linha, x.linha_anterior from public.registro_versoes x
                      where x.tabela = 'apontamentos_producao' and x.registro_chave = b.apontamento_ref
                      order by (x.id = b.id) desc, x.registrado_em desc limit 1) ap on true
  -- motivo: linha do histórico gravada na MESMA transação para o mesmo apontamento; exclusão casa com a linha de
  -- exclusão ({"excluido": true}), alteração com a de alteração; inclusão não tem motivo (salvo regularização, abaixo)
  left join lateral (select h.motivo from public.apontamento_producao_historico h
                      where h.txid = b.txid and b.txid is not null
                        and coalesce(h.apontamento_ref, h.apontamento_id)::text = b.apontamento_ref
                        and case b.tabela
                              when 'apontamentos_producao' then b.op <> 'I' and (b.op = 'D') = coalesce((h.dados_novos ->> 'excluido')::boolean, false)
                              when 'apontamento_paradas' then b.op = 'D' or not coalesce((h.dados_novos ->> 'excluido')::boolean, false)
                              else true end
                      order by ((b.op = 'D') = coalesce((h.dados_novos ->> 'excluido')::boolean, false)) desc, h.alterado_em desc, h.id limit 1) h on true
  left join lateral (select g.id, g.observacao from public.apontamento_regularizacao_historica g
                      where g.txid = b.txid and b.txid is not null and g.apontamento_id::text = b.apontamento_ref limit 1) g on true;
revoke all on public.auditoria_apontamentos from public, anon;
grant select on public.auditoria_apontamentos to authenticated, service_role;
comment on view public.auditoria_apontamentos is
  'D3: uma linha por inclusão/alteração/exclusão de apontamento, parada ou linha do histórico. Só admin ou chave auditoria.';

-- PostgREST: recarrega o cache de funções na hora do COMMIT (a assinatura nova de excluir_apontamento_producao)
notify pgrst, 'reload schema';
