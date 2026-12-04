-- Fase 9 / F1 — receita por peça: origem da variação e alternativas determinísticas. Roda na cópia local (sittech_f9_ana_base,
-- backup de PROD 01/12). Só SELECT. Saída: contagens e diferenças PERCENTUAIS (sem preço, sem nome de produto).
\pset pager off
\pset format unaligned
\pset tuples_only on
-- produtos com mais de 1 preço congelado nos apontamentos de produção, por janela
select 'F1_produtos_multipreco|' || j || '|' || count(*) from (
  select j, produto_id from apontamentos_producao, unnest(array[30, 60, 90, 3650]) j
   where status = 'produzindo' and valor_unitario_produto_vigente is not null and data >= current_date - j
   group by j, produto_id having count(distinct valor_unitario_produto_vigente) > 1) x group by j order by j;
select 'F1_linhas_sem_preco_congelado|' || count(*) filter (where valor_unitario_produto_vigente is null) || '|de|' || count(*) from apontamentos_producao where status = 'produzindo';
select 'F1_linhas_sem_preco_ultimos_90d|' || count(*) filter (where valor_unitario_produto_vigente is null) || '|de|' || count(*) from apontamentos_producao where status = 'produzindo' and data >= current_date - 90;
-- o preço muda ENTRE etapas da mesma janela? (diferença só vem da data de gravação: o preço é congelado do produto na hora)
with base as (
  select a.*, re.ordem, (re.ordem = (select max(r2.ordem) from roteiro_etapas r2 where r2.produto_id = a.produto_id)) ultima,
         a.quantidade_produzida - a.quantidade_refugo boa
    from apontamentos_producao a left join roteiro_etapas re on re.id = a.etapa_id
   where a.status = 'produzindo' and a.data >= current_date - 90 and a.valor_unitario_produto_vigente is not null),
prod as (select produto_id from base group by produto_id having count(distinct valor_unitario_produto_vigente) > 1),
calc as (
  select b.produto_id, (select md5(b.produto_id::text)) anon,
    min(valor_unitario_produto_vigente) pmin, max(valor_unitario_produto_vigente) pmax,
    count(distinct valor_unitario_produto_vigente) n_precos,
    count(distinct valor_unitario_produto_vigente) filter (where ultima) n_precos_ultima,
    sum(boa * valor_unitario_produto_vigente) filter (where ultima) / nullif(sum(boa) filter (where ultima), 0) pond_ultima,
    sum(boa * valor_unitario_produto_vigente) / nullif(sum(boa), 0) pond_todas,
    (array_agg(valor_unitario_produto_vigente order by data desc, hora_lancamento desc, id desc))[1] ultimo_preco,
    (array_agg(valor_unitario_produto_vigente order by data desc, hora_lancamento desc, id desc) filter (where ultima))[1] ultimo_preco_ultima,
    sum(boa) filter (where ultima) boa_ultima,
    bool_or(ultima) tem_ultima,
    count(*) filter (where boa = 0 and ultima) linhas_ultima_so_refugo,
    count(distinct data) dias
  from base b where b.produto_id in (select produto_id from prod) group by b.produto_id)
select 'F1_produto|' || left(anon, 6) || '|precos_distintos=' || n_precos || '|na_ultima_etapa=' || n_precos_ultima
  || '|amplitude_hoje(max/min-1)=' || round((pmax / pmin - 1) * 100, 2) || '%'
  || '|receita_total_exata_vs_hoje_min=' || coalesce(round(((pond_ultima) / pmin - 1) * 100, 2)::text, '-') || '%'
  || '|vs_hoje_max=' || coalesce(round(((pond_ultima) / pmax - 1) * 100, 2)::text, '-') || '%'
  || '|ponderada_ultima_vs_todas=' || coalesce(round((pond_ultima / pond_todas - 1) * 100, 3)::text, '-') || '%'
  || '|ponderada_ultima_vs_ultimo_preco=' || coalesce(round((pond_ultima / ultimo_preco_ultima - 1) * 100, 3)::text, '-') || '%'
  || '|tem_producao_acabada=' || coalesce(tem_ultima, false) || '|linhas_ultima_so_refugo=' || linhas_ultima_so_refugo
  from calc order by 1;
-- produto canônico (rotas alternativas): a etapa de maior "ordem" é a etapa FINAL do modelo? (is_ultima_etapa da RPC = maior ordem)
select 'F1_canonico_maior_ordem_eh_final|' || count(*) filter (where final_eh_max) || '|de|' || count(*) || '|etapas_com_ordem_maxima_repetida=' || sum(n_max) from (
  select pc.produto_id,
    (select max(re.ordem) from produto_canonico_etapas e join roteiro_etapas re on re.id = e.etapa_id where e.produto_id = pc.produto_id and e.papel = 'FINAL')
      = (select max(re.ordem) from roteiro_etapas re where re.produto_id = pc.produto_id) final_eh_max,
    (select count(*) - 1 from roteiro_etapas re where re.produto_id = pc.produto_id and re.ordem = (select max(r2.ordem) from roteiro_etapas r2 where r2.produto_id = pc.produto_id)) n_max
  from produto_canonico pc) x;
