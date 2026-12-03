-- Dados SINTÉTICOS da Fase 5 (Capacidade semanal) — aplicar SÓ no banco isolado sittech_e2e_capacidade (cópia do sittech_e2e).
do $$ begin if current_database() <> 'sittech_e2e_capacidade' then raise exception 'TRAVA: só em sittech_e2e_capacidade'; end if; end $$;
-- Nunca em DEV/PROD. Idempotente: apaga e recria as semanas 07/12, 14/12 e 21/12/2026 e os produtos "Sintético Cap —".
-- Não mexe em motor, função ou regra: só linhas de cadastro/previsão, exatamente como a tela as gravaria.
--
-- Semanas (o navegador dos testes está parado em 01/12/2026, então a semana inicial da tela é 30/11):
--   30/11 (cópia, sem mudança) .. tem o Conector 1" (Produto Único, 2 rotas, etapas comuns) → indicadores INDISPONÍVEIS
--   07/12 ....................... semana VAZIA (nenhuma previsão)
--   14/12 ....................... capacidade SUFICIENTE: produto simples (1 etapa) + produto com 3 etapas; sem snapshot de dias (usa o padrão permanente)
--   21/12 ....................... SOBRECARGA e RECURSOS COMPARTILHADOS: 2 etapas na mesma máquina (Maquina Automatica 8 > 100%),
--                                 3 produtos disputando a Etiquetadora 15 (atendido, déficit, sem capacidade), produto sem fluxo,
--                                 Etiquetadora 16 marcada INDISPONÍVEL só nesta semana e 4 dias produtivos (configuração TEMPORÁRIA × padrão 5)
--   todas ≥ 30/11 ............... Montagem 14 (Plug) "em Parada" (Parada aberta da Produção Real: não pode ser religada aqui)
begin;
delete from escala_recurso_indisponivel where origem_tipo = 'ocorrencia_maquina'
  and origem_id in (select id from ocorrencias_maquina where descricao = 'Parada sintética da Fase 5 (Capacidade)');
delete from ocorrencias_maquina where descricao = 'Parada sintética da Fase 5 (Capacidade)';
update configuracoes_empresa set dias_uteis_semana = 5; -- valor da cópia (os testes alteram e restauram)
delete from previsoes where semana_inicio in ('2026-12-07', '2026-12-14', '2026-12-21');
delete from roteiro_etapa_maquinas where etapa_id in (select re.id from roteiro_etapas re join produtos p on p.id = re.produto_id where p.nome like 'Sintético Cap —%');
delete from roteiro_etapas where produto_id in (select id from produtos where nome like 'Sintético Cap —%');
delete from produtos where nome like 'Sintético Cap —%';

create temp table _p(nome text, valor numeric) on commit drop;
insert into _p values
  ('Sintético Cap — Simples', 0.20),
  ('Sintético Cap — Múltiplas etapas', 0.60),
  ('Sintético Cap — Duas etapas na mesma máquina', 0.40),
  ('Sintético Cap — Etiqueta A (maior lucro)', 0.50),
  ('Sintético Cap — Etiqueta B (déficit)', 0.30),
  ('Sintético Cap — Etiqueta C (sem capacidade)', 0.10),
  ('Sintético Cap — Sem fluxo', 0.25);
insert into produtos(nome, referencia, valor_unitario, ativo) select nome, null, valor, true from _p;

-- etapa(produto, ordem, operação, meta por período (M1..T3 iguais), máquinas[])
create temp table _e(prod text, ordem int, op text, meta numeric, maqs text[]) on commit drop;
insert into _e values
  ('Sintético Cap — Simples', 1, 'Embalar', 3000, array['Embalagem 17']),
  ('Sintético Cap — Múltiplas etapas', 1, 'Rosquear', 2400, array['Rosqueadeira 3']),
  ('Sintético Cap — Múltiplas etapas', 2, 'Parafusar', 2000, array['Parafusadeira 9']),
  ('Sintético Cap — Múltiplas etapas', 3, 'Embalar', 3000, array['Embalagem 17B']),
  ('Sintético Cap — Duas etapas na mesma máquina', 1, 'Rosquear + Parafusar', 1000, array['Maquina Automatica 8']),
  ('Sintético Cap — Duas etapas na mesma máquina', 2, 'Rosquear + Parafusar', 1000, array['Maquina Automatica 8']),
  ('Sintético Cap — Etiqueta A (maior lucro)', 1, 'Etiquetar', 2000, array['Etiquetadora 15', 'Etiquetadora 16']),
  ('Sintético Cap — Etiqueta B (déficit)', 1, 'Etiquetar', 2000, array['Etiquetadora 15', 'Etiquetadora 16']),
  ('Sintético Cap — Etiqueta C (sem capacidade)', 1, 'Etiquetar', 2000, array['Etiquetadora 15', 'Etiquetadora 16']);
insert into roteiro_etapas(produto_id, operacao_id, ordem, meta_m1, meta_m2, meta_m3, meta_t1, meta_t2, meta_t3)
select p.id, o.id, e.ordem, e.meta, e.meta, e.meta, e.meta, e.meta, e.meta
from _e e join produtos p on p.nome = e.prod join operacoes o on o.nome = e.op;
insert into roteiro_etapa_maquinas(etapa_id, maquina_id)
select re.id, m.id
from _e e join produtos p on p.nome = e.prod join roteiro_etapas re on re.produto_id = p.id and re.ordem = e.ordem
cross join lateral unnest(e.maqs) as mn(nome) join maquinas m on trim(m.nome) = mn.nome;

-- previsões (07/12 fica sem registro = semana vazia)
insert into previsoes(semana_inicio) values ('2026-12-14'), ('2026-12-21');
create temp table _i(semana date, prod text, qtd numeric) on commit drop;
insert into _i values
  ('2026-12-14', 'Sintético Cap — Simples', 10000),
  ('2026-12-14', 'Sintético Cap — Múltiplas etapas', 5000),
  ('2026-12-21', 'Sintético Cap — Duas etapas na mesma máquina', 20000),
  ('2026-12-21', 'Sintético Cap — Etiqueta A (maior lucro)', 40000),
  ('2026-12-21', 'Sintético Cap — Etiqueta B (déficit)', 20000),
  ('2026-12-21', 'Sintético Cap — Etiqueta C (sem capacidade)', 10000),
  ('2026-12-21', 'Sintético Cap — Sem fluxo', 1000);
insert into previsao_itens(previsao_id, tipo, produto_id, produto_nome, valor_unitario, quantidade)
select pv.id, 'previsto', p.id, p.nome, p.valor_unitario, i.qtd
from _i i join previsoes pv on pv.semana_inicio = i.semana join produtos p on p.nome = i.prod;
-- máquinas escolhidas na programação da semana: as do roteiro (a Etiquetadora 16 está indisponível em 21/12, então só a 15 conta)
insert into previsao_item_maquinas(item_id, etapa_id, maquina_id)
select it.id, re.id, rem.maquina_id
from previsao_itens it join previsoes pv on pv.id = it.previsao_id and pv.semana_inicio in ('2026-12-14', '2026-12-21')
join roteiro_etapas re on re.produto_id = it.produto_id join roteiro_etapa_maquinas rem on rem.etapa_id = re.id;

-- configuração TEMPORÁRIA da semana 21/12: Etiquetadora 16 indisponível e 4 dias produtivos (seg–qui); o padrão permanente segue 5
insert into previsao_maquinas_indisponiveis(previsao_id, maquina_id)
select pv.id, m.id from previsoes pv, maquinas m where pv.semana_inicio = '2026-12-21' and trim(m.nome) = 'Etiquetadora 16';
insert into previsao_dias_produtivos(previsao_id, dia, ativo)
select pv.id, d::date, extract(isodow from d) <= 4
from previsoes pv, generate_series('2026-12-21'::date, '2026-12-27'::date, interval '1 day') d where pv.semana_inicio = '2026-12-21';

-- Parada aberta REAL da Produção Real (ocorrencias_maquina) na Montagem 14 (Plug): o gatilho do banco a espelha em
-- escala_recurso_indisponivel (origem ocorrencia_maquina) e a reconciliação da Escala a mantém. A tela mostra "— em Parada".
insert into ocorrencias_maquina(maquina_id, tipo, motivo_id, produto_id, etapa_id, operacao_id, funcionario_id, periodo_id_abertura, descricao, aberta_em, criado_por)
select m.id, 'manutencao', (select id from motivos_parada where categoria = 'manutencao' order by nome limit 1), p.id, re.id, re.operacao_id,
       (select id from funcionarios where ativo order by id limit 1), 'm1', 'Parada sintética da Fase 5 (Capacidade)', '2026-11-30 07:12-03',
       (select id from usuarios where email = 'admin1@e2e.invalid')
from maquinas m, produtos p join roteiro_etapas re on re.produto_id = p.id and re.ordem = 2
where trim(m.nome) = 'Montagem 14 (Plug)' and p.nome = 'Sintético Cap — Múltiplas etapas';
select public.escala_sincronizar_ocorrencia(id) from ocorrencias_maquina where descricao = 'Parada sintética da Fase 5 (Capacidade)';
commit;

select pv.semana_inicio, it.produto_nome, it.quantidade, count(pim.*) maquinas_escolhidas
from previsoes pv join previsao_itens it on it.previsao_id = pv.id left join previsao_item_maquinas pim on pim.item_id = it.id
where pv.semana_inicio in ('2026-12-14', '2026-12-21') group by 1, 2, 3 order by 1, 2;

-- Perfil SINTÉTICO: usuário comum só com a permissão "capacidade" (sem Financeiro, sem Previsão).
do $$ begin if current_database() <> 'sittech_e2e_capacidade' then raise exception 'TRAVA: só em sittech_e2e_capacidade'; end if; end $$;
insert into auth.users (id, email) values ('00000000-0000-4000-8000-0000000e2e55', 'capacidade@e2e.invalid') on conflict (id) do nothing;
insert into usuarios (id, auth_user_id, nome, email, papel, ativo) values
  ('00000000-0000-4000-8000-0000000e2f55', '00000000-0000-4000-8000-0000000e2e55', 'Só Capacidade E2E', 'capacidade@e2e.invalid', 'usuario', true)
on conflict (id) do nothing;
insert into usuario_permissoes (usuario_id, permissao) values ('00000000-0000-4000-8000-0000000e2f55', 'capacidade') on conflict do nothing;
notify pgrst, 'reload schema';
