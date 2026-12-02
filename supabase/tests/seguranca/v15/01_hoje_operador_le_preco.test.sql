-- V15 / 01 — PROVA (estado atual): o operador lê o preço de venda. Medido duas vezes na mesma transação:
--   fase "hoje"     = banco como está (= produção)
--   fase "proposta" = com proposta-correcao.sql (etapas 1–3) aplicada — a V15 continua aberta.
-- APROVADO = a exposição existe. Termina em ROLLBACK.
begin;
\ir _v15_comum.sql
\ir _sondas_preco.sql

select pg_temp.sondar_preco('hoje');
\ir ../proposta-correcao.sql
select pg_temp.sondar_preco('proposta');

\echo '== VIA|fase|via|perfis que leem o preço =='
select pg_temp.resumo_preco('hoje');
select pg_temp.resumo_preco('proposta');

-- as 2 contas operacionais reais (comum, comum2) leem o preço por estas vias, hoje e com a proposta
select pg_temp.chk(not exists (
  select 1 from (values ('P1 produtos.valor_unitario'), ('P2 select * produtos'), ('P3 embed produtos(valor_unitario)'), ('P4 previsao_itens.valor_unitario'),
                        ('P5 embed previsoes(previsao_itens(*))'), ('P6 apontamentos.valor_unitario_produto_vigente'), ('P7 historico jsonb (dados_*)'),
                        ('P9 calcular_valor_atribuido (soma = preço)'), ('P10 retorno da RPC de lançamento')) v(via),
                (values ('comum'), ('comum2')) p(perfil), (values ('hoje'), ('proposta')) f(fase)
   where not coalesce((select le from sonda_preco s where s.fase = f.fase and s.perfil = p.perfil and s.via = v.via), false)),
  'PROVA V15: comum e comum2 leem o preço por 9 vias (tabela, select *, embed de produto, previsão, embed de previsão, apontamento, histórico, valor atribuído, retorno da RPC) — hoje e com a proposta etapas 1–3');
select pg_temp.chk((select count(distinct perfil) from sonda_preco where fase = 'hoje' and via = 'P1 produtos.valor_unitario' and le) >= 12,
  'PROVA V15: hoje QUALQUER usuário ativo (inclusive sem nenhuma chave) lê produtos.valor_unitario');
select pg_temp.chk(not exists (select 1 from sonda_preco where perfil in ('anon', 'inativo', 'estranho') and le and via not like 'P9%'),
  'controle: anon, inativo e conta sem cadastro não leem preço pelas tabelas');
\echo '== P9 (valor atribuído) — perfis que derivam o preço exato =='
select 'P9|' || fase || '|' || string_agg(perfil, ',' order by perfil) from sonda_preco where via like 'P9%' and le group by fase order by fase;

rollback;
