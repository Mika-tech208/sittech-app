-- Sittech — PRODUTO ÚNICO COM MAIS DE UM PRODUTO (ex.: Conector 3/4" e Conector 1"), 01/12/2026.
-- Antes: as funções de conversão da Previsão pegavam "o primeiro" produto canônico (limit 1) e somavam os itens de TODOS os legados mapeados, de qualquer produto.
-- Com um segundo produto único cadastrado isso juntaria produtos diferentes num item só. Esta migration:
--   1) produto_unico_converter_previsao / produto_unico_unificar_previsao: convertem POR PRODUTO canônico (parâmetro opcional p_produto; null = cada produto que tem itens legados na
--      Previsão, cada um com o seu item, o seu backup e a sua linha em produto_unico_conversoes). Todas as checagens passam a ser do produto (legados dele, apontamentos dele).
--   2) produto_unico_reverter_previsao / produto_unico_separar_previsao: revertem as conversões PENDENTES (não revertidas) da Previsão, de um produto (p_produto) ou de todos.
--   3) mensagens das guardas sem o nome fixo "Conector 3/4".
--   4) produto_unico_desabilitar_planejamento: recusa se QUALQUER produto único tiver item na Previsão (antes olhava só o Conector 3/4).
--   5) produto_unico_ativar (cutover OPERACIONAL, buffers físicos 'conector34:*'): continua só para o Conector 3/4 e agora RECUSA se houver outro produto único cadastrado
--      (os buffers físicos dos outros produtos não existem; ativar o cutover global os deixaria sem catálogo). O planejamento (Previsão/plano futuro) já é global e não muda.
-- Comportamento com UM só produto canônico (hoje em PROD): idêntico ao anterior.
-- Reversão: supabase/rollbacks/20261201100000_rollback_produto_unico_multiplos.sql

-- =========================================================================
-- 1) Conversão POR PRODUTO
-- =========================================================================
drop function if exists public.produto_unico_unificar_previsao(uuid);
drop function if exists public.produto_unico_separar_previsao(uuid);
drop function if exists public.produto_unico_converter_previsao(uuid, numeric, text);
drop function if exists public.produto_unico_reverter_previsao(uuid, text);

create or replace function public.produto_unico_converter_previsao(p_previsao uuid, p_valor_unitario numeric default null, p_feito_por text default 'script', p_produto uuid default null)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_semana date;
  v_cut date;
  v_prods uuid[];
  v_prod uuid;
  v_nome text;
  v_valor numeric;
  v_problemas text;
  v_qtd numeric;
  v_n_itens int;
  v_item uuid;
  v_backup jsonb;
  v_n_maq int;
  v_res jsonb := '[]'::jsonb;
begin
  perform set_config('sittech.produto_unico_bypass', 'on', true);
  select semana_inicio into v_semana from public.previsoes where id = p_previsao for update;
  if v_semana is null then raise exception 'F2_PREVISAO_INEXISTENTE'; end if;
  if extract(isodow from v_semana) <> 1 or v_semana < date '2026-11-02' then raise exception 'F2_SEMANA_INVALIDA: % (segunda-feira >= 2026-11-02)', v_semana; end if;

  v_cut := least(public.produto_unico_planejamento_desde(), public.produto_unico_cutover());   -- início do PLANEJAMENTO efetivo (cutover implica planejamento)
  if v_cut is null then raise exception 'F2_SEM_CUTOVER: o planejamento do produto único ainda não foi habilitado (produto_unico_habilitar_planejamento)'; end if;
  if v_cut > v_semana then raise exception 'F2_CUTOVER_POSTERIOR: planejamento/cutover % é depois da semana %', v_cut, v_semana; end if;

  if p_produto is not null then
    if not exists (select 1 from public.produto_canonico where produto_id = p_produto) then raise exception 'F2_PRODUTO_NAO_E_UNICO: % não é um produto único', p_produto; end if;
    v_prods := array[p_produto];
  else
    -- cada produto único que tem item PREVISTO de algum dos seus legados nesta Previsão
    select coalesce(array_agg(distinct m.produto_canonico_id), '{}') into v_prods
      from public.previsao_itens i join public.produto_legado_mapa m on m.produto_legado_id = i.produto_id
     where i.previsao_id = p_previsao and i.tipo = 'previsto';
    if cardinality(v_prods) = 0 then
      if exists (select 1 from public.produto_canonico) then raise exception 'F2_SEM_ITEM_LEGADO: a Previsão % não tem item previsto dos legados', p_previsao; end if;
      raise exception 'F2_SEM_CANONICO: rode o backfill F1';
    end if;
  end if;

  foreach v_prod in array v_prods loop
    select c.nome_exibicao, p.valor_unitario into v_nome, v_valor from public.produto_canonico c join public.produtos p on p.id = c.produto_id where c.produto_id = v_prod;
    select string_agg(x, '; ') into v_problemas from public.produto_canonico_problemas(v_prod) x;
    if v_problemas is not null then raise exception 'F2_CANONICO_COM_PROBLEMAS (%): %', v_nome, v_problemas; end if;
    v_valor := coalesce(case when p_produto is not null then p_valor_unitario end, v_valor);

    if exists (select 1 from public.previsao_itens where previsao_id = p_previsao and produto_id = v_prod and tipo = 'previsto') then
      v_res := v_res || jsonb_build_object('produto_canonico_id', v_prod, 'nome', v_nome, 'ja_convertida', true);
      continue;
    end if;

    select count(*), coalesce(sum(i.quantidade), 0) into v_n_itens, v_qtd
      from public.previsao_itens i join public.produto_legado_mapa m on m.produto_legado_id = i.produto_id and m.produto_canonico_id = v_prod
     where i.previsao_id = p_previsao and i.tipo = 'previsto';
    if v_n_itens = 0 then raise exception 'F2_SEM_ITEM_LEGADO: a Previsão % não tem item previsto dos legados de %', p_previsao, v_nome; end if;

    if exists (select 1 from public.previsao_itens i join public.produto_legado_mapa m on m.produto_legado_id = i.produto_id and m.produto_canonico_id = v_prod
                where i.previsao_id = p_previsao and i.tipo = 'realizado') then
      raise exception 'F2_REALIZADO_LEGADO: há item "realizado" manual dos legados de % nesta semana; trate antes (não é convertido)', v_nome;
    end if;
    if exists (select 1 from public.previsao_itens i join public.produto_legado_mapa m on m.produto_legado_id = i.produto_id and m.produto_canonico_id = v_prod
                where i.previsao_id = p_previsao and i.tipo = 'previsto' and i.quantidade_adicional > 0)
       or exists (select 1 from public.previsao_item_adicional_etapa a join public.previsao_itens i on i.id = a.item_id
                   join public.produto_legado_mapa m on m.produto_legado_id = i.produto_id and m.produto_canonico_id = v_prod where i.previsao_id = p_previsao) then
      raise exception 'F2_ADICIONAL_NAO_SUPORTADO: carga adicional (por etapa) não é convertida na v1 do produto único (%)', v_nome;
    end if;
    if exists (select 1 from public.apontamentos_producao a join public.produto_legado_mapa m on m.produto_legado_id = a.produto_id and m.produto_canonico_id = v_prod
                where a.data between v_semana and v_semana + 6) then
      raise exception 'F2_APONTAMENTO_LEGADO_NA_SEMANA: já há apontamento dos legados de % na semana %; cutover tem que ser no início da semana', v_nome, v_semana;
    end if;

    -- backup completo (linhas inteiras) ANTES de qualquer alteração — só os legados DESTE produto
    select jsonb_build_object(
      'itens', coalesce((select jsonb_agg(to_jsonb(i) order by i.id) from public.previsao_itens i join public.produto_legado_mapa m on m.produto_legado_id = i.produto_id and m.produto_canonico_id = v_prod
                          where i.previsao_id = p_previsao and i.tipo = 'previsto'), '[]'::jsonb),
      'maquinas', coalesce((select jsonb_agg(to_jsonb(im) order by im.item_id, im.etapa_id, im.maquina_id) from public.previsao_item_maquinas im join public.previsao_itens i on i.id = im.item_id
                             join public.produto_legado_mapa m on m.produto_legado_id = i.produto_id and m.produto_canonico_id = v_prod
                            where i.previsao_id = p_previsao and i.tipo = 'previsto'), '[]'::jsonb))
      into v_backup;

    insert into public.previsao_itens (previsao_id, tipo, produto_id, produto_nome, valor_unitario, quantidade, quantidade_adicional)
      values (p_previsao, 'previsto', v_prod, v_nome, v_valor, v_qtd, 0) returning id into v_item;
    insert into public.previsao_item_maquinas (item_id, etapa_id, maquina_id)
      select distinct v_item, l.etapa_canonica_id, im.maquina_id
        from public.previsao_item_maquinas im
        join public.previsao_itens i on i.id = im.item_id
        join public.produto_legado_mapa m on m.produto_legado_id = i.produto_id and m.produto_canonico_id = v_prod
        join public.etapa_legado_mapa l on l.etapa_legado_id = im.etapa_id
       where i.previsao_id = p_previsao and i.tipo = 'previsto';
    get diagnostics v_n_maq = row_count;
    delete from public.previsao_itens i using public.produto_legado_mapa m
     where i.previsao_id = p_previsao and i.tipo = 'previsto' and i.produto_id = m.produto_legado_id and m.produto_canonico_id = v_prod;

    insert into public.produto_unico_conversoes (previsao_id, semana_inicio, acao, feito_por, resumo, backup)
      values (p_previsao, v_semana, 'converter', p_feito_por,
              jsonb_build_object('produto_canonico_id', v_prod, 'item_canonico_id', v_item, 'quantidade', v_qtd, 'valor_unitario', v_valor, 'itens_legado_removidos', v_n_itens, 'maquinas_canonicas', v_n_maq, 'cutover', v_cut), v_backup);
    insert into public.produto_canonico_ativacoes (acao, cutover, feito_por, detalhes)
      values ('unificar_previsao', v_cut, p_feito_por, jsonb_build_object('previsao_id', p_previsao, 'semana', v_semana, 'quantidade', v_qtd, 'produto_canonico_id', v_prod));
    v_res := v_res || jsonb_build_object('produto_canonico_id', v_prod, 'nome', v_nome, 'ja_convertida', false, 'item_canonico_id', v_item, 'quantidade', v_qtd,
                                         'itens_legado_removidos', v_n_itens, 'maquinas_canonicas', v_n_maq);
  end loop;

  perform set_config('sittech.produto_unico_bypass', 'off', true);
  -- compatível com o formato antigo (um produto): campos do primeiro + lista completa em 'produtos'
  return (v_res -> 0) || jsonb_build_object('semana', v_semana, 'cutover', v_cut, 'produtos', v_res,
                                            'ja_convertida', not exists (select 1 from jsonb_array_elements(v_res) e where not (e ->> 'ja_convertida')::boolean));
end;
$$;

-- =========================================================================
-- 2) Reversão das conversões PENDENTES (de um produto ou de todos)
-- =========================================================================
create or replace function public.produto_unico_reverter_previsao(p_previsao uuid, p_feito_por text default 'script', p_produto uuid default null)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_semana date;
  v_conv record;
  v_prod uuid;
  v_etapas uuid[];
  v_usos text;
  v_n bigint;
  v_cut date;
  v_res jsonb := '[]'::jsonb;
begin
  perform set_config('sittech.produto_unico_bypass', 'on', true);
  select semana_inicio into v_semana from public.previsoes where id = p_previsao for update;
  if v_semana is null then raise exception 'F2_PREVISAO_INEXISTENTE'; end if;
  v_cut := least(public.produto_unico_planejamento_desde(), public.produto_unico_cutover());

  for v_conv in
    select c.* from public.produto_unico_conversoes c
     where c.previsao_id = p_previsao and c.acao = 'converter'
       and (p_produto is null or (c.resumo ->> 'produto_canonico_id')::uuid = p_produto)
       -- pendente = nenhuma reversão aponta para ela (as reversões antigas também gravam 'conversao_revertida')
       and not exists (select 1 from public.produto_unico_conversoes r where r.previsao_id = p_previsao and r.acao = 'reverter' and (r.resumo ->> 'conversao_revertida')::bigint = c.id)
     order by c.id desc
  loop
    v_prod := (v_conv.resumo ->> 'produto_canonico_id')::uuid;
    select coalesce(array_agg(id), '{}') into v_etapas from public.roteiro_etapas where produto_id = v_prod;
    v_usos := '';
    select count(*) into v_n from public.escala_producao_alocacoes a join public.escala_producao_dias d on d.data = a.data
     where d.previsao_id = p_previsao and (a.produto_id = v_prod or a.etapa_id = any(v_etapas) or a.distribuicao::text like '%' || v_prod::text || '%');
    if v_n > 0 then v_usos := v_usos || format(' alocacoes_no_canonico=%s', v_n); end if;
    select count(*) into v_n from public.apontamentos_producao a where a.produto_id = v_prod and a.data between v_semana and v_semana + 6;
    if v_n > 0 then v_usos := v_usos || format(' apontamentos_no_canonico=%s', v_n); end if;
    if v_usos <> '' then raise exception 'F2_REVERSAO_ABORTADA: o canônico já foi usado (%). Restaure o plano legado da semana (e trate os apontamentos) antes.', v_usos; end if;

    delete from public.previsao_itens where previsao_id = p_previsao and produto_id = v_prod and tipo = 'previsto';
    insert into public.previsao_itens select * from jsonb_populate_recordset(null::public.previsao_itens, v_conv.backup -> 'itens');
    insert into public.previsao_item_maquinas select * from jsonb_populate_recordset(null::public.previsao_item_maquinas, v_conv.backup -> 'maquinas');

    insert into public.produto_unico_conversoes (previsao_id, semana_inicio, acao, feito_por, resumo)
      values (p_previsao, v_semana, 'reverter', p_feito_por, jsonb_build_object('conversao_revertida', v_conv.id, 'produto_canonico_id', v_prod,
                                                                               'itens_restaurados', jsonb_array_length(v_conv.backup -> 'itens'), 'cutover_mantido', v_cut));
    insert into public.produto_canonico_ativacoes (acao, cutover, feito_por, detalhes)
      values ('separar_previsao', v_cut, p_feito_por, jsonb_build_object('previsao_id', p_previsao, 'semana', v_semana, 'produto_canonico_id', v_prod));
    v_res := v_res || jsonb_build_object('produto_canonico_id', v_prod, 'itens_restaurados', jsonb_array_length(v_conv.backup -> 'itens'));
  end loop;

  if jsonb_array_length(v_res) = 0 then raise exception 'F2_NADA_A_REVERTER: não há conversão pendente nesta Previsão'; end if;
  perform set_config('sittech.produto_unico_bypass', 'off', true);
  return jsonb_build_object('semana', v_semana, 'itens_restaurados', (select sum((e ->> 'itens_restaurados')::int) from jsonb_array_elements(v_res) e), 'cutover_mantido', v_cut, 'produtos', v_res);
end;
$$;

revoke all on function public.produto_unico_converter_previsao(uuid, numeric, text, uuid) from public, anon, authenticated;
revoke all on function public.produto_unico_reverter_previsao(uuid, text, uuid) from public, anon, authenticated;
grant execute on function public.produto_unico_converter_previsao(uuid, numeric, text, uuid) to service_role;
grant execute on function public.produto_unico_reverter_previsao(uuid, text, uuid) to service_role;

-- botões da Previsão (permissão da Previsão)
create or replace function public.produto_unico_unificar_previsao(p_previsao uuid, p_produto uuid default null)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare v_nome text;
begin
  if not (public.is_admin() or public.has_permissao('previsao')) then raise exception 'PRODUTO_UNICO_SEM_PERMISSAO: sem permissão para alterar a Previsão'; end if;
  select nome into v_nome from public.usuarios where auth_user_id = auth.uid() and ativo = true;
  return public.produto_unico_converter_previsao(p_previsao, null, 'usuario:' || coalesce(v_nome, '?'), p_produto);
end;
$$;
create or replace function public.produto_unico_separar_previsao(p_previsao uuid, p_produto uuid default null)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare v_nome text;
begin
  if not (public.is_admin() or public.has_permissao('previsao')) then raise exception 'PRODUTO_UNICO_SEM_PERMISSAO: sem permissão para alterar a Previsão'; end if;
  select nome into v_nome from public.usuarios where auth_user_id = auth.uid() and ativo = true;
  return public.produto_unico_reverter_previsao(p_previsao, 'usuario:' || coalesce(v_nome, '?'), p_produto);
end;
$$;
revoke all on function public.produto_unico_unificar_previsao(uuid, uuid) from public, anon;
revoke all on function public.produto_unico_separar_previsao(uuid, uuid) from public, anon;
grant execute on function public.produto_unico_unificar_previsao(uuid, uuid) to authenticated, service_role;
grant execute on function public.produto_unico_separar_previsao(uuid, uuid) to authenticated, service_role;

-- =========================================================================
-- 3) Guardas: mesmas regras, mensagens sem o nome fixo do Conector 3/4
-- =========================================================================
create or replace function public.produto_unico_trg_guarda_apontamento() returns trigger
language plpgsql security definer set search_path to 'public', 'pg_temp' as $fn$
declare v_cut date; v_legado boolean; v_canonico boolean; v_nome text;
begin
  if new.produto_id is null or current_setting('sittech.produto_unico_bypass', true) = 'on' then return new; end if;
  select (valor #>> '{}')::date into v_cut from public.escala_parametros where chave = 'produto_unico_cutover' and jsonb_typeof(valor) = 'string';
  select exists (select 1 from public.produto_legado_mapa where produto_legado_id = new.produto_id), exists (select 1 from public.produto_canonico where produto_id = new.produto_id) into v_legado, v_canonico;
  if not v_legado and not v_canonico then return new; end if;
  if v_canonico and (v_cut is null or date_trunc('week', new.data)::date < v_cut) then
    -- EXCEÇÃO: apontamento manual no produto único em semana de PLANEJAMENTO, com a escala automática desligada
    if public.escala_operacao_manual() and public.produto_unico_modo(new.data) = 'PLANEJAMENTO' then return new; end if;
    raise exception 'APONTAMENTO_CANONICO_ANTES_DO_CUTOVER: data % é anterior ao cutover (%); lance no produto da época (Convencional/Automática)', new.data, v_cut using errcode = 'P0001';
  end if;
  if v_legado and v_cut is not null and date_trunc('week', new.data)::date >= v_cut then
    select c.nome_exibicao into v_nome from public.produto_legado_mapa m join public.produto_canonico c on c.produto_id = m.produto_canonico_id where m.produto_legado_id = new.produto_id;
    raise exception 'APONTAMENTO_LEGADO_APOS_CUTOVER: data % usa o produto único (cutover %); lance no %', new.data, v_cut, coalesce(v_nome, 'produto único') using errcode = 'P0001';
  end if;
  return new;
end;
$fn$;

create or replace function public.produto_unico_trg_guarda_adicional_etapa()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare v_nome text;
begin
  select c.nome_exibicao into v_nome from public.previsao_itens i join public.produto_canonico c on c.produto_id = i.produto_id where i.id = new.item_id;
  if v_nome is not null then
    raise exception 'PRODUTO_UNICO_ADICIONAL_ETAPA_NAO_SUPORTADO: carga adicional por etapa não é suportada no % (produto único); use a quantidade do item', v_nome using errcode = 'P0001';
  end if;
  return new;
end;
$$;

-- =========================================================================
-- 4) Desabilitar o planejamento: recusa se QUALQUER produto único estiver na Previsão
-- =========================================================================
create or replace function public.produto_unico_desabilitar_planejamento(p_feito_por text default 'script')
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_prod uuid; v_des date; v_sem text; v_ativ record; v_det jsonb; v_lista text; v_n_aloc bigint; v_apont bigint;
begin
  perform pg_advisory_xact_lock(hashtextextended('produto_unico_ativacao', 0));
  v_des := public.produto_unico_planejamento_desde();
  if v_des is null then return jsonb_build_object('ja_desabilitado', true); end if;
  if public.produto_unico_cutover() is not null then raise exception 'DESABILITAR_ABORTADO: o cutover (%) está ligado; rode antes produto_unico_desativar()', public.produto_unico_cutover(); end if;
  select produto_id into v_prod from public.produto_canonico where codigo = 'CONECTOR_3_4_UNICO';
  select string_agg(distinct to_char(p.semana_inicio, 'YYYY-MM-DD') || ' (' || c.nome_exibicao || ')', ', ') into v_sem
    from public.previsoes p join public.previsao_itens i on i.previsao_id = p.id join public.produto_canonico c on c.produto_id = i.produto_id;
  if v_sem is not null then
    raise exception 'DESABILITAR_ABORTADO: a Previsão da(s) semana(s) % ainda tem item de produto único. Use "Separar" (restaura os itens legados do backup) ou exclua o item e repita. Nada foi alterado.', v_sem;
  end if;
  select * into v_ativ from public.produto_canonico_ativacoes where acao = 'habilitar_planejamento' and cutover = v_des order by id desc limit 1;
  v_det := coalesce(v_ativ.detalhes, '{}'::jsonb);
  select count(*) into v_apont from public.apontamentos_producao where produto_id = v_prod;
  select count(*) into v_n_aloc from public.escala_producao_alocacoes a join public.produto_canonico_etapas ce on ce.etapa_id = a.etapa_id;

  alter table public.escala_parametros disable trigger trg_escala_parametros_evento;
  alter table public.escala_parametros disable trigger trg_escala_plano_versao;
  update public.escala_parametros set valor = 'null'::jsonb, atualizado_em = now() where chave = 'produto_unico_planejamento_desde';
  for v_lista in select jsonb_array_elements_text(coalesce(v_det -> 'listas_adicionadas', '[]'::jsonb)) loop
    update public.escala_parametros set valor = coalesce((select jsonb_agg(e) from jsonb_array_elements(valor) e where e <> to_jsonb(to_char(v_des, 'YYYY-MM-DD'))), '[]'::jsonb), atualizado_em = now() where chave = v_lista;
  end loop;
  alter table public.escala_parametros enable trigger trg_escala_plano_versao;
  alter table public.escala_parametros enable trigger trg_escala_parametros_evento;
  if v_apont = 0 then update public.produtos set ativo = coalesce((v_det ->> 'produto_ativo_antes')::boolean, false) where id = v_prod; end if;

  insert into public.produto_canonico_ativacoes (acao, cutover, feito_por, detalhes)
    values ('desabilitar_planejamento', v_des, p_feito_por, jsonb_build_object('apontamentos_produto_unico', v_apont, 'alocacoes_canonicas_restantes', v_n_aloc));
  return jsonb_build_object('ja_desabilitado', false, 'planejamento_anterior', v_des, 'apontamentos_produto_unico', v_apont, 'alocacoes_canonicas_restantes', v_n_aloc);
end;
$$;
revoke all on function public.produto_unico_desabilitar_planejamento(text) from public, anon, authenticated;
grant execute on function public.produto_unico_desabilitar_planejamento(text) to service_role;

-- =========================================================================
-- 5) Cutover OPERACIONAL: só o Conector 3/4 tem buffers físicos -> recusa com mais de um produto único
--    (envolve a função existente; o corpo original não muda)
-- =========================================================================
do $$
begin
  if exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'produto_unico_ativar_conector34') then
    raise notice 'produto_unico_ativar_conector34 já existe (migration reaplicada)';
  else
    alter function public.produto_unico_ativar(date, text, boolean) rename to produto_unico_ativar_conector34;
  end if;
end $$;
revoke all on function public.produto_unico_ativar_conector34(date, text, boolean) from public, anon, authenticated, service_role;

create or replace function public.produto_unico_ativar(p_cutover date, p_feito_por text default 'script', p_par_m8 boolean default false)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare v_outros text;
begin
  select string_agg(nome_exibicao, ', ') into v_outros from public.produto_canonico where codigo <> 'CONECTOR_3_4_UNICO';
  if v_outros is not null then
    raise exception 'ATIVAR_MULTIPLOS_PRODUTOS: o cutover operacional (buffers físicos) só existe para o Conector 3/4; há outro(s) produto(s) único(s) cadastrado(s): %. Nada foi alterado.', v_outros;
  end if;
  return public.produto_unico_ativar_conector34(p_cutover, p_feito_por, p_par_m8);
end;
$$;
revoke all on function public.produto_unico_ativar(date, text, boolean) from public, anon, authenticated;
grant execute on function public.produto_unico_ativar(date, text, boolean) to service_role;

notify pgrst, 'reload schema';
