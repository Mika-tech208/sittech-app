-- V15 / 09 — ETAPA V15-1 SOZINHA (migration 20261203120000, sem a revogação de coluna da V15-4) sobre as etapas 1–3:
--   (1) o que é GRAVADO pelo cenário da tela (tempo real, retroativo, sem produção, editar, converter, editar sem
--       produção, excluir) é idêntico sem e com a V15-1 (mesma transação, savepoints);
--   (2) COMPATIBILIDADE com o app atual de produção: as leituras diretas da coluna de preço (P1–P8: tabela, select *,
--       embed, previsão, apontamento, históricos) devolvem o MESMO resultado de hoje para TODOS os perfis, com os
--       mesmos valores para admin; nada passa a dar 42501;
--   (3) o que já muda na V15-1: valor atribuído (P9) e linha devolvida pela RPC (P10) sem preço para quem não pode ver;
--       views de preço (P11–P13) com a regra final; núcleos fora do navegador; recusas iguais às da V15 completa.
-- Termina em ROLLBACK.
begin;
\ir _v15_comum.sql
\ir _sondas_preco.sql
\ir ../proposta-correcao.sql

create temp table cen (rotulo text primary key, perfil text, retorno text, id uuid);
grant all on cen to public;
create or replace function pg_temp.cen_rpc(p_rotulo text, p_perfil text, p_expr text) returns void language plpgsql as $f$
declare v text;
begin
  v := pg_temp.valor_como(p_perfil, p_expr, false);
  insert into cen values (p_rotulo, p_perfil, v, case when v !~ '^ERRO' and split_part(v, '|', 2) ~ '^[0-9a-f-]{36}$' then split_part(v, '|', 2)::uuid end);
end $f$;
create or replace function pg_temp.cen_captura() returns text language plpgsql as $f$
declare j text; r record;
begin
  select jsonb_build_object(
    'apontamentos', (select jsonb_agg(to_jsonb(a) - 'id' order by a.idempotency_key) from apontamentos_producao a where a.idempotency_key::text like '00000000-0000-4000-8000-0000000e000%'),
    'paradas', (select jsonb_agg(to_jsonb(p) - 'id' - 'apontamento_id' order by a.idempotency_key, p.minutos, p.descricao)
                  from apontamento_paradas p join apontamentos_producao a on a.id = p.apontamento_id where a.idempotency_key::text like '00000000-0000-4000-8000-0000000e000%'),
    'historico', (select jsonb_agg(to_jsonb(h) - 'id' - 'apontamento_id' order by h.alterado_em, coalesce(h.motivo, ''), h.dados_novos::text)
                    from apontamento_producao_historico h where h.apontamento_id in (select id from cen) or (h.dados_anteriores ->> 'apontamento_id')::uuid in (select id from cen)),
    'rastro', pg_temp.rastro(),
    'recusas', (select jsonb_object_agg(rotulo, retorno) from cen where retorno ~ '^ERRO'))::text into j;
  for r in select rotulo, id from cen where id is not null loop
    j := replace(j, r.id::text, '<' || split_part(r.rotulo, ' ', 1) || '>');
  end loop;
  return j;
end $f$;

-- leituras do app ATUAL (origin/main) como admin: preço de produtos e itens de previsão lidos direto da coluna
create or replace function pg_temp.leitura_app_atual() returns text language sql as $f$
  select md5(coalesce((select string_agg(id || ':' || coalesce(valor_unitario::text, 'null'), ',' order by id) from public.produtos), '')
          || '#' || coalesce((select string_agg(i.id || ':' || coalesce(i.valor_unitario::text, 'null'), ',' order by i.id)
                                from public.previsoes pv join public.previsao_itens i on i.previsao_id = pv.id), '')
          || '#' || coalesce((select string_agg(id || ':' || coalesce(valor_unitario_produto_vigente::text, 'null'), ',' order by id) from public.apontamentos_producao), ''));
$f$;
grant execute on function pg_temp.leitura_app_atual() to public;

savepoint sem_v15;
\ir _cenario_lancamento.sql
\set cap_sem :cap
\set ret_sem :ret
rollback to savepoint sem_v15;

select pg_temp.sondar_preco('hoje');
select pg_temp.valor_como('admin', 'pg_temp.leitura_app_atual()') as app_admin_antes \gset

\ir _v15_1_aplicar.sql

savepoint com_v15;
\ir _cenario_lancamento.sql
\set cap_com :cap
\set ret_com :ret
rollback to savepoint com_v15;

select pg_temp.sondar_preco('v15_1');
select pg_temp.valor_como('admin', 'pg_temp.leitura_app_atual()') as app_admin_depois \gset
select pg_temp.valor_como('comum', 'pg_temp.leitura_app_atual()') as app_comum_depois \gset

\echo '== VIA|fase|via|perfis que leem o preço (hoje × V15-1) =='
select pg_temp.resumo_preco('hoje');
select pg_temp.resumo_preco('v15_1');
select 'RET|sem|' || :'ret_sem';
select 'RET|v15_1|' || :'ret_com';
select 'CAP|md5_sem=' || md5(:'cap_sem') || '|md5_com=' || md5(:'cap_com');

-- (1) gravação idêntica
select pg_temp.chk((:'cap_sem')::jsonb -> 'recusas' = 'null'::jsonb, 'cenário SEM V15-1: as 8 operações da tela aceitas');
select pg_temp.chk(:'cap_sem' = :'cap_com',
  'V15-1: o que foi GRAVADO é idêntico sem e com a V15-1 (preço e custo/hora congelados, meta, janela, autor, paradas, histórico, rastro)');
select pg_temp.chk(:'ret_com' = 'S1=false; S2=false; S3=false; S4=false; S5=false; S6=false; S7=false; S8=excluido',
  'V15-1: o operador lança/edita/converte/exclui normalmente; a linha devolvida vem sem o preço (o app atual não lê esse campo)');

-- (2) compatibilidade: leituras diretas iguais às de hoje
select pg_temp.chk(not exists (
    select 1 from sonda_preco h join sonda_preco v on v.perfil = h.perfil and v.via = h.via and v.fase = 'v15_1'
     where h.fase = 'hoje' and h.via ~ '^P[1-8] ' and (h.le is distinct from v.le or (h.retorno ~ '^ERRO') is distinct from (v.retorno ~ '^ERRO'))),
  'V15-1 COMPATÍVEL: P1–P8 (coluna na tabela, select *, embed, previsão, apontamento, históricos) dão o mesmo resultado de hoje para TODOS os perfis');
select pg_temp.chk(not exists (select 1 from sonda_preco v where v.fase = 'v15_1' and v.via ~ '^P[1-8] ' and v.retorno like 'ERRO[42501]%'
                                 and not exists (select 1 from sonda_preco h where h.fase = 'hoje' and h.perfil = v.perfil and h.via = v.via and h.retorno like 'ERRO[42501]%')),
  'V15-1 COMPATÍVEL: nenhuma leitura direta passa a dar 42501 (só os 42501 que já existem hoje, ex.: anon) — ' ||
  (select count(*) from sonda_preco where fase = 'v15_1' and via ~ '^P[1-8] ' and retorno like 'ERRO[42501]%') || ' recusas iguais às de hoje');
select pg_temp.chk(:'app_admin_antes' = :'app_admin_depois' and :'app_admin_depois' !~ '^ERRO',
  'V15-1 COMPATÍVEL: admin lê pela coluna (como o app atual) exatamente os mesmos preços de produtos, itens de previsão e apontamentos');
select pg_temp.chk(:'app_comum_depois' !~ '^ERRO', 'V15-1 COMPATÍVEL: as consultas do app atual não dão erro para o operador (a coluna só sai na V15-4)');

-- (3) o que a V15-1 já protege
select pg_temp.chk((select string_agg(perfil, ',' order by perfil) from sonda_preco where fase = 'v15_1' and via like 'P9%' and le) = 'admin,so_financeiro',
  'V15-1: calcular_valor_atribuido_operacao devolve valor só a admin/financeiro');
select pg_temp.chk(not exists (select 1 from sonda_preco where fase = 'v15_1' and via like 'P10%' and le and perfil not in ('admin', 'so_financeiro', 'so_produtos', 'so_previsao')),
  'V15-1: a RPC de lançamento não devolve o preço a quem não pode ver');
select pg_temp.chk((select string_agg(perfil, ',' order by perfil) from sonda_preco where fase = 'v15_1' and via like 'P11%' and le) = 'admin,so_financeiro,so_previsao,so_produtos'
               and (select string_agg(perfil, ',' order by perfil) from sonda_preco where fase = 'v15_1' and via like 'P12%' and le) = 'admin,so_financeiro,so_previsao'
               and (select string_agg(perfil, ',' order by perfil) from sonda_preco where fase = 'v15_1' and via like 'P13%' and le) = 'admin',
  'V15-1: views de preço já com a regra final (produtos: admin/financeiro/produtos/previsao; itens: admin/financeiro/previsao; apontamentos: admin)');
select pg_temp.chk(not exists (select 1 from pg_proc p where p.pronamespace = 'public'::regnamespace
                                  and (p.proname like '%__nucleo' or p.proname in ('registrar_apontamento_producao_core', 'registrar_sem_producao_core', 'mascarar_preco_apontamento'))
                                  and (has_function_privilege('authenticated', p.oid, 'execute') or has_function_privilege('anon', p.oid, 'execute'))),
  'V15-1: núcleos (__nucleo, *_core, máscara) sem EXECUTE para authenticated/anon');
select pg_temp.chk(pg_temp.valor_como(p, format('(public.registrar_apontamento_producao_retroativo(%L,%L,%L,1,0,%L,%L,''m1'')).id', e.maq, e.prod, e.func, '00000000-0000-4000-8000-0000000e0098', e.dia), true)
                   like 'ERRO[42501]: AUTZ_SEM_PERMISSAO: Usuário não tem permissão para lançar apontamentos%', 'V15-1: ' || p || ' (sem producao_real_apontamento) não lança — AUTZ_SEM_PERMISSAO')
  from esc15 e, unnest(array['sem_perm', 'so_realizados', 'so_historico', 'so_ocorr', 'so_financeiro']) p;
select pg_temp.chk(pg_temp.valor_como('so_historico', '(select count(produto_valor_unitario) from public.obter_indicadores_producao(''2000-01-01'', ''2100-01-01''))') = '0'
               and pg_temp.valor_como('admin', '(select count(produto_valor_unitario) from public.obter_indicadores_producao(''2000-01-01'', ''2100-01-01''))')::int > 0,
  'V15-1: obter_indicadores_producao sem preço para histórico sem financeiro; admin com preço');

rollback;
