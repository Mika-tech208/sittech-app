-- Fase 5b (refino da Capacidade): cenário SÓ para capturas de sobrecarga alta — semana 28/12/2026 (fora das 4 semanas comparadas).
-- Aplicar SÓ no banco isolado sittech_e2e_capref, depois de dados-sinteticos.sql. Idempotente. Nenhuma regra/motor alterado:
-- apenas cadastro e previsão, como a tela gravaria.
--   Maquina Automatica 8: 3 etapas do mesmo produto na mesma máquina  -> ~280% (passa do teto da régua, 125%)
--   Etiquetar (Etiquetadora 15 e 16): 2 etapas do mesmo produto        -> ~115% (dentro do teto)
do $$ begin if current_database() <> 'sittech_e2e_capref' then raise exception 'TRAVA: só em sittech_e2e_capref'; end if; end $$;
begin;
delete from previsoes where semana_inicio = '2026-12-28';
delete from roteiro_etapa_maquinas where etapa_id in (select re.id from roteiro_etapas re join produtos p on p.id = re.produto_id where p.nome like 'Sintético Cap 5b —%');
delete from roteiro_etapas where produto_id in (select id from produtos where nome like 'Sintético Cap 5b —%');
delete from produtos where nome like 'Sintético Cap 5b —%';
insert into produtos(nome, referencia, valor_unitario, ativo) values
  ('Sintético Cap 5b — Três etapas na mesma máquina', null, 0.40, true),
  ('Sintético Cap 5b — Duas passadas na etiquetadora', null, 0.30, true);
create temp table _e(prod text, ordem int, op text, meta numeric, maqs text[]) on commit drop;
insert into _e values
  ('Sintético Cap 5b — Três etapas na mesma máquina', 1, 'Rosquear + Parafusar', 1000, array['Maquina Automatica 8']),
  ('Sintético Cap 5b — Três etapas na mesma máquina', 2, 'Rosquear + Parafusar', 1000, array['Maquina Automatica 8']),
  ('Sintético Cap 5b — Três etapas na mesma máquina', 3, 'Rosquear + Parafusar', 1000, array['Maquina Automatica 8']),
  ('Sintético Cap 5b — Duas passadas na etiquetadora', 1, 'Etiquetar', 2000, array['Etiquetadora 15', 'Etiquetadora 16']),
  ('Sintético Cap 5b — Duas passadas na etiquetadora', 2, 'Etiquetar', 2000, array['Etiquetadora 15', 'Etiquetadora 16']);
insert into roteiro_etapas(produto_id, operacao_id, ordem, meta_m1, meta_m2, meta_m3, meta_t1, meta_t2, meta_t3)
select p.id, o.id, e.ordem, e.meta, e.meta, e.meta, e.meta, e.meta, e.meta
from _e e join produtos p on p.nome = e.prod join operacoes o on o.nome = e.op;
insert into roteiro_etapa_maquinas(etapa_id, maquina_id)
select re.id, m.id
from _e e join produtos p on p.nome = e.prod join roteiro_etapas re on re.produto_id = p.id and re.ordem = e.ordem
cross join lateral unnest(e.maqs) as mn(nome) join maquinas m on trim(m.nome) = mn.nome;
insert into previsoes(semana_inicio) values ('2026-12-28');
create temp table _i(prod text, qtd numeric) on commit drop;
insert into _i values
  ('Sintético Cap 5b — Três etapas na mesma máquina', 28000),
  ('Sintético Cap 5b — Duas passadas na etiquetadora', 69000);
insert into previsao_itens(previsao_id, tipo, produto_id, produto_nome, valor_unitario, quantidade)
select pv.id, 'previsto', p.id, p.nome, p.valor_unitario, i.qtd
from _i i join previsoes pv on pv.semana_inicio = '2026-12-28' join produtos p on p.nome = i.prod;
insert into previsao_item_maquinas(item_id, etapa_id, maquina_id)
select it.id, re.id, rem.maquina_id
from previsao_itens it join previsoes pv on pv.id = it.previsao_id and pv.semana_inicio = '2026-12-28'
join roteiro_etapas re on re.produto_id = it.produto_id join roteiro_etapa_maquinas rem on rem.etapa_id = re.id;
commit;
notify pgrst, 'reload schema';
