-- Dados SINTÉTICOS da Fase 4 (Produtos) — aplicar SÓ no banco isolado sittech_e2e_produtos (cópia do sittech_e2e).
do $$ begin if current_database() <> 'sittech_e2e_produtos' then raise exception 'TRAVA: só em sittech_e2e_produtos'; end if; end $$;
-- Nunca em DEV/PROD. Idempotente: apaga e recria os produtos cujo nome começa com "Sintético".
-- Cobre: produto simples (1 etapa), muitas etapas e muitas máquinas, nome/referência longos, sem fluxo (lucro/hora indisponível "—"),
-- margem negativa, margem zero (valor 0), margem baixa (< 20%: tom de atenção), valores extremos (valor alto e metas enormes/mínimas) e um pausado.
-- (Produto único com duas rotas e etapas compartilhadas já existe na cópia: Conector 3/4" e Conector 1" (Produto Único).)
begin;
delete from roteiro_etapas where produto_id in (select id from produtos where nome like 'Sintético%');
delete from produtos where nome like 'Sintético%';
-- restos de uma execução interrompida do produtos.e2e.ts (produto criado/editado pela tela e a operação nova)
delete from roteiro_etapas where produto_id in (select id from produtos where nome like 'E2E Fase 4 —%');
delete from produtos where nome like 'E2E Fase 4 —%';
delete from operacoes where nome = 'Operação E2E Fase 4';

create temp table _p(nome text, ref text, valor numeric, ativo boolean) on commit drop;
insert into _p values
  ('Sintético — Produto simples', null, 0.12, true),
  ('Sintético — Muitas etapas e máquinas', 'SIN-008', 0.95, true),
  ('Sintético — Suporte de fixação industrial reforçado com rosca dupla, acabamento zincado e embalagem individual para exportação', 'SIN-LONGA-REFERENCIA-0001-EXPORTACAO', 0.40, true),
  ('Sintético — Sem fluxo de produção', 'SIN-000', 0.30, true),
  ('Sintético — Margem negativa', 'SIN-NEG', 0.001, true),
  ('Sintético — Margem zero', 'SIN-ZERO', 0.0, true),
  ('Sintético — Margem baixa', 'SIN-BAIXA', 0.022, true),
  ('Sintético — Valores extremos', 'SIN-MAX', 99999.99, true),
  ('Sintético — Pausado com fluxo', 'SIN-PZ', 0.20, false);
insert into produtos(nome, referencia, valor_unitario, ativo) select nome, ref, valor, ativo from _p;

-- etapa(produto, ordem, operação, metas m1..t3, máquinas[])
create temp table _e(prod text, ordem int, op text, m1 numeric, m2 numeric, m3 numeric, t1 numeric, t2 numeric, t3 numeric, maqs text[]) on commit drop;
insert into _e values
  ('Sintético — Produto simples', 1, 'Embalar', 3000,3000,3000,3000,3000,3000, array['Embalagem 17']),
  ('Sintético — Muitas etapas e máquinas', 1, 'Rosquear', 2600,2600,2600,2400,2400,2400, array['Rosqueadeira 3','Rosqueadeira 4','Rosqueadeira 5','Rosqueadeira 6','Rosqueadeira 7']),
  ('Sintético — Muitas etapas e máquinas', 2, 'Parafusar', 2500,2500,2500,2000,2000,2000, array['Parafusadeira 9','Parafusadeira 10','Parafusadeira 11','Parafusadeira 12','Parafusadeira Dupla ','Montagem 20']),
  ('Sintético — Muitas etapas e máquinas', 3, 'Montar Presilha', 1800,1800,1800,1600,1600,1600, array['Montagem 18','Montagem 18B','Montagem 19','Montagem 19B']),
  ('Sintético — Muitas etapas e máquinas', 4, 'Rosquear + Parafusar', 1200,1200,1200,1200,1200,1200, array['Maquina Automatica 8 ']),
  ('Sintético — Muitas etapas e máquinas', 5, 'Etiquetar', 4000,4000,4000,4000,4000,4000, array['Etiquetadora 15','Etiquetadora 16']),
  ('Sintético — Muitas etapas e máquinas', 6, 'Embalar', 3000,3000,3000,3000,3000,0, array['Embalagem 17','Embalagem 17B']),
  ('Sintético — Muitas etapas e máquinas', 7, 'Solda', 500,500,0,0,500,500, array[]::text[]),
  ('Sintético — Muitas etapas e máquinas', 8, 'Torno CNC', 300,300,300,300,300,300, array[]::text[]),
  ('Sintético — Suporte de fixação industrial reforçado com rosca dupla, acabamento zincado e embalagem individual para exportação', 1, 'Rosquear', 2000,2000,2000,2000,2000,2000, array['Rosqueadeira 3']),
  ('Sintético — Suporte de fixação industrial reforçado com rosca dupla, acabamento zincado e embalagem individual para exportação', 2, 'Embalar', 3000,3000,3000,3000,3000,3000, array['Embalagem 17B']),
  ('Sintético — Margem negativa', 1, 'Rosquear', 100,100,100,100,100,100, array['Rosqueadeira 5']),
  ('Sintético — Margem baixa', 1, 'Embalar', 3000,3000,3000,3000,3000,3000, array['Embalagem 17']),
  ('Sintético — Margem zero', 1, 'Etiquetar', 2000,2000,2000,2000,2000,2000, array['Etiquetadora 15']),
  ('Sintético — Valores extremos', 1, 'Parafusar', 1000000,1000000,1000000,1000000,1000000,1000000, array['Parafusadeira 9']),
  ('Sintético — Valores extremos', 2, 'Embalar', 1,1,1,1,1,1, array['Embalagem 17']),
  ('Sintético — Pausado com fluxo', 1, 'Rosquear', 2600,2600,2600,2400,2400,2400, array['Rosqueadeira 6']),
  ('Sintético — Pausado com fluxo', 2, 'Embalar', 3000,3000,3000,3000,3000,3000, array['Embalagem 17']);

insert into roteiro_etapas(produto_id, operacao_id, ordem, meta_m1, meta_m2, meta_m3, meta_t1, meta_t2, meta_t3)
select p.id, o.id, e.ordem, e.m1, e.m2, e.m3, e.t1, e.t2, e.t3
from _e e join produtos p on p.nome = e.prod join operacoes o on o.nome = e.op;

insert into roteiro_etapa_maquinas(etapa_id, maquina_id)
select re.id, m.id
from _e e join produtos p on p.nome = e.prod join roteiro_etapas re on re.produto_id = p.id and re.ordem = e.ordem
cross join lateral unnest(e.maqs) as mn(nome) join maquinas m on m.nome = mn.nome;
commit;
select p.nome, p.ativo, count(distinct re.id) etapas, count(rem.maquina_id) maquinas
from produtos p left join roteiro_etapas re on re.produto_id = p.id left join roteiro_etapa_maquinas rem on rem.etapa_id = re.id
where p.nome like 'Sintético%' group by 1,2 order by 1;

-- Perfil SINTÉTICO extra: usuário comum só com a permissão "produtos" (sem Financeiro), para validar a tela fora do admin.
do $$ begin if current_database() <> 'sittech_e2e_produtos' then raise exception 'TRAVA: só em sittech_e2e_produtos'; end if; end $$;
insert into auth.users (id, email) values ('00000000-0000-4000-8000-0000000e2e44', 'produtos@e2e.invalid') on conflict (id) do nothing;
insert into usuarios (id, auth_user_id, nome, email, papel, ativo) values
  ('00000000-0000-4000-8000-0000000e2f44', '00000000-0000-4000-8000-0000000e2e44', 'Só Produtos E2E', 'produtos@e2e.invalid', 'usuario', true)
on conflict (id) do nothing;
insert into usuario_permissoes (usuario_id, permissao) values ('00000000-0000-4000-8000-0000000e2f44', 'produtos') on conflict do nothing;
