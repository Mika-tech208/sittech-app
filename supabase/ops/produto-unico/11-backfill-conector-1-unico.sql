-- Sittech — BACKFILL NÃO DESTRUTIVO do produto único "Conector 1"" (56251-053) com 2 rotas (Convencional / Automática M8). NÃO É MIGRATION (dados): executar à mão,
-- DEPOIS da migration 20261201100000_produto_unico_multiplos (sem ela a conversão da Previsão juntaria produtos diferentes). Mesma lógica do 10-backfill-conector-unico.sql (Conector 3/4).
--
-- O que faz (uma transação; idempotente — se CONECTOR_1_UNICO já existe, só revalida):
--   • cria o produto único com etapas NOVAS copiadas dos legados (metas e máquinas elegíveis idênticas; operação idêntica):
--       ordem 0 M8 "Rosquear + Parafusar" (Automática) · 1 Rosquear · 2 Parafusar (Convencional) · 3 Etiquetar (COMUM) · 4 Embalar (FINAL)
--   • rotas ROTA 1 — Convencional / ROTA 2 — Automática; grafo (Rosquear->Parafusar->Etiquetar, M8->Etiquetar, Etiquetar->Embalar); mapa produto/etapa legado -> único
--   • ATIVO já na criação se o planejamento do produto único estiver habilitado (produto_unico_planejamento_desde, global — hoje 2026-11-09): o item passa a ser o
--     usado na Previsão; senão nasce inativo (como o 3/4 nasceu)
--   • trilha em produto_canonico_ativacoes (acao 'backfill')
-- O que NÃO faz: não toca nos produtos/etapas/apontamentos/Previsão LEGADOS (continuam ativos para apontamento, como no 3/4); não liga cutover; não cria item de Previsão.
-- ABORTA (sem gravar nada) se: a migration 20261201100000 não estiver aplicada; legados ausentes ou com roteiro diferente do esperado; Etiquetar/Embalar divergirem
-- (operação, máquinas ou metas); algum legado já mapeado; o cadastro único tiver problema.
-- Preço: valor_unitario do produto único = o do Convencional (0,1825; o da Automática também é 0,1825).
-- Reversão (só se nada usou o produto ainda): 91-rollback-backfill-conector-1.sql

do $backfill$
declare
  v_conv constant uuid := '447e23d7-5e58-4954-abcb-3b9d86853c3c';   -- Conector 1"                       (56251-053)
  v_auto constant uuid := 'c933d6da-fcee-4605-846e-8f113ec04853';   -- Conector 1" - Maquina Automatíca  (56251-053)
  v_codigo constant text := 'CONECTOR_1_UNICO';
  v_preco numeric; v_ref text; v_prio text; v_ativo boolean;
  v_prod uuid; v_rota1 uuid; v_rota2 uuid;
  r record;
  e_conv_ros uuid; e_conv_par uuid; e_conv_eti uuid; e_conv_emb uuid; e_auto_m8 uuid; e_auto_eti uuid; e_auto_emb uuid;
  c_m8 uuid; c_ros uuid; c_par uuid; c_eti uuid; c_emb uuid;
  v_problemas text;
begin
  if not exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'produto_unico_ativar_conector34') then
    raise exception 'falta a migration 20261201100000_produto_unico_multiplos (conversão por produto); aplique antes';
  end if;
  if exists (select 1 from public.produto_canonico where codigo = v_codigo) then
    select produto_id into v_prod from public.produto_canonico where codigo = v_codigo;
    select string_agg(p, '; ') into v_problemas from public.produto_canonico_problemas(v_prod) p;
    if v_problemas is not null then raise exception 'produto único já existe mas com problemas: %', v_problemas; end if;
    raise notice 'backfill: % já existe (%), nada a fazer (revalidado: íntegro)', v_codigo, v_prod;
    return;
  end if;

  if (select count(*) from public.produtos where id in (v_conv, v_auto)) <> 2 then raise exception 'produtos legados Conector 1" (Convencional/Automática) não encontrados'; end if;
  if exists (select 1 from public.produto_legado_mapa where produto_legado_id in (v_conv, v_auto)) then raise exception 'legado já mapeado para outro produto único'; end if;

  select valor_unitario, referencia, prioridade into v_preco, v_ref, v_prio from public.produtos where id = v_conv;

  select e.id into strict e_conv_ros from public.roteiro_etapas e join public.operacoes o on o.id = e.operacao_id where e.produto_id = v_conv and o.nome = 'Rosquear';
  select e.id into strict e_conv_par from public.roteiro_etapas e join public.operacoes o on o.id = e.operacao_id where e.produto_id = v_conv and o.nome = 'Parafusar';
  select e.id into strict e_conv_eti from public.roteiro_etapas e join public.operacoes o on o.id = e.operacao_id where e.produto_id = v_conv and o.nome = 'Etiquetar';
  select e.id into strict e_conv_emb from public.roteiro_etapas e join public.operacoes o on o.id = e.operacao_id where e.produto_id = v_conv and o.nome = 'Embalar';
  select e.id into strict e_auto_m8 from public.roteiro_etapas e join public.operacoes o on o.id = e.operacao_id where e.produto_id = v_auto and o.nome = 'Rosquear + Parafusar';
  select e.id into strict e_auto_eti from public.roteiro_etapas e join public.operacoes o on o.id = e.operacao_id where e.produto_id = v_auto and o.nome = 'Etiquetar';
  select e.id into strict e_auto_emb from public.roteiro_etapas e join public.operacoes o on o.id = e.operacao_id where e.produto_id = v_auto and o.nome = 'Embalar';
  if (select count(*) from public.roteiro_etapas where produto_id = v_conv) <> 4 or (select count(*) from public.roteiro_etapas where produto_id = v_auto) <> 3 then
    raise exception 'roteiro dos legados mudou (esperado 4 + 3 etapas)';
  end if;

  for r in select * from (values ('Etiquetar', e_conv_eti, e_auto_eti), ('Embalar', e_conv_emb, e_auto_emb)) t(rotulo, ec, ea) loop
    if (select operacao_id from public.roteiro_etapas where id = r.ec) is distinct from (select operacao_id from public.roteiro_etapas where id = r.ea) then
      raise exception 'etapa comum %: operações diferentes', r.rotulo; end if;
    if exists ((select maquina_id from public.roteiro_etapa_maquinas where etapa_id = r.ec except select maquina_id from public.roteiro_etapa_maquinas where etapa_id = r.ea)
               union all (select maquina_id from public.roteiro_etapa_maquinas where etapa_id = r.ea except select maquina_id from public.roteiro_etapa_maquinas where etapa_id = r.ec)) then
      raise exception 'etapa comum %: conjuntos de máquinas diferentes', r.rotulo; end if;
    if (select (meta_m1, meta_m2, meta_m3, meta_t1, meta_t2, meta_t3) from public.roteiro_etapas where id = r.ec)
       is distinct from (select (meta_m1, meta_m2, meta_m3, meta_t1, meta_t2, meta_t3) from public.roteiro_etapas where id = r.ea) then
      raise exception 'etapa comum %: metas diferentes', r.rotulo; end if;
  end loop;

  v_ativo := public.produto_unico_planejamento_desde() is not null or public.produto_unico_cutover() is not null;
  insert into public.produtos (nome, referencia, valor_unitario, ativo, prioridade)
    values ('Conector 1" (Produto Único)', v_ref, v_preco, v_ativo, v_prio) returning id into v_prod;
  insert into public.produto_canonico (produto_id, codigo, nome_exibicao, observacao)
    values (v_prod, v_codigo, 'Conector 1"', 'Produto único Conector 1" (56251-053) com 2 rotas (Convencional/Automática M8)');
  insert into public.produto_rotas (produto_id, codigo, nome, tipo, ordem) values (v_prod, 'CONVENCIONAL', 'ROTA 1 — Convencional', 'convencional', 1) returning id into v_rota1;
  insert into public.produto_rotas (produto_id, codigo, nome, tipo, ordem) values (v_prod, 'AUTOMATICA', 'ROTA 2 — Automática', 'automatica', 2) returning id into v_rota2;

  insert into public.roteiro_etapas (produto_id, operacao_id, ordem, meta_m1, meta_m2, meta_m3, meta_t1, meta_t2, meta_t3)
    select v_prod, operacao_id, 0, meta_m1, meta_m2, meta_m3, meta_t1, meta_t2, meta_t3 from public.roteiro_etapas where id = e_auto_m8 returning id into c_m8;
  insert into public.roteiro_etapas (produto_id, operacao_id, ordem, meta_m1, meta_m2, meta_m3, meta_t1, meta_t2, meta_t3)
    select v_prod, operacao_id, 1, meta_m1, meta_m2, meta_m3, meta_t1, meta_t2, meta_t3 from public.roteiro_etapas where id = e_conv_ros returning id into c_ros;
  insert into public.roteiro_etapas (produto_id, operacao_id, ordem, meta_m1, meta_m2, meta_m3, meta_t1, meta_t2, meta_t3)
    select v_prod, operacao_id, 2, meta_m1, meta_m2, meta_m3, meta_t1, meta_t2, meta_t3 from public.roteiro_etapas where id = e_conv_par returning id into c_par;
  insert into public.roteiro_etapas (produto_id, operacao_id, ordem, meta_m1, meta_m2, meta_m3, meta_t1, meta_t2, meta_t3)
    select v_prod, operacao_id, 3, meta_m1, meta_m2, meta_m3, meta_t1, meta_t2, meta_t3 from public.roteiro_etapas where id = e_conv_eti returning id into c_eti;
  insert into public.roteiro_etapas (produto_id, operacao_id, ordem, meta_m1, meta_m2, meta_m3, meta_t1, meta_t2, meta_t3)
    select v_prod, operacao_id, 4, meta_m1, meta_m2, meta_m3, meta_t1, meta_t2, meta_t3 from public.roteiro_etapas where id = e_conv_emb returning id into c_emb;
  insert into public.roteiro_etapa_maquinas (etapa_id, maquina_id)
    select c.novo, m.maquina_id from (values (c_m8, e_auto_m8), (c_ros, e_conv_ros), (c_par, e_conv_par), (c_eti, e_conv_eti), (c_emb, e_conv_emb)) c(novo, velho)
    join public.roteiro_etapa_maquinas m on m.etapa_id = c.velho;

  insert into public.produto_canonico_etapas (etapa_id, produto_id, rota_id, papel) values
    (c_m8, v_prod, v_rota2, 'ROTA'), (c_ros, v_prod, v_rota1, 'ROTA'), (c_par, v_prod, v_rota1, 'ROTA'), (c_eti, v_prod, null, 'COMUM'), (c_emb, v_prod, null, 'FINAL');
  insert into public.produto_canonico_arestas (origem_etapa_id, destino_etapa_id) values (c_ros, c_par), (c_par, c_eti), (c_m8, c_eti), (c_eti, c_emb);

  insert into public.produto_legado_mapa (produto_legado_id, produto_canonico_id, rota_id, observacao) values
    (v_conv, v_prod, v_rota1, 'Conector 1" Convencional -> ROTA 1'), (v_auto, v_prod, v_rota2, 'Conector 1" Máquina Automática -> ROTA 2');
  insert into public.etapa_legado_mapa (etapa_legado_id, etapa_canonica_id, produto_legado_id) values
    (e_conv_ros, c_ros, v_conv), (e_conv_par, c_par, v_conv), (e_conv_eti, c_eti, v_conv), (e_conv_emb, c_emb, v_conv),
    (e_auto_m8, c_m8, v_auto), (e_auto_eti, c_eti, v_auto), (e_auto_emb, c_emb, v_auto);

  select string_agg(p, '; ') into v_problemas from public.produto_canonico_problemas(v_prod) p;
  if v_problemas is not null then raise exception 'cadastro do produto único com problemas: %', v_problemas; end if;

  insert into public.produto_canonico_ativacoes (acao, feito_por, detalhes)
    values ('backfill', 'script 11-backfill-conector-1-unico.sql', jsonb_build_object('codigo', v_codigo, 'produto_canonico_id', v_prod, 'produto_ativo', v_ativo, 'rota1', v_rota1, 'rota2', v_rota2,
                                                                                    'etapas', jsonb_build_object('m8', c_m8, 'rosquear', c_ros, 'parafusar', c_par, 'etiquetar', c_eti, 'embalar', c_emb)));
  raise notice 'backfill: produto único % criado (ativo=%)', v_prod, v_ativo;
end
$backfill$;
