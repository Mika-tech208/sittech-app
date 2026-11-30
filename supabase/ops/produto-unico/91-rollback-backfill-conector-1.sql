-- Desfaz 11-backfill-conector-1-unico.sql (o cadastro do Conector 1" único). RECUSA se o produto único já foi usado (Previsão, apontamento, alocação, WIP).
-- Os produtos legados não são tocados. A linha 'backfill' em produto_canonico_ativacoes (append-only) fica como histórico.
do $rb$
declare v_prod uuid; v_n bigint;
begin
  select produto_id into v_prod from public.produto_canonico where codigo = 'CONECTOR_1_UNICO';
  if v_prod is null then raise notice 'nada a desfazer'; return; end if;
  select (select count(*) from public.previsao_itens where produto_id = v_prod)
       + (select count(*) from public.apontamentos_producao where produto_id = v_prod)
       + (select count(*) from public.escala_producao_alocacoes a join public.roteiro_etapas e on e.id = a.etapa_id where e.produto_id = v_prod)
       + (select count(*) from public.wip_controle where produto_id = v_prod) into v_n;
  if v_n > 0 then raise exception 'ROLLBACK_ABORTADO: o Conector 1" único já foi usado (% registros). Nada foi alterado.', v_n; end if;
  delete from public.etapa_legado_mapa where produto_legado_id in (select produto_legado_id from public.produto_legado_mapa where produto_canonico_id = v_prod);
  delete from public.produto_legado_mapa where produto_canonico_id = v_prod;
  delete from public.produto_canonico_arestas a using public.produto_canonico_etapas e where e.etapa_id = a.origem_etapa_id and e.produto_id = v_prod;
  delete from public.produto_canonico_etapas where produto_id = v_prod;
  delete from public.roteiro_etapa_maquinas m using public.roteiro_etapas e where e.id = m.etapa_id and e.produto_id = v_prod;
  delete from public.produto_rotas where produto_id = v_prod;
  delete from public.produto_canonico where produto_id = v_prod;
  delete from public.roteiro_etapas where produto_id = v_prod;
  delete from public.produtos where id = v_prod;
  raise notice 'Conector 1" único removido (%)', v_prod;
end
$rb$;
