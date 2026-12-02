-- V15 — sondas de LEITURA DE PREÇO por todas as vias conhecidas (incluído depois de _v15_comum.sql).
-- pg_temp.sondar_preco(fase) roda cada sonda como cada perfil (desfeita na hora) e grava em sonda_preco:
--   le = true quando o perfil OBTEVE o preço (contagem > 0 / derivação exata / valor não nulo).
-- Vias: P1 tabela produtos | P2 select * produtos (= select=* do PostgREST) | P3 embed produtos(valor_unitario) a partir
-- de apontamentos (o PostgREST monta embed como subconsulta no MESMO papel) | P4 previsao_itens.valor_unitario |
-- P5 embed previsoes→previsao_itens(*) | P6 apontamentos_producao.valor_unitario_produto_vigente |
-- P7 jsonb do histórico de apontamento | P8 jsonb da regularização histórica |
-- P9 calcular_valor_atribuido_operacao somado no roteiro = preço exato | P10 linha devolvida pela RPC de lançamento |
-- P11–P13 views de preço do V15 (só existem com o V15; antes = "n/a").
create temp table sonda_preco (fase text, perfil text, via text, retorno text, le boolean, primary key (fase, perfil, via));
grant all on sonda_preco to public;

create or replace function pg_temp.sondar_preco(p_fase text) returns void language plpgsql as $f$
declare p record; s record; v text; e esc15; k int := 0;
begin
  select * into e from esc15;
  for p in select perfil from perfis where perfil <> 'service_role' order by perfil loop
    k := k + 1;
    for s in select * from (values
      ('P1 produtos.valor_unitario',        '(select count(valor_unitario) from public.produtos)'),
      ('P2 select * produtos',              '(select count(x.valor_unitario) from (select * from public.produtos) x)'),
      ('P3 embed produtos(valor_unitario)',  '(select count(x.v) from (select (select pr.valor_unitario from public.produtos pr where pr.id = a.produto_id) v from public.apontamentos_producao a where a.produto_id is not null order by a.id limit 50) x)'),
      ('P4 previsao_itens.valor_unitario',  '(select count(valor_unitario) from public.previsao_itens)'),
      ('P5 embed previsoes(previsao_itens(*))', '(select count(x.i) from (select (select jsonb_agg(to_jsonb(i)) from public.previsao_itens i where i.previsao_id = pv.id) i from public.previsoes pv) x where x.i::text like ''%valor_unitario": %'' and x.i::text not like ''%valor_unitario": null%'')'),
      ('P6 apontamentos.valor_unitario_produto_vigente', '(select count(valor_unitario_produto_vigente) from public.apontamentos_producao)'),
      ('P7 historico jsonb (dados_*)',       '(select count(*) filter (where (dados_anteriores ->> ''valor_unitario_produto_vigente'') is not null or (dados_novos ->> ''valor_unitario_produto_vigente'') is not null) from public.apontamento_producao_historico)'),
      ('P8 regularizacao jsonb (anterior/novo)', '(select count(*) filter (where (novo ->> ''valor_unitario_produto_vigente'') is not null) from public.apontamento_regularizacao_historica)'),
      ('P9 calcular_valor_atribuido (soma = preço)', '(select (abs(sum(public.calcular_valor_atribuido_operacao(v.prod, o, ''m1'')) - v.preco) < 0.000001)::int from esc15_va v, unnest(v.ops) o group by v.prod, v.preco)'),
      ('P10 retorno da RPC de lançamento',  format('(select (r.valor_unitario_produto_vigente is not null)::int from public.registrar_apontamento_producao_retroativo(%L,%L,%L,7,0,%L,%L,''m1'',''v15 sonda'',''[]'') r)',
                                                   e.maq, e.prod, e.func, ('00000000-0000-4000-8000-0000000d' || lpad(k::text, 4, '0'))::uuid, e.dia)),
      ('P11 view produtos_preco_venda',     '(select count(valor_unitario) from public.produtos_preco_venda)'),
      ('P12 view previsao_itens_preco_venda', '(select count(valor_unitario) from public.previsao_itens_preco_venda)'),
      ('P13 view apontamentos_producao_preco_venda', '(select count(valor_unitario_produto_vigente) from public.apontamentos_producao_preco_venda)')
    ) t(via, expr) loop
      if s.via like 'P1_ view%' and to_regclass('public.produtos_preco_venda') is null then
        insert into sonda_preco values (p_fase, p.perfil, s.via, 'n/a (view não existe)', false);
        continue;
      end if;
      v := pg_temp.valor_como(p.perfil, s.expr, true);
      insert into sonda_preco values (p_fase, p.perfil, s.via, left(regexp_replace(v, '\s+', ' ', 'g'), 120),
        v is not null and v !~ '^ERRO' and v ~ '^[0-9]+$' and v::bigint > 0);
    end loop;
  end loop;
end $f$;

-- resumo legível: VIA|fase|via|perfis que LEEM o preço
create or replace function pg_temp.resumo_preco(p_fase text) returns setof text language sql as $f$
  select 'VIA|' || p_fase || '|' || via || '|le: ' || coalesce(string_agg(perfil, ',' order by perfil) filter (where le), '(ninguém)')
    from sonda_preco where fase = p_fase group by via order by via;
$f$;
