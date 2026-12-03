-- V15 / 03 — Bateria de segurança existente (matriz 44 sondas × 16 perfis) com proposta etapas 1–3 + V15.
-- Esperado: tudo que a proposta fecha continua fechado; nenhuma célula nova "mais restritiva", EXCETO L04/L05
-- (leitura do preço DIRETO na tabela), que agora é negada a todos por desenho — a leitura legítima passou para as
-- views de preço (provado em 02). Termina em ROLLBACK.
begin;
\ir ../_seg_comum.sql
\ir ../proposta-correcao.sql
\ir _v15_aplicar.sql
\set fase v15
\ir ../_matriz.sql

-- D04 da matriz grava "set valor_unitario = valor_unitario" (LÊ a coluna para gravar). Nenhuma tela faz isso (a previsão
-- grava pelo upsert_previsao_semana com o valor vindo do JSON); a gravação real (valor literal) é conferida abaixo.
select pg_temp.chk(not exists (select 1 from mat m join sondas s using (id) where s.corrige and m.situacao not in ('OK', 'TOLERADO (técnico)', 'NAO VERIFICADO (tabela vazia)')
                                 and not (m.id = 'D04' and m.situacao = 'MAIS RESTRITIVO QUE O ESPERADO')),
  'V15+proposta: todas as brechas que a proposta fecha continuam fechadas (D04 abaixo)');
select pg_temp.chk(not exists (select 1 from mat where situacao = 'MAIS RESTRITIVO QUE O ESPERADO' and id not in ('L04', 'L05', 'D04')),
  'V15+proposta: nenhum acesso legítimo perdido fora de L04/L05 (leitura do preço na tabela) e D04 (sonda que lê o preço para regravá-lo)');
select pg_temp.chk(pg_temp.exec_como('so_previsao', format('update public.previsao_itens set valor_unitario = 1.5, quantidade = quantidade where id = %L', (select pitem from amostra_seg))) = 'ok:1'
                   and pg_temp.exec_como('admin', format('update public.previsao_itens set valor_unitario = 1.5 where id = %L', (select pitem from amostra_seg))) = 'ok:1'
                   and pg_temp.exec_como('comum', format('update public.previsao_itens set valor_unitario = 1.5 where id = %L', (select pitem from amostra_seg))) in ('ok:0')
                   and pg_temp.exec_como('so_produtos', format('update public.previsao_itens set valor_unitario = 1.5 where id = %L', (select pitem from amostra_seg))) in ('ok:0'),
  'V15+proposta: D04 com valor literal — previsao/admin gravam o preço do item; comum e produtos continuam recusados (0 linhas pela RLS)');
select pg_temp.chk(not exists (select 1 from mat where id in ('L04', 'L05') and situacao like 'Vulnerabilidade%'),
  'V15+proposta: L04/L05 (preço de venda) deixam de ser vulnerabilidade — 0 células');
select pg_temp.chk((select count(*) from mat where id in ('L04', 'L05') and efetivo = 'PERMITIDO') = 0,
  'V15+proposta: ninguém (nem admin) lê o preço direto da tabela pelo papel authenticated');
\echo '== L04/L05 com V15: perfis esperados como PERMITIDO que agora leem pela view (MR|sonda|perfil) =='
select 'MR|' || id || '|' || perfil from mat where situacao = 'MAIS RESTRITIVO QUE O ESPERADO' order by id, perfil;
\echo '== RESUMO (RES|situacao|celulas) =='
select 'RES|' || situacao || '|' || count(*) from mat group by situacao order by 1;

rollback;
