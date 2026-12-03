-- V15 / 07 — VARREDURA (03/12): com proposta etapas 1–3 + V15, quais
-- colunas jsonb/valor ainda legíveis pelo papel `authenticated` trazem o preço de venda (ou valor derivado) a perfis
-- que NÃO podem ver preço? Conta linhas cujo texto contém uma chave de preço com valor numérico. Saída sem valores.
-- Termina em ROLLBACK.
begin;
\ir _v15_comum.sql
\ir ../proposta-correcao.sql
\ir v15-proposta.sql

create temp table vias as
select c.relname tabela, a.attname coluna
  from pg_class c join pg_namespace n on n.oid = c.relnamespace join pg_attribute a on a.attrelid = c.oid and a.attnum > 0 and not a.attisdropped
 where n.nspname = 'public' and c.relkind in ('r','v','m','p') and format_type(a.atttypid, a.atttypmod) in ('jsonb', 'json')
   and has_column_privilege('authenticated', c.oid, a.attnum, 'select');
grant select on vias to public;
create temp table achados (perfil text, tabela text, coluna text, linhas text);
grant all on achados to public;

do $$ declare v record; p text; r text; begin
  foreach p in array array['comum', 'comum2', 'so_apont', 'so_realizados', 'so_historico', 'so_ocorr', 'so_ausencias', 'so_custo_hora', 'so_escala', 'sem_perm'] loop
    for v in select * from vias order by 1, 2 loop
      r := pg_temp.valor_como(p, format($q$(select count(*) from public.%I where %I::text ~* '"(valor_?unitario[a-z_]*|valorPotencial|valorEmRisco|valorMarginal|valorPosto|receita|margemPorPeca)"\s*:\s*\{?\s*"?[0-9-]')$q$, v.tabela, v.coluna));
      if r !~ '^(0|ERRO)' then insert into achados values (p, v.tabela, v.coluna, r); end if;
    end loop;
  end loop;
end $$;
-- colunas numéricas de receita/faturamento (não são o preço, mas são valor de venda agregado)
do $$ declare p text; t text; r text; begin
  foreach p in array array['comum', 'comum2', 'so_apont', 'so_realizados', 'so_historico', 'so_ocorr', 'so_ausencias', 'so_custo_hora', 'so_escala', 'sem_perm'] loop
    foreach t in array array['receitas'] loop
      r := pg_temp.valor_como(p, format('(select count(*) from public.%I)', t));
      if r !~ '^(0|ERRO)' then insert into achados values (p, t, '*', r); end if;
    end loop;
  end loop;
end $$;
select 'VIA|' || perfil || '|' || tabela || '.' || coluna || '|' || linhas from achados order by tabela, coluna, perfil;
select 'TOTAL|' || count(*) from achados;
select pg_temp.chk((select count(*) from achados) = 0, 'V15: nenhuma coluna jsonb/receita legível traz preço a perfis sem preço (' || (select count(*) from vias) || ' colunas jsonb × 10 perfis)');
rollback;
