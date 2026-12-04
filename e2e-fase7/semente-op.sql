-- Semente da Frente E = a mesma semente sintética da Fase 6 (e2e-apontamento/dados-sinteticos.sql, n = 22), com a trava trocada para sittech_e2e_fase7op.
\set n 22
-- Dados SINTÉTICOS da Fase 6 (Apontamento) — aplicar SÓ no banco isolado sittech_e2e_fase7op (cópia de sittech_e2e_integ_modelo).
-- Nunca em DEV/PROD. Uso:  psql -d sittech_e2e_fase7op -v n=22|30|50 -f dados-sinteticos.sql
-- Não mexe em motor, função, flag ou regra: só linhas de cadastro/lançamento, no mesmo formato que a tela grava.
--
-- O navegador dos testes está parado em 01/12/2026 10:30 (São Paulo). A RPC resolver_periodo_por_horario devolve M2 para 10:30
-- (regra do banco, não alterada) → "Período atual" da tela = 01/12 M2 (08:48–10:24).
-- Estados em 01/12 M2:
--   APONTADA ........... Embalagem 17B, Etiquetadora 15 (2 lançamentos: dois operadores), Montagem 19, Parafusadeira 12, Rosqueadeira 6
--   SEM PRODUÇÃO ....... Montagem 20 (falta de material), Parafusadeira Dupla (outro, com descrição)
--   PARADA (ocorrência aberta) Parafusadeira 11 (pendente, 25 min), Etiquetadora 16 (apontada, 1 h 12 min),
--                              Montagem 14 (Plug) (sem produção, 3 h)
--   PENDENTE ........... as demais (inclui as sintéticas)
-- Retroativo (períodos encerrados, "Outro período"): 01/12 M1 tem 18 máquinas lançadas e 4 PENDENTES (Rosqueadeira 7,
--   Parafusadeira 10, Montagem 18B, Parafusadeira 9 — linhas da cópia removidas); 30/11 T2 tem a Montagem 18B PENDENTE.
--   Os testes antigos (fluxos-apontamento) rodam na cópia SEM estes dados (ambiente.sh banco 0).
-- Período fechado/reaberto: 06/11 M3 CONFIRMADO vem da cópia (real, não fabricado); a reabertura é feita pelo teste.
-- Máquinas: as 22 ativas da cópia + até 28 sintéticas "(sint.)" (nomes longos incluídos). n = total de máquinas ativas.
do $$ begin if current_database() <> 'sittech_e2e_fase7op' then raise exception 'TRAVA: só em sittech_e2e_fase7op'; end if; end $$;
\set ON_ERROR_STOP 1
begin;
-- idempotente
delete from ocorrencias_maquina where descricao like 'Sintético Fase 6%';
delete from apontamentos_producao where data = '2026-12-01' and periodo_id = 'm2';
update maquinas set ativo = false where nome like '%(sint.)%';

-- 28 máquinas sintéticas (criadas uma vez; ficam inativas até o cenário pedir)
create temp table _m(ord int, nome text, op text) on commit drop;
insert into _m values
 (1,'Embalagem 21 (sint.)','Embalar'), (2,'Etiquetadora 22 (sint.)','Etiquetar'), (3,'Montagem 23 (sint.)','Embalar'),
 (4,'Parafusadeira 24 (sint.)','Parafusar'), (5,'Rosqueadeira 25 (sint.)','Rosquear'),
 (6,'Parafusadeira automática de alta cadência com alimentador vibratório duplo 26 (sint.)','Parafusar'),
 (7,'Embalagem 27 (sint.)','Embalar'), (8,'Etiquetadora 28 (sint.)','Etiquetar'),
 (9,'Montagem 29 (sint.)','Embalar'), (10,'Parafusadeira 30 (sint.)','Parafusar'), (11,'Rosqueadeira 31 (sint.)','Rosquear'),
 (12,'Embalagem 32 (sint.)','Embalar'), (13,'Etiquetadora 33 (sint.)','Etiquetar'), (14,'Montagem 34 (sint.)','Embalar'),
 (15,'Parafusadeira 35 (sint.)','Parafusar'), (16,'Rosqueadeira 36 (sint.)','Rosquear'), (17,'Embalagem 37 (sint.)','Embalar'),
 (18,'Etiquetadora 38 (sint.)','Etiquetar'), (19,'Montagem 39 (sint.)','Embalar'), (20,'Parafusadeira 40 (sint.)','Parafusar'),
 (21,'Rosqueadeira 41 (sint.)','Rosquear'), (22,'Embalagem 42 (sint.)','Embalar'), (23,'Etiquetadora 43 (sint.)','Etiquetar'),
 (24,'Montagem 44 (sint.)','Embalar'), (25,'Parafusadeira 45 (sint.)','Parafusar'), (26,'Rosqueadeira 46 (sint.)','Rosquear'),
 (27,'Embalagem 47 (sint.)','Embalar'), (28,'Rosqueadeira com troca rápida de mandril e contador de ciclos 48 (sint.)','Rosquear');
insert into maquinas(nome, operacao_id, ativo)
select _m.nome, (select id from operacoes where nome = _m.op), false from _m
where not exists (select 1 from maquinas x where x.nome = _m.nome);
update maquinas m set ativo = true from _m where m.nome = _m.nome and _m.ord <= :n - 22;

-- APONTADAS / SEM PRODUÇÃO em 01/12 M2: mesma forma das linhas de 01/12 M1 (copiadas campo a campo, só período e hora mudam)
create temp table _a(maq text, status text, qtd numeric, refugo numeric, motivo text, descr text) on commit drop;
insert into _a values
 ('Embalagem 17B','produzindo',2950,10,null,null), ('Etiquetadora 15','produzindo',1600,0,null,null),
 ('Montagem 19','produzindo',710,4,null,null), ('Parafusadeira 12','produzindo',2100,0,null,null),
 ('Rosqueadeira 6','produzindo',1980,25,null,null), ('Etiquetadora 16','produzindo',640,0,null,null),
 ('Montagem 20','sem_producao',0,0,'falta_material',null), ('Parafusadeira Dupla','sem_producao',0,0,'outro','Ajuste de dispositivo (sintético)'),
 ('Montagem 14 (Plug)','sem_producao',0,0,'sem_programacao',null);
-- linha-modelo de produção: a de Etiquetadora 15 em 01/12 M1 (produto/etapa/operador válidos)
insert into apontamentos_producao(produto_id, etapa_id, operacao_id, maquina_id, funcionario_id, periodo_id, data, hora_lancamento,
  quantidade_produzida, quantidade_refugo, periodo_inicio_vigente, periodo_fim_vigente, meta_periodo_vigente, custo_hora_operacao_vigente,
  observacao, criado_por, status, motivo_sem_producao, descricao_sem_producao, valor_unitario_produto_vigente)
select case when _a.status = 'produzindo' then mod.produto_id end, case when _a.status = 'produzindo' then mod.etapa_id end,
  case when _a.status = 'produzindo' then mod.operacao_id end, m.id, case when _a.status = 'produzindo' then mod.funcionario_id end,
  'm2', '2026-12-01', '10:20', _a.qtd, _a.refugo, '08:48', '10:24', case when _a.status = 'produzindo' then mod.meta_periodo_vigente end,
  case when _a.status = 'produzindo' then mod.custo_hora_operacao_vigente end, null, mod.criado_por, _a.status, _a.motivo, _a.descr,
  case when _a.status = 'produzindo' then mod.valor_unitario_produto_vigente end
from _a join maquinas m on trim(m.nome) = _a.maq
cross join lateral (select a.* from apontamentos_producao a join maquinas mm on mm.id = a.maquina_id
  where a.data = '2026-12-01' and a.periodo_id = 'm1' and trim(mm.nome) = 'Etiquetadora 15') mod;
-- 2º lançamento da Etiquetadora 15 (outro operador): "2 lançamentos" no cartão
insert into apontamentos_producao(produto_id, etapa_id, operacao_id, maquina_id, funcionario_id, periodo_id, data, hora_lancamento,
  quantidade_produzida, quantidade_refugo, periodo_inicio_vigente, periodo_fim_vigente, meta_periodo_vigente, custo_hora_operacao_vigente,
  criado_por, status, valor_unitario_produto_vigente)
select a.produto_id, a.etapa_id, a.operacao_id, a.maquina_id,
  (select f.id from funcionarios f where f.ativo and f.id <> a.funcionario_id order by f.nome limit 1),
  'm2', a.data, '10:21', 800, 0, a.periodo_inicio_vigente, a.periodo_fim_vigente, a.meta_periodo_vigente, a.custo_hora_operacao_vigente,
  a.criado_por, 'produzindo', a.valor_unitario_produto_vigente
from apontamentos_producao a join maquinas m on m.id = a.maquina_id
where a.data = '2026-12-01' and a.periodo_id = 'm2' and trim(m.nome) = 'Etiquetadora 15';

-- PARADAS (ocorrência aberta), copiando a forma da ocorrência encerrada mais recente da cópia
create temp table _o(maq text, motivo text, aberta timestamptz) on commit drop;
insert into _o values
 ('Parafusadeira 11','Manutenção','2026-12-01 10:05:00-03'),
 ('Etiquetadora 16','Quebra','2026-12-01 09:18:00-03'),
 ('Montagem 14 (Plug)','Manutenção','2026-12-01 07:30:00-03');
insert into ocorrencias_maquina(maquina_id, tipo, motivo_id, produto_id, etapa_id, operacao_id, funcionario_id, periodo_id_abertura,
  descricao, aberta_em, criado_por)
select m.id, (select categoria from motivos_parada where nome = _o.motivo), (select id from motivos_parada where nome = _o.motivo), mod.produto_id, mod.etapa_id, mod.operacao_id, mod.funcionario_id,
  'm2', 'Sintético Fase 6 — ' || _o.motivo, _o.aberta, mod.criado_por
from _o join maquinas m on trim(m.nome) = _o.maq
cross join lateral (select * from ocorrencias_maquina order by aberta_em desc limit 1) mod;
-- pendentes nos períodos encerrados (para os fluxos retroativos)
delete from apontamentos_producao a using maquinas m where m.id = a.maquina_id and a.data = '2026-12-01' and a.periodo_id = 'm1'
  and trim(m.nome) in ('Rosqueadeira 7', 'Parafusadeira 10', 'Montagem 18B', 'Parafusadeira 9');
delete from apontamentos_producao a using maquinas m where m.id = a.maquina_id and a.data = '2026-11-30' and a.periodo_id = 't2'
  and trim(m.nome) = 'Montagem 18B';
commit;
notify pgrst, 'reload schema';
select 'maquinas ativas', count(*) from maquinas where ativo;
