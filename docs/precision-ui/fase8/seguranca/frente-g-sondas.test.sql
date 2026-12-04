-- Frente G (Fase 8, 04/12/2026) — sondas de segurança e pendências funcionais. SÓ no banco local sittech_seg_f8
-- (cópia do backup de PROD de 01/12 + migrations de origin/main f10e322 = etapas 1–3 + V15-1 = PROD hoje).
-- Tudo numa transação que termina em ROLLBACK. Saída: "SONDA|fase|perfil|via|resultado" — só contagens/sqlstate, nunca valores.
-- Uso (WSL): psql -h /tmp -p 55432 -U postgres -d sittech_seg_f8 -v v15_4=<pendentes V15-4> -v r2=<pendentes R2> -f frente-g-sondas.test.sql
do $$ begin if current_database() <> 'sittech_seg_f8' then raise exception 'TRAVA: só roda em sittech_seg_f8 (atual %)', current_database(); end if; end $$;
begin;
set local client_min_messages = notice;

create temp table perfis (perfil text primary key, auth_id uuid, usuario_id uuid);
-- 2 operadores reais do backup (mesmas chaves dos 2 operadores de PROD) + 1 admin real
insert into perfis select 'op_ausencias', u.auth_user_id, u.id from usuarios u where u.ativo and u.papel = 'usuario'
  and exists (select 1 from usuario_permissoes p where p.usuario_id = u.id and p.permissao = 'ausencias_funcionarios') order by u.id limit 1;
insert into perfis select 'op_fechamento', u.auth_user_id, u.id from usuarios u where u.ativo and u.papel = 'usuario'
  and exists (select 1 from usuario_permissoes p where p.usuario_id = u.id and p.permissao = 'escala_fechamento') order by u.id limit 1;
insert into perfis select 'admin', u.auth_user_id, u.id from usuarios u where u.ativo and u.papel = 'admin' order by u.id limit 1;
-- sintéticos (somem no rollback)
create temp table sint (perfil text, n int, chaves text[]);
insert into sint values ('sem_perm', 31, '{}'), ('so_capacidade', 32, '{capacidade}'), ('so_custo_hora', 33, '{custo_hora}'),
  ('so_previsao', 34, '{previsao}'), ('so_produtos', 35, '{produtos}'), ('so_historico', 36, '{producao_real_historico}'),
  ('so_financeiro', 37, '{financeiro}'), ('capacidade_previsao', 38, '{capacidade,previsao}');
insert into auth.users (id, email) select ('00000000-0000-4000-8000-0000000f00' || n)::uuid, 'f8-' || perfil || '@exemplo.invalid' from sint;
insert into usuarios (id, auth_user_id, nome, email, papel, ativo)
  select ('00000000-0000-4000-8000-0000000e00' || n)::uuid, ('00000000-0000-4000-8000-0000000f00' || n)::uuid, 'F8 ' || perfil, 'f8-' || perfil || '@exemplo.invalid', 'usuario', true from sint;
insert into usuario_permissoes (usuario_id, permissao) select ('00000000-0000-4000-8000-0000000e00' || n)::uuid, unnest(chaves) from sint;
insert into perfis select perfil, ('00000000-0000-4000-8000-0000000f00' || n)::uuid, ('00000000-0000-4000-8000-0000000e00' || n)::uuid from sint;
grant select on perfis to public;
do $$ begin if (select count(*) from perfis where auth_id is not null) <> 11 then raise exception 'perfis incompletos'; end if; end $$;

create temp table saida (ordem serial, fase text, perfil text, via text, res text);
grant all on saida to public; grant all on sequence saida_ordem_seq to public;
-- executa uma expressão escalar como o perfil (papel authenticated + JWT) e registra o resultado ou o sqlstate
create or replace function pg_temp.s(p_fase text, p_perfil text, p_via text, p_expr text, p_desfazer boolean default true) returns text language plpgsql as $f$
declare v text; a uuid; n bigint;
begin
  select auth_id into a from perfis where perfil = p_perfil;
  begin
    perform set_config('request.jwt.claim.sub', coalesce(a::text, ''), true);
    perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
    if p_perfil = 'service_role' then perform set_config('role', 'service_role', true);
    else perform set_config('role', 'authenticated', true); end if;
    if p_expr ~* '^\s*update' then execute p_expr; get diagnostics n = row_count; v := 'linhas=' || n;
    else execute 'select (' || p_expr || ')::text' into v; end if;
    if p_desfazer then raise exception using errcode = 'TST01', message = coalesce(v, '<null>'); end if;
  exception when sqlstate 'TST01' then v := sqlerrm;
            when others then v := 'ERRO[' || sqlstate || ']' || case when sqlstate in ('P0001') then ' ' || left(sqlerrm, 90) else '' end;
  end;
  perform set_config('role', 'none', true);
  perform set_config('request.jwt.claim.sub', '', true);
  perform set_config('request.jwt.claims', '', true);
  -- resultados de edição devolvem a linha: reduz a 'aceito'
  if v !~ '^ERRO' and p_via like 'EDIT%' then v := 'ACEITO' || case when v like 'linhas=%' then ' (' || v || ')' else '' end; end if;
  insert into saida (fase, perfil, via, res) values (p_fase, p_perfil, p_via, coalesce(v, '<null>'));
  raise notice 'SONDA|%|%|%|%', p_fase, p_perfil, p_via, coalesce(v, '<null>');
  return v;
end $f$;

-- ===== Sondas de leitura financeira (itens 1, 2, 3) =====
create or replace function pg_temp.sondar(p_fase text) returns void language plpgsql as $f$
declare p text; s record;
begin
  foreach p in array array['sem_perm','so_capacidade','so_custo_hora','so_previsao','so_produtos','so_historico','so_financeiro','op_ausencias','op_fechamento','admin'] loop
    for s in select * from (values
      ('P1 produtos.valor_unitario (coluna)', '(select count(valor_unitario) from public.produtos)'),
      ('P2 previsao_itens.valor_unitario', '(select count(valor_unitario) from public.previsao_itens)'),
      ('P3 apontamentos.valor_unitario_produto_vigente', '(select count(valor_unitario_produto_vigente) from public.apontamentos_producao)'),
      ('P4 historico jsonb com preço', '(select count(*) from public.apontamento_producao_historico where dados_novos ? ''valor_unitario_produto_vigente'')'),
      ('P5 escala_plano_versoes.entrada', '(select count(entrada) from public.escala_plano_versoes)'),
      ('V1 view produtos_preco_venda', '(select count(valor_unitario) from public.produtos_preco_venda)'),
      ('C1 apontamentos.custo_hora_operacao_vigente', '(select count(custo_hora_operacao_vigente) from public.apontamentos_producao)'),
      ('C2 calcular_custo_hora_operacao_vigente', '(select count(public.calcular_custo_hora_operacao_vigente(o.id)) from (select id from public.operacoes order by id limit 3) o)'),
      ('C3 obter_indicadores_producao (custo)', '(select count(custo_operacional_periodo_vigente) from public.obter_indicadores_producao(''2026-11-01'', ''2026-11-30''))'),
      ('F1 fixed_costs.valor', '(select count(valor) from public.fixed_costs)'),
      ('F2 funcionarios.salario_base', '(select count(salario_base) from public.funcionarios)'),
      ('F3 faturamentos (linhas)', '(select count(*) from public.faturamentos)'),
      ('F4 receitas (linhas)', '(select count(*) from public.receitas)'),
      ('F5 funcionario_custos.valor', '(select count(valor) from public.funcionario_custos)')
    ) v(via, expr) loop
      perform pg_temp.s(p_fase, p, s.via, s.expr);
    end loop;
  end loop;
end $f$;

select pg_temp.sondar('A_hoje_V15-1');

-- ===== Extra: escala_wip_modo para service_role (rota /api/escala/wip usa service_role) =====
select pg_temp.s('A_hoje_V15-1', 'service_role', 'X1 escala_wip_modo() como service_role', 'public.escala_wip_modo()');
select pg_temp.s('A_hoje_V15-1', 'admin', 'X2 escala_wip_modo() como authenticated (admin)', 'public.escala_wip_modo()');

-- ===== Item 6 / F1: só Capacidade alterna máquina indisponível (mesma RPC da tela) =====
create temp table alvo_prev as
  select p.id previsao_id, p.semana_inicio, (select array_agg(maquina_id) from previsao_maquinas_indisponiveis i where i.previsao_id = p.id) indisp,
         (select m.id from maquinas m where m.ativo order by m.id limit 1) maq
    from previsoes p order by p.semana_inicio desc limit 1;
grant select on alvo_prev to public;
select pg_temp.s('F1', pf, 'F1 upsert_previsao_semana (só máquinas indisponíveis)',
  format('public.upsert_previsao_semana(%L::date, null, null, %L::jsonb, null, null)', (select semana_inicio from alvo_prev),
         to_jsonb(array(select distinct x from unnest(coalesce((select indisp from alvo_prev), '{}'::uuid[]) || (select maq from alvo_prev)) x))))
  from unnest(array['so_capacidade','capacidade_previsao','so_previsao','admin']) pf;

-- ===== Item 7: edição de apontamento antigo (06/11 m3 e um dia de outubro) sem REABRIR =====
create temp table alvo_ap as
  select tag, a.id, a.produto_id, a.funcionario_id, a.quantidade_produzida, a.quantidade_refugo from (values ('06/11 m3', date '2026-11-06', 'm3'), ('20/10 m1', date '2026-10-20', 'm1')) t(tag, d, per)
  cross join lateral (select * from apontamentos_producao a where a.data = t.d and a.periodo_id = t.per and a.status = 'produzindo' and a.funcionario_id is not null
    and exists (select 1 from produtos pr where pr.id = a.produto_id and pr.ativo) and exists (select 1 from funcionarios f where f.id = a.funcionario_id and f.ativo) order by a.id limit 1) a;
grant select on alvo_ap to public;
select pg_temp.s('I7_fisico=' || public.escala_fechamento_fisico_modo(), pf, 'EDIT editar_apontamento_producao ' || tag,
  format('(public.editar_apontamento_producao(%L, %L, %L, %s, %s, %L)).id', id, produto_id, funcionario_id, quantidade_produzida, quantidade_refugo, 'sonda frente G'))
  from alvo_ap cross join unnest(array['op_fechamento','op_ausencias','so_historico']) pf;
select pg_temp.s('I7_fisico=' || public.escala_fechamento_fisico_modo(), pf, 'EDIT UPDATE direto observacao ' || tag,
  format('update public.apontamentos_producao set observacao = coalesce(observacao, '''') where id = %L', id))
  from alvo_ap cross join unnest(array['op_fechamento','op_ausencias']) pf;
select 'INFO|fechamento vigente 06/11 m3|' || exists (select 1 from escala_fechamentos_vigentes where data = '2026-11-06' and periodo_id = 'm3');
-- mesmo teste com o fechamento físico ATIVO (só nesta transação)
savepoint fis;
update escala_parametros set valor = '"ativo"' where chave = 'escala_fechamento_fisico_modo';
select pg_temp.s('I7_fisico=' || public.escala_fechamento_fisico_modo(), 'op_fechamento', 'EDIT editar_apontamento_producao ' || tag,
  format('(public.editar_apontamento_producao(%L, %L, %L, %s, %s, %L)).id', id, produto_id, funcionario_id, quantidade_produzida, quantidade_refugo, 'sonda frente G'))
  from alvo_ap;
rollback to savepoint fis;

-- ===== Fase B: V15-4 + R2 aplicadas (arquivos pendentes exatos), mesmas sondas =====
\i :v15_4
\i :r2
select pg_temp.sondar('B_V15-4+R2');

rollback;
