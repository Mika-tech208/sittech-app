-- Dados SINTÉTICOS da Fase 6 (Escala de Produção) — aplicar SÓ no banco isolado sittech_e2e_escala
-- (cópia de sittech_e2e_integ_modelo). Nunca em DEV/PROD. Não mexe em motor, função, flag ou regra:
-- só linhas de cadastro/escala exatamente como o servidor as gravaria.
do $$ begin if current_database() <> 'sittech_e2e_escala' then raise exception 'TRAVA: só em sittech_e2e_escala'; end if; end $$;
--
-- O navegador dos testes está parado em TER 01/12/2026 10:30 (São Paulo): a tela abre na semana de 30/11,
-- dia 01/12, com M1–M2 concluídos, M3 (10:24–11:55) EM ANDAMENTO e T1–T3 futuros.
--
--   30/11 .. GRADE DE 16 (Pessoa Sintética 01–16), 5 dias: concluídos/em andamento/futuros, sem posto, exceção de
--            revezamento, troca manual, linha com 2 produtos (distribuição), pessoa ausente, nomes longos,
--            alertas gerenciais (todos os tipos lidos pela tela) e aviso de primeira geração.
--   07/12 .. GRADE DE 25 (Pessoa Sintética 01–25), tudo futuro (também no relógio real do servidor: troca grava de verdade).
--   14/12 .. GRADE DE 50 (Pessoa Sintética 01–50), com postos sintéticos.
--   21/12 .. Previsão SEM escala ("Nenhuma escala gerada").
--   28/12 .. sem Previsão ("Não existe Previsão Semanal").
-- Recursos: bloqueio manual (Etiquetadora 15), Parada da Produção Real (Rosqueadeira 5) e as duas causas juntas (Montagem 18).
-- Perfil sintético "só Escala" (permissão escala_producao, sem relatórios, sem Financeiro).
begin;

-- ---------- cadastros sintéticos ----------
-- ids determinísticos (md5 do número): o banco recriado tem sempre os mesmos ids, e o digest das fontes do PDF fica comparável antes × depois
insert into funcionarios(id, nome, operacao_id, ativo)
select md5('e2e-escala-funcionario-' || n)::uuid, case n
         when 3 then 'Pessoa Sintética 03 Maria Aparecida dos Santos Albuquerque Ferreira'
         when 11 then 'Pessoa Sintética 11 João Batista de Oliveira Cavalcanti Neto'
         else 'Pessoa Sintética ' || lpad(n::text, 2, '0') end,
       (select id from operacoes order by nome limit 1), true
from generate_series(1, 50) n;

create temp table _ops on commit drop as select o.id, o.nome, row_number() over (order by o.nome) - 1 as k from operacoes o
  where exists (select 1 from roteiro_etapas re join produtos p on p.id = re.produto_id and p.ativo where re.operacao_id = o.id);
insert into maquinas(id, nome, operacao_id, ativo)
select md5('e2e-escala-maquina-' || n)::uuid, case n when 7 then 'Posto Sintético 07 Parafusadeira de Bancada Dupla com Alimentador Vibratório'
              else 'Posto Sintético ' || lpad(n::text, 2, '0') end,
       (select id from _ops where k = n % (select count(*) from _ops)), true
from generate_series(1, 34) n;

-- pessoas por número (01..50) e postos: pool A = 22 máquinas reais; pool B = reais + sintéticos (56)
create temp table _pes on commit drop as
  select id, (regexp_match(nome, 'Pessoa Sintética (\d+)'))[1]::int as n from funcionarios where nome like 'Pessoa Sintética %';
create temp table _maq on commit drop as
  select m.id, m.operacao_id, m.nome like 'Posto Sintético%' as sint,
         row_number() over (order by (m.nome like 'Posto Sintético%'), m.nome) - 1 as k
  from maquinas m where m.ativo;
-- etapas possíveis de cada máquina: as do roteiro; posto sintético = etapas da mesma operação
create temp table _etq on commit drop as
  select q.id as maquina_id, re.id as etapa_id, re.produto_id, re.operacao_id,
         row_number() over (partition by q.id order by re.id) - 1 as j
  from _maq q
  join roteiro_etapas re on (not q.sint and exists (select 1 from roteiro_etapa_maquinas rem where rem.etapa_id = re.id and rem.maquina_id = q.id))
                         or (q.sint and re.operacao_id = q.operacao_id)
  join produtos p on p.id = re.produto_id and p.ativo;

-- ---------- previsões e dias ----------
insert into previsoes(id, semana_inicio) select md5('e2e-escala-previsao-' || d)::uuid, d::date from unnest(array['2026-12-07', '2026-12-14', '2026-12-21']) d;
-- postos escolhidos na Previsão (alimentam o painel Recursos): 1 item por semana com as máquinas do roteiro
insert into previsao_itens(previsao_id, tipo, produto_id, produto_nome, valor_unitario, quantidade)
select pv.id, 'previsto', p.id, p.nome, 0.30, 12000 from previsoes pv, produtos p
where pv.semana_inicio in ('2026-12-07', '2026-12-14', '2026-12-21') and p.nome = 'Luva 3/4"';
insert into previsao_item_maquinas(item_id, etapa_id, maquina_id)
select it.id, rem.etapa_id, rem.maquina_id from previsao_itens it join previsoes pv on pv.id = it.previsao_id
join roteiro_etapas re on re.produto_id = it.produto_id join roteiro_etapa_maquinas rem on rem.etapa_id = re.id
where pv.semana_inicio in ('2026-12-07', '2026-12-14', '2026-12-21');
-- na semana de 50, os postos sintéticos também são postos da Previsão
insert into previsao_item_maquinas(item_id, etapa_id, maquina_id)
select it.id, e.etapa_id, e.maquina_id from previsao_itens it join previsoes pv on pv.id = it.previsao_id and pv.semana_inicio = '2026-12-14'
join _maq q on q.sint join _etq e on e.maquina_id = q.id and e.j = 0;

create temp table _sem on commit drop as
  select * from (values ('2026-11-30'::date, 16, false), ('2026-12-07'::date, 25, true), ('2026-12-14'::date, 50, true)) v(semana, pessoas, pool_b);
insert into escala_producao_dias(data, previsao_id, periodos_snapshot, versao, gerada_em, atualizado_em)
select s.semana + d, pv.id,
       '[{"id":"m1","fim":"08:48","nome":"M1","inicio":"07:12"},{"id":"m2","fim":"10:24","nome":"M2","inicio":"08:48"},{"id":"m3","fim":"11:55","nome":"M3","inicio":"10:24"},{"id":"t1","fim":"14:20","nome":"T1","inicio":"13:00"},{"id":"t2","fim":"15:40","nome":"T2","inicio":"14:20"},{"id":"t3","fim":"17:00","nome":"T3","inicio":"15:40"}]'::jsonb,
       1, '2026-11-30 06:50-03', '2026-12-01 10:02-03'
from _sem s join previsoes pv on pv.semana_inicio = s.semana cross join generate_series(0, 4) d;

-- ---------- alocações (posto diferente por período: (pessoa + 3·período + dia) mod tamanho do pool, injetivo no período) ----------
create temp table _per on commit drop as select * from (values ('m1', 1), ('m2', 2), ('m3', 3), ('t1', 4), ('t2', 5), ('t3', 6)) v(id, k);
insert into escala_producao_alocacoes(data, periodo_id, funcionario_id, maquina_id, produto_id, etapa_id, operacao_id, pecas, origem)
select s.semana + d, pr.id, ps.id, q.id, e.produto_id, e.etapa_id, e.operacao_id,
       (600 + ((ps.n * 37 + pr.k * 53 + d * 11) % 90) * 10)::numeric, 'auto'
from _sem s cross join generate_series(0, 4) d cross join _per pr
join _pes ps on ps.n <= s.pessoas
join _maq q on q.k = ((ps.n - 1) + 3 * pr.k + d) % (case when s.pool_b then (select count(*) from _maq) else (select count(*) from _maq where not sint) end)
join lateral (select * from _etq e where e.maquina_id = q.id
              order by e.j offset ((ps.n + pr.k + d) % greatest(1, (select count(*) from _etq e2 where e2.maquina_id = q.id))) limit 1) e on true;

-- casos especiais da semana de 30/11 (grade de 16)
-- sem posto (Pessoa 05: 30/11 T2 e 01/12 T1)
update escala_producao_alocacoes a set maquina_id = null, produto_id = null, etapa_id = null, operacao_id = null, pecas = 0,
       motivo_sem_posto = 'Todos os postos da Previsão com demanda já estão ocupados neste período'
from _pes p where p.id = a.funcionario_id and p.n = 5 and (a.data, a.periodo_id) in (('2026-11-30', 't2'), ('2026-12-01', 't1'));
-- exceção de revezamento (Pessoa 08, 01/12 T2) e troca manual (Pessoa 09, 01/12 T3)
update escala_producao_alocacoes a set excecao_revezamento = true, motivo_excecao = 'Repete a operação do período anterior (sem alternativa no período)'
from _pes p where p.id = a.funcionario_id and p.n = 8 and a.data = '2026-12-01' and a.periodo_id = 't2';
update escala_producao_alocacoes a set origem = 'manual'
from _pes p where p.id = a.funcionario_id and p.n = 9 and a.data = '2026-12-01' and a.periodo_id = 't3';
-- ausente / fora da equipe: Pessoa 16 sem linha na tarde de 01/12
delete from escala_producao_alocacoes a using _pes p where p.id = a.funcionario_id and p.n = 16 and a.data = '2026-12-01' and a.periodo_id in ('t1', 't2', 't3');
-- linha compartilhada entre 2 produtos (Pessoa 02, 01/12 M3 e T2): distribuição válida (soma = peças; produto da linha = maior)
create temp table _dist on commit drop as
  select a.data, a.periodo_id, a.funcionario_id, a.produto_id, a.etapa_id,
         (select row(e.produto_id, e.etapa_id)::text from _etq e where e.maquina_id = a.maquina_id and e.produto_id <> a.produto_id order by e.j limit 1) as outro
  from escala_producao_alocacoes a join _pes p on p.id = a.funcionario_id
  where p.n = 2 and a.data = '2026-12-01' and a.periodo_id in ('m3', 't2');
-- garante que a máquina dessas linhas tenha 2 produtos possíveis (senão a linha fica de um produto só)
update escala_producao_alocacoes a set pecas = 2000,
       distribuicao = jsonb_build_array(jsonb_build_object('produto_id', x.produto_id, 'etapa_id', x.etapa_id, 'pecas', 1200),
                                        jsonb_build_object('produto_id', o.produto_id, 'etapa_id', o.etapa_id, 'pecas', 800))
from _dist x join _etq o on row(o.produto_id, o.etapa_id)::text = x.outro
where x.outro is not null and a.data = x.data and a.periodo_id = x.periodo_id and a.funcionario_id = x.funcionario_id;

-- ---------- eventos: o último recálculo traz os alertas; o primeiro marca a primeira geração com a semana em andamento ----------
delete from escala_producao_eventos where previsao_id in (select id from previsoes where semana_inicio >= '2026-11-30');
insert into escala_producao_eventos(tipo, previsao_id, payload, status, tentativas, criado_em, processado_em)
select 'recalculo', pv.id, jsonb_build_object('resumo', jsonb_build_object('primeiraGeracaoComSemanaEmAndamento', true, 'alertasDetalhe', '[]'::jsonb)),
       'processado', 1, '2026-11-30 06:50-03', '2026-11-30 06:50-03'
from previsoes pv where pv.semana_inicio = '2026-11-30';
insert into escala_producao_eventos(tipo, previsao_id, payload, status, tentativas, criado_em, processado_em)
select 'recalculo', pv.id, jsonb_build_object('resumo', jsonb_build_object('alertasDetalhe', jsonb_build_array(
         jsonb_build_object('tipo', 'gargalo_sem_operador', 'data', '2026-12-02', 'periodoId', 't1', 'produtoId', (select id from produtos where nome = 'Luva 3/4"')),
         jsonb_build_object('tipo', 'gargalo_sem_operador', 'data', '2026-12-03', 'periodoId', 'm2', 'produtoId', (select id from produtos where nome = 'Luva 3/4"')),
         jsonb_build_object('tipo', 'demanda_nao_atendida', 'produtoId', (select id from produtos where nome = 'Conector 2"'), 'pecas', 4200),
         jsonb_build_object('tipo', 'demanda_nao_atendida', 'produtoId', (select id from produtos where nome = 'Luva 1.1/4"'), 'pecas', 1850.4),
         jsonb_build_object('tipo', 'risco_falta_material', 'produtoId', (select id from produtos where nome = 'Conector 3"')),
         jsonb_build_object('tipo', 'rotacao_sem_solucao', 'data', '2026-12-02', 'periodoId', 'm2', 'motivo', 'Etiquetar: só 1 pessoa habilitada e já executou a operação nesta manhã'),
         jsonb_build_object('tipo', 'planejador_corte_falhou', 'motivo', 'cadeia: Parafusar consumiria 2.400 peças além do estoque intermediário'),
         jsonb_build_object('tipo', 'selecao_maquina_invalida', 'produtoId', (select id from produtos where nome = 'Pino'), 'maquinaId', (select id from maquinas where nome = 'Rosqueadeira 3')),
         jsonb_build_object('tipo', 'wip_acima_do_limite', 'produtoId', (select id from produtos where nome = 'Caixa Amarela 4x2'), 'pecas', 5200, 'quantidade', 4000),
         jsonb_build_object('tipo', 'sem_funcionarios', 'data', '2026-12-04', 'periodoId', 't3')))),
       'processado', 1, '2026-12-01 10:02-03', '2026-12-01 10:02-03'
from previsoes pv where pv.semana_inicio = '2026-11-30';

-- ---------- recursos indisponíveis ----------
insert into escala_recurso_indisponivel(maquina_id, motivo, observacao, desde, origem_tipo, criado_por)
select m.id, v.motivo, v.obs, v.desde::timestamptz, 'manual', (select id from usuarios where email = 'admin1@e2e.invalid')
from (values ('Etiquetadora 15', 'setup', 'troca de rolo (sintético)', '2026-12-01 08:40-03'),
             ('Montagem 18', 'manutencao', null, '2026-11-30 15:10-03')) v(maq, motivo, obs, desde)
join maquinas m on trim(m.nome) = v.maq;
insert into ocorrencias_maquina(maquina_id, tipo, motivo_id, produto_id, etapa_id, operacao_id, funcionario_id, periodo_id_abertura, descricao, aberta_em, criado_por)
select m.id, 'manutencao', (select id from motivos_parada where categoria = 'manutencao' order by nome limit 1), re.produto_id, re.id, re.operacao_id,
       (select id from _pes where n = 1), v.per, 'Parada sintética da Fase 6 (Escala)', v.desde::timestamptz,
       (select id from usuarios where email = 'admin1@e2e.invalid')
from (values ('Rosqueadeira 5', 'm3', '2026-12-01 09:53-03'), ('Montagem 18', 'm1', '2026-12-01 07:30-03')) v(maq, per, desde)
join maquinas m on trim(m.nome) = v.maq
join lateral (select re.* from roteiro_etapas re join roteiro_etapa_maquinas rem on rem.etapa_id = re.id where rem.maquina_id = m.id order by re.id limit 1) re on true;
select public.escala_sincronizar_ocorrencia(id) from ocorrencias_maquina where descricao = 'Parada sintética da Fase 6 (Escala)';

-- ---------- perfil sintético "só Escala" ----------
insert into auth.users (id, email) values ('00000000-0000-4000-8000-0000000e2e61', 'escala@e2e.invalid') on conflict (id) do nothing;
insert into usuarios (id, auth_user_id, nome, email, papel, ativo) values
  ('00000000-0000-4000-8000-0000000e2f61', '00000000-0000-4000-8000-0000000e2e61', 'Só Escala E2E', 'escala@e2e.invalid', 'usuario', true)
on conflict (id) do nothing;
insert into usuario_permissoes (usuario_id, permissao) values ('00000000-0000-4000-8000-0000000e2f61', 'escala_producao') on conflict do nothing;
commit;

-- conferência
select d.data, count(a.*) linhas, count(distinct a.funcionario_id) pessoas, count(*) filter (where a.maquina_id is null) sem_posto
from escala_producao_dias d left join escala_producao_alocacoes a on a.data = d.data where d.data >= '2026-11-30' group by 1 order by 1;
select count(*) indisponiveis_abertas from escala_recurso_indisponivel where liberada_em is null;
notify pgrst, 'reload schema';
