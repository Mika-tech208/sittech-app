-- Dados SINTÉTICOS da Fase 5 (Previsão semanal) — aplicar SÓ no banco isolado sittech_e2e_previsao (cópia do sittech_e2e).
do $$ begin if current_database() <> 'sittech_e2e_previsao' then raise exception 'TRAVA: só em sittech_e2e_previsao'; end if; end $$;
-- Nunca em DEV/PROD. Idempotente: apaga e recria os produtos "Sintético P —" e as semanas 07/12, 14/12 e 21/12/2026.
-- Nenhum motor é alterado: só dados de entrada (produtos, roteiros, itens previstos, dias, equipe, máquinas indisponíveis,
-- encerramento e apontamentos), lidos pela tela pelas mesmas consultas de sempre.
--
-- Semanas e cenários (o relógio do navegador nos testes é 01/12/2026 10:30; a tela abre em 30/11):
--   30/11/2026 (cópia, sem alteração): produto com ROTAS ALTERNATIVAS (Conector 1" Produto Único) -> "estimativa indisponível";
--                                      apontado real dos dias 30/11 e 01/12; WIP ativo (wip_modo = ativo na cópia).
--   07/12/2026 "atingível": produto simples (1 etapa) + produto com 3 etapas, os dois na Embalagem 17 (RECURSO COMPARTILHADO);
--              andamento: simples com produção ACIMA de 100%, multietapas com produção ZERO, produto ENCERRADO na semana
--              (meta original 5.000, 1.500 produzidas antes), produto FORA DA PREVISÃO (800 apontadas) e um realizado manual (legado).
--   14/12/2026 "não atingível": máquina SOBRECARREGADA (Rosqueadeira 4) + Embalagem 17 compartilhada acima de 100%;
--              EQUIPE INSUFICIENTE (2 produtivos), 4 dias produtivos (18/12 desmarcado) e MÁQUINA INDISPONÍVEL (Embalagem 17B).
--   21/12/2026: SEMANA VAZIA (nenhum registro).
--   19/10/2026 (cópia, sem alteração): metodologia HISTÓRICA (realizado manual).
-- Perfis sintéticos: previsao@e2e.invalid (só "previsao", SEM Financeiro). usuario1 (sem "previsao") vem da cópia.
begin;
-- limpeza (inclui restos dos testes de gravação: itens criados/editados pela tela)
delete from previsoes where semana_inicio in ('2026-12-07','2026-12-14','2026-12-21','2026-12-28');
delete from apontamentos_producao where produto_id in (select id from produtos where nome like 'Sintético P —%');
delete from roteiro_etapas where produto_id in (select id from produtos where nome like 'Sintético P —%');
delete from produtos where nome like 'Sintético P —%';

create temp table _p(nome text, ref text, valor numeric) on commit drop;
insert into _p values
  ('Sintético P — Simples', 'SP-SIMPLES', 0.12),
  ('Sintético P — Três etapas', 'SP-3ETAPAS', 0.45),
  ('Sintético P — Gargalo', 'SP-GARGALO', 0.80),
  ('Sintético P — Encerrado', 'SP-ENC', 0.30),
  ('Sintético P — Fora da previsão', 'SP-FORA', 0.25);
insert into produtos(nome, referencia, valor_unitario, ativo) select nome, ref, valor, true from _p;
-- foto (caminho no bucket privado; o arquivo PNG sintético é gravado no armazenamento em memória do gateway por fotos-sinteticas.mjs)
update produtos set imagem_path = id || '/sintetica.png' where nome in ('Sintético P — Simples', 'Sintético P — Três etapas', 'Sintético P — Encerrado');

create temp table _e(prod text, ordem int, op text, meta numeric, maqs text[]) on commit drop;
insert into _e values
  ('Sintético P — Simples', 1, 'Embalar', 3000, array['Embalagem 17','Embalagem 17B']),
  ('Sintético P — Três etapas', 1, 'Rosquear', 2600, array['Rosqueadeira 3']),
  ('Sintético P — Três etapas', 2, 'Parafusar', 2500, array['Parafusadeira 9']),
  ('Sintético P — Três etapas', 3, 'Embalar', 3000, array['Embalagem 17']),
  ('Sintético P — Gargalo', 1, 'Rosquear', 100, array['Rosqueadeira 4']),
  ('Sintético P — Gargalo', 2, 'Embalar', 3000, array['Embalagem 17']),
  ('Sintético P — Encerrado', 1, 'Etiquetar', 2000, array['Etiquetadora 15']),
  ('Sintético P — Fora da previsão', 1, 'Etiquetar', 2000, array['Etiquetadora 16']);
insert into roteiro_etapas(produto_id, operacao_id, ordem, meta_m1, meta_m2, meta_m3, meta_t1, meta_t2, meta_t3)
select p.id, o.id, e.ordem, e.meta, e.meta, e.meta, e.meta, e.meta, e.meta
from _e e join produtos p on p.nome = e.prod join operacoes o on o.nome = e.op;
insert into roteiro_etapa_maquinas(etapa_id, maquina_id)
select re.id, m.id from _e e join produtos p on p.nome = e.prod join roteiro_etapas re on re.produto_id = p.id and re.ordem = e.ordem
cross join lateral unnest(e.maqs) as mn(nome) join maquinas m on m.nome = mn.nome;

insert into previsoes(semana_inicio) values ('2026-12-07'), ('2026-12-14');

-- itens previstos: (semana, produto, quantidade, máquinas selecionadas por ordem de etapa)
create temp table _i(semana date, prod text, qtd numeric, maqs text[]) on commit drop;
insert into _i values
  ('2026-12-07', 'Sintético P — Simples', 30000, array['1:Embalagem 17']),
  ('2026-12-07', 'Sintético P — Três etapas', 20000, array['1:Rosqueadeira 3','2:Parafusadeira 9','3:Embalagem 17']),
  ('2026-12-07', 'Sintético P — Encerrado', 5000, array['1:Etiquetadora 15']),
  ('2026-12-14', 'Sintético P — Gargalo', 5000, array['1:Rosqueadeira 4','2:Embalagem 17']),
  ('2026-12-14', 'Sintético P — Simples', 80000, array['1:Embalagem 17']),
  ('2026-12-14', 'Sintético P — Três etapas', 40000, array['1:Rosqueadeira 3','2:Parafusadeira 9','3:Embalagem 17']);
insert into previsao_itens(previsao_id, tipo, produto_id, produto_nome, valor_unitario, quantidade)
select pv.id, 'previsto', p.id, p.nome, p.valor_unitario, i.qtd
from _i i join previsoes pv on pv.semana_inicio = i.semana join produtos p on p.nome = i.prod;
insert into previsao_item_maquinas(item_id, etapa_id, maquina_id)
select it.id, re.id, m.id
from _i i join previsoes pv on pv.semana_inicio = i.semana join produtos p on p.nome = i.prod
join previsao_itens it on it.previsao_id = pv.id and it.produto_id = p.id and it.tipo = 'previsto'
cross join lateral unnest(i.maqs) as x(par)
join roteiro_etapas re on re.produto_id = p.id and re.ordem = split_part(x.par, ':', 1)::int
join maquinas m on m.nome = split_part(x.par, ':', 2);

-- realizado manual (legado) na semana 07/12: continua gravado, mas não conta no andamento
insert into previsao_itens(previsao_id, tipo, produto_id, produto_nome, valor_unitario, quantidade, registrado_em, registrado_por_nome)
select pv.id, 'realizado', p.id, p.nome, p.valor_unitario, 1234, '2026-12-08T17:05:00-03:00', 'Admin E2E 1'
from previsoes pv, produtos p where pv.semana_inicio = '2026-12-07' and p.nome = 'Sintético P — Simples';

-- produto ENCERRADO na semana 07/12 (o gatilho do banco zera a demanda restante do item)
insert into previsao_encerramentos(previsao_id, produto_id, quantidade_original, encerrado_em, encerrado_por, motivo)
select pv.id, p.id, 5000, '2026-12-09T15:00:00-03:00', (select id from usuarios where email = 'admin1@e2e.invalid'), 'Cliente adiou o pedido (sintético)'
from previsoes pv, produtos p where pv.semana_inicio = '2026-12-07' and p.nome = 'Sintético P — Encerrado';
update previsao_itens set quantidade = quantidade where produto_id = (select id from produtos where nome = 'Sintético P — Encerrado');

-- semana 14/12: dias produtivos (18/12 desmarcado), equipe insuficiente (2 produtivos), Embalagem 17B indisponível
insert into previsao_dias_produtivos(previsao_id, dia, ativo)
select pv.id, d::date, d::date <> '2026-12-18' and extract(isodow from d) <= 5
from previsoes pv, generate_series('2026-12-14'::date, '2026-12-20'::date, interval '1 day') d where pv.semana_inicio = '2026-12-14';
insert into previsao_equipe_semana(previsao_id, funcionario_id, produtivo, operacao_id)
select pv.id, f.id, f.ordem <= 2, f.operacao_id
from previsoes pv, (select id, operacao_id, row_number() over (order by nome) as ordem from funcionarios where ativo) f
where pv.semana_inicio = '2026-12-14';
insert into previsao_maquinas_indisponiveis(previsao_id, maquina_id)
select pv.id, m.id from previsoes pv, maquinas m where pv.semana_inicio = '2026-12-14' and m.nome = 'Embalagem 17B';
commit;

-- APONTAMENTOS sintéticos da semana 07/12 (produção boa da última etapa). Gatilhos de fechamento/Escala desligados SÓ nesta inserção
-- (banco isolado; os apontamentos são fatos de entrada, não passam pelo fluxo de lançamento).
begin;
set local session_replication_role = replica;
create temp table _a(prod text, ordem int, maq text, dia date, periodo text, qtd numeric, refugo numeric) on commit drop;
insert into _a values
  ('Sintético P — Simples', 1, 'Embalagem 17', '2026-12-07', 'm1', 18000, 200),
  ('Sintético P — Simples', 1, 'Embalagem 17', '2026-12-08', 'm1', 13700, 0),   -- 31.500 boas de 30.000 previstas (acima de 100%)
  ('Sintético P — Três etapas', 1, 'Rosqueadeira 3', '2026-12-07', 'm2', 2000, 0), -- só etapa 1: o apontado real (última etapa) fica 0
  ('Sintético P — Encerrado', 1, 'Etiquetadora 15', '2026-12-08', 'm1', 1500, 0),
  ('Sintético P — Fora da previsão', 1, 'Etiquetadora 16', '2026-12-08', 't1', 800, 0);
insert into apontamentos_producao(produto_id, etapa_id, operacao_id, maquina_id, funcionario_id, periodo_id, data, hora_lancamento, quantidade_produzida, quantidade_refugo,
  periodo_inicio_vigente, periodo_fim_vigente, meta_periodo_vigente, custo_hora_operacao_vigente, criado_por, status, valor_unitario_produto_vigente)
select p.id, re.id, re.operacao_id, m.id, (select id from funcionarios where ativo order by nome limit 1), a.periodo, a.dia, pe.fim, a.qtd, a.refugo,
  pe.inicio, pe.fim, re.meta_m1, 30, (select id from usuarios where email = 'admin1@e2e.invalid'), 'produzindo', p.valor_unitario
from _a a join produtos p on p.nome = a.prod join roteiro_etapas re on re.produto_id = p.id and re.ordem = a.ordem
join maquinas m on m.nome = a.maq join periodos pe on pe.id = a.periodo;
commit;

-- Perfil SINTÉTICO: só a permissão "previsao" (sem Financeiro), para validar a tela fora do admin.
insert into auth.users (id, email) values ('00000000-0000-4000-8000-0000000e2e55', 'previsao@e2e.invalid') on conflict (id) do nothing;
insert into usuarios (id, auth_user_id, nome, email, papel, ativo) values
  ('00000000-0000-4000-8000-0000000e2f55', '00000000-0000-4000-8000-0000000e2e55', 'Só Previsão E2E', 'previsao@e2e.invalid', 'usuario', true)
on conflict (id) do nothing;
insert into usuario_permissoes (usuario_id, permissao) values ('00000000-0000-4000-8000-0000000e2f55', 'previsao') on conflict do nothing;

-- conferência
select pv.semana_inicio, it.tipo, it.produto_nome, it.quantidade, (select count(*) from previsao_item_maquinas x where x.item_id = it.id) maqs
from previsao_itens it join previsoes pv on pv.id = it.previsao_id where pv.semana_inicio >= '2026-12-07' order by 1, 2, 3;
