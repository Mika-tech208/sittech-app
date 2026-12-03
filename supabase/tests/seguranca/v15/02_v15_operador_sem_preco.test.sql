-- V15 / 02 — PROPOSTA V15 aplicada SOBRE a proposta de autorização (etapas 1–3), só nesta transação:
--   (1) o apontamento congela EXATAMENTE o mesmo que hoje: o mesmo cenário (tempo real, retroativo, sem produção,
--       editar, converter, editar sem produção, excluir) roda SEM e COM o V15 na mesma transação (savepoints) e o que
--       foi GRAVADO é comparado campo a campo (inclusive valor_unitario_produto_vigente e custo/hora congelados);
--   (2) o operador não lê o preço por nenhuma via (13 sondas × 18 perfis);
--   (3) admin e financeiro (e quem grava preço: produtos/previsao) continuam lendo pelas views de preço, com os mesmos valores;
--   (4) leituras sem preço que as telas fazem continuam funcionando.
-- Termina em ROLLBACK.
begin;
\ir _v15_comum.sql
\ir _sondas_preco.sql
\ir ../proposta-correcao.sql

-- ---------- (1) mesmo valor congelado ----------
create temp table cen (rotulo text primary key, perfil text, retorno text, id uuid);
grant all on cen to public;
create or replace function pg_temp.cen_rpc(p_rotulo text, p_perfil text, p_expr text) returns void language plpgsql as $f$
declare v text;
begin
  v := pg_temp.valor_como(p_perfil, p_expr, false);
  insert into cen values (p_rotulo, p_perfil, v, case when v !~ '^ERRO' and split_part(v, '|', 2) ~ '^[0-9a-f-]{36}$' then split_part(v, '|', 2)::uuid end);
end $f$;
create or replace function pg_temp.cen_captura() returns text language plpgsql as $f$
declare j text; r record;
begin
  select jsonb_build_object(
    'apontamentos', (select jsonb_agg(to_jsonb(a) - 'id' order by a.idempotency_key) from apontamentos_producao a where a.idempotency_key::text like '00000000-0000-4000-8000-0000000e000%'),
    'paradas', (select jsonb_agg(to_jsonb(p) - 'id' - 'apontamento_id' order by a.idempotency_key, p.minutos, p.descricao)
                  from apontamento_paradas p join apontamentos_producao a on a.id = p.apontamento_id where a.idempotency_key::text like '00000000-0000-4000-8000-0000000e000%'),
    'historico', (select jsonb_agg(to_jsonb(h) - 'id' - 'apontamento_id' order by h.alterado_em, coalesce(h.motivo, ''), h.dados_novos::text)
                    from apontamento_producao_historico h where h.apontamento_id in (select id from cen) or (h.dados_anteriores ->> 'apontamento_id')::uuid in (select id from cen)),
    'rastro', pg_temp.rastro(),
    'recusas', (select jsonb_object_agg(rotulo, retorno) from cen where retorno ~ '^ERRO'))::text into j;
  for r in select rotulo, id from cen where id is not null loop
    j := replace(j, r.id::text, '<' || split_part(r.rotulo, ' ', 1) || '>');
  end loop;
  return j;
end $f$;

savepoint sem_v15;
\ir _cenario_lancamento.sql
\set cap_sem :cap
\set ret_sem :ret
rollback to savepoint sem_v15;

\ir _v15_aplicar.sql

savepoint com_v15;
\ir _cenario_lancamento.sql
\set cap_com :cap
\set ret_com :ret
rollback to savepoint com_v15;

\echo '== retorno das RPCs (preço visível na linha devolvida?) =='
select 'RET|sem_v15|' || :'ret_sem';
select 'RET|com_v15|' || :'ret_com';
\echo '== fotografia do que foi gravado (md5; valores não são impressos) =='
select 'CAP|md5_sem=' || md5(:'cap_sem') || '|md5_com=' || md5(:'cap_com') || '|bytes=' || length(:'cap_sem');
select pg_temp.chk(:'cap_sem' not like '%"recusas": {%' and (:'cap_sem')::jsonb -> 'recusas' = 'null'::jsonb,
  'cenário SEM V15: as 8 operações da tela foram aceitas (tempo real, retroativo, sem produção x2, editar, converter, editar sem produção, excluir)');
select pg_temp.chk(jsonb_array_length((:'cap_sem')::jsonb -> 'apontamentos') = 3
                   and (select count(*) from jsonb_array_elements((:'cap_sem')::jsonb -> 'apontamentos') x where x ->> 'valor_unitario_produto_vigente' is not null) = 2,
  'cenário: 3 apontamentos ficam (S3 excluído), 2 com preço congelado (produção e convertido); sem produção sem preço');
select pg_temp.chk(:'cap_sem' = :'cap_com',
  'V15: o que foi GRAVADO é idêntico sem e com o V15 (linhas inteiras: preço e custo/hora congelados, meta, janela, autor, paradas, histórico antes/depois, contagens de rastro)');
select pg_temp.chk(:'ret_sem' = 'S1=true; S2=false; S3=true; S4=false; S5=true; S6=true; S7=false; S8=excluido',
  'SEM V15: a RPC devolve ao operador a linha COM o preço (S1, S3, S5, S6)');
select pg_temp.chk(:'ret_com' = 'S1=false; S2=false; S3=false; S4=false; S5=false; S6=false; S7=false; S8=excluido',
  'COM V15: o operador lança, edita e converte normalmente, e a linha devolvida vem SEM o preço');
select pg_temp.chk((select fixture from v15_agora) or true, 'tempo real: período de agora = ' || (select per || case when fixture then ' (janela de teste)' else ' (relógio real)' end from v15_agora));

-- ---------- (2)/(3) vias de leitura do preço com o V15 ----------
select pg_temp.sondar_preco('v15');
\echo '== VIA|fase|via|perfis que leem o preço (com V15) =='
select pg_temp.resumo_preco('v15');
\echo '== SONDA|perfil|via|retorno (com V15) =='
select 'SONDA|' || perfil || '|' || via || '|' || retorno from sonda_preco where fase = 'v15' and perfil in ('comum', 'admin', 'so_financeiro', 'so_produtos') order by perfil, via;

select pg_temp.chk(not exists (select 1 from sonda_preco where fase = 'v15' and le and perfil not in ('admin', 'so_financeiro', 'so_produtos', 'so_previsao')),
  'V15: NENHUM perfil sem financeiro/produtos/previsao (inclui comum, comum2, só-apontamento, só-realizados, só-ocorrências, só-histórico, só-custo/hora, só-escala, só-ausências, sem chave, inativo, sem cadastro, anon) lê o preço por nenhuma das 13 vias');
select pg_temp.chk(not exists (select 1 from sonda_preco where fase = 'v15' and le and via !~ '^P(9|1[0-3]) '),
  'V15: tabela/select */embed/previsão/apontamento/históricos (P1–P8) não devolvem preço a NINGUÉM pelo papel authenticated — nem admin (a leitura legítima é pelas views)');
select pg_temp.chk((select string_agg(perfil, ',' order by perfil) from sonda_preco where fase = 'v15' and via like 'P11%' and le) = 'admin,so_financeiro,so_previsao,so_produtos',
  'V15: view produtos_preco_venda — admin, financeiro, produtos, previsao');
select pg_temp.chk((select string_agg(perfil, ',' order by perfil) from sonda_preco where fase = 'v15' and via like 'P12%' and le) = 'admin,so_financeiro,so_previsao',
  'V15: view previsao_itens_preco_venda — admin, financeiro, previsao');
select pg_temp.chk((select string_agg(perfil, ',' order by perfil) from sonda_preco where fase = 'v15' and via like 'P13%' and le) = 'admin',
  'V15: view apontamentos_producao_preco_venda — admin (financeiro puro não lê apontamentos nem hoje: RLS exige chave de Produção Real)');
select pg_temp.chk((select string_agg(perfil, ',' order by perfil) from sonda_preco where fase = 'v15' and via like 'P9%' and le) = 'admin,so_financeiro',
  'V15: calcular_valor_atribuido_operacao devolve valor só a admin/financeiro; Produção Real e custo/hora recebem NULL');
select pg_temp.chk((select retorno from sonda_preco where fase = 'v15' and perfil = 'comum' and via like 'P1 %') like 'ERRO[42501]: permission denied for table produtos%',
  'V15: leitura direta do preço → 42501 permission denied (erro explícito, não dado vazio)');

-- valores das views = valores da tabela (lidos como superusuário)
select pg_temp.como('admin');
create temp table vw_admin as
  select (select md5(string_agg(produto_id || ':' || coalesce(valor_unitario::text, 'null'), ',' order by produto_id)) from public.produtos_preco_venda) p,
         (select md5(string_agg(item_id || ':' || coalesce(valor_unitario::text, 'null'), ',' order by item_id)) from public.previsao_itens_preco_venda) i,
         (select md5(string_agg(apontamento_id || ':' || coalesce(valor_unitario_produto_vigente::text, 'null'), ',' order by apontamento_id)) from public.apontamentos_producao_preco_venda) a;
select pg_temp.como('so_financeiro');
create temp table vw_fin as select (select md5(string_agg(produto_id || ':' || coalesce(valor_unitario::text, 'null'), ',' order by produto_id)) from public.produtos_preco_venda) p;
select pg_temp.como_teste();
select pg_temp.chk((select p from vw_admin) = (select md5(string_agg(id || ':' || coalesce(valor_unitario::text, 'null'), ',' order by id)) from produtos)
               and (select i from vw_admin) = (select md5(string_agg(id || ':' || coalesce(valor_unitario::text, 'null'), ',' order by id)) from previsao_itens)
               and (select a from vw_admin) = (select md5(string_agg(id || ':' || coalesce(valor_unitario_produto_vigente::text, 'null'), ',' order by id)) from apontamentos_producao)
               and (select p from vw_fin) = (select p from vw_admin),
  'V15: admin e financeiro leem pelas views EXATAMENTE os mesmos preços da tabela (todas as linhas)');
select pg_temp.chk(abs(coalesce((select sum(public.calcular_valor_atribuido_operacao(v.prod, o, 'm1')) - max(v.preco) from esc15_va v, unnest(v.ops) o), 1)) < 0.000001,
  'V15: chamada interna (sem JWT: jobs/servidor) continua recebendo o valor atribuído completo');
select pg_temp.chk(pg_temp.valor_como('comum', 'public.pode_ver_preco_venda()') = 'false' and pg_temp.valor_como('so_financeiro', 'public.pode_ver_preco_venda()') = 'true'
                   and pg_temp.valor_como('so_produtos', 'public.pode_ver_preco_venda()') = 'true' and pg_temp.valor_como('admin', 'public.pode_ver_preco_venda()') = 'true'
                   and pg_temp.valor_como('inativo', 'public.pode_ver_preco_venda()') = 'false' and pg_temp.valor_como('anon', 'public.pode_ver_preco_venda()') like 'ERRO[42501]%',
  'V15: pode_ver_preco_venda() (para a UI decidir se mostra R$) — comum=false, financeiro/produtos/admin=true, inativo=false, anon sem EXECUTE');

-- funções internas fora do alcance do navegador
select pg_temp.chk(not exists (select 1 from pg_proc p where p.pronamespace = 'public'::regnamespace
                                  and (p.proname like '%__nucleo' or p.proname in ('registrar_apontamento_producao_core', 'registrar_sem_producao_core', 'mascarar_preco_apontamento'))
                                  and (has_function_privilege('authenticated', p.oid, 'execute') or has_function_privilege('anon', p.oid, 'execute'))),
  'V15: núcleos (__nucleo, *_core, máscara) sem EXECUTE para authenticated/anon');
select pg_temp.chk((select pg_temp.valor_como('comum', format('(public.registrar_apontamento_producao_core(%L,%L,%L,1,0,%L,null,%L,''10:00'',''m1'',''07:12'',''08:48'')).id', e.maq, e.prod, e.func, '00000000-0000-4000-8000-0000000e0099', e.dia), true)
                   like 'ERRO[42501]: permission denied for function registrar_apontamento_producao_core%' from esc15 e),
  'V15: o core (que aceitava data/janela arbitrárias, pulando a validação do retroativo) não é mais chamável direto');
select pg_temp.chk(not exists (select 1 from pg_proc p where p.pronamespace = 'public'::regnamespace
                                  and p.proname in ('registrar_apontamento_producao','registrar_apontamento_producao_retroativo','registrar_sem_producao','registrar_sem_producao_retroativo',
                                                    'editar_apontamento_producao','converter_apontamento_sem_producao_para_producao','editar_apontamento_sem_producao','excluir_apontamento_producao',
                                                    'registrar_apontamento_producao_core','registrar_sem_producao_core','pode_ver_preco_venda','mascarar_preco_apontamento','calcular_valor_atribuido_operacao')
                                  and (not p.prosecdef or not coalesce(array_to_string(p.proconfig, ';'), '') like '%search_path=public, pg_temp%')),
  'V15: funções de lançamento e auxiliares são SECURITY DEFINER com search_path = public, pg_temp');

-- recusas (mesmo critério de hoje = proposta: lançar exige producao_real_apontamento)
select pg_temp.chk(pg_temp.valor_como(p, format('(public.registrar_apontamento_producao_retroativo(%L,%L,%L,1,0,%L,%L,''m1'')).id', e.maq, e.prod, e.func, '00000000-0000-4000-8000-0000000e0098', e.dia), true)
                   like 'ERRO[42501]: AUTZ_SEM_PERMISSAO: Usuário não tem permissão para lançar apontamentos%', 'V15: ' || p || ' (sem producao_real_apontamento) não lança — AUTZ_SEM_PERMISSAO')
  from esc15 e, unnest(array['sem_perm', 'so_realizados', 'so_historico', 'so_ocorr', 'so_financeiro']) p;
select pg_temp.chk((select pg_temp.valor_como('inativo', format('(public.registrar_sem_producao_retroativo(%L,''falta_material'',%L,%L,''m2'')).id', e.maq, '00000000-0000-4000-8000-0000000e0097', e.dia), true)
                   like 'ERRO[42501]: AUTZ_INATIVO%' and pg_temp.valor_como('estranho', format('(public.registrar_sem_producao(%L,''falta_material'',%L)).id', e.maq2, '00000000-0000-4000-8000-0000000e0096'), true) like 'ERRO[42501]: AUTZ_INATIVO%'
                   and pg_temp.valor_como('anon', format('(public.registrar_sem_producao(%L,''falta_material'',%L)).id', e.maq2, '00000000-0000-4000-8000-0000000e0095'), true) like 'ERRO[42501]: permission denied for function%' from esc15 e),
  'V15: inativo/sem cadastro → AUTZ_INATIVO; anon sem EXECUTE');
select pg_temp.chk((select pg_temp.valor_como('so_apont', format('(public.registrar_apontamento_producao_retroativo(%L,%L,%L,3,0,%L,%L,''m1'')).valor_unitario_produto_vigente', e.maq, e.prod, e.func, '00000000-0000-4000-8000-0000000e0094', e.dia), true)
                   = '<null>' from esc15 e),
  'V15: perfil só-apontamento lança e recebe a linha sem preço');
select pg_temp.chk(pg_temp.valor_como('comum', '(select count(*) from public.obter_indicadores_producao(''2026-11-16'', ''2026-11-22'', null, null, null, null, null))') like 'ERRO%',
  'controle: obter_indicadores_producao (que devolve produto_valor_unitario) continua recusado ao operador (exige producao_real_historico)');

-- ---------- (4) leituras SEM preço que as telas fazem continuam funcionando para o operador ----------
select pg_temp.chk(pg_temp.valor_como('comum', '(select count(*) from (select id, nome, referencia, ativo, prioridade, (select count(*) from public.roteiro_etapas re where re.produto_id = p.id) from public.produtos p) x)')::int > 0
                   and pg_temp.valor_como('comum', '(select count(*) from (select a.id, a.data, a.quantidade_produzida, a.meta_periodo_vigente, a.custo_hora_operacao_vigente, (select nome from public.produtos pr where pr.id = a.produto_id) from public.apontamentos_producao a) x)')::int > 0
                   and pg_temp.valor_como('comum', '(select count(*) from (select pv.id, (select count(*) from public.previsao_itens i where i.previsao_id = pv.id and i.quantidade > 0) from public.previsoes pv) x)')::int > 0
                   and pg_temp.valor_como('comum', '(select count(*) from (select id, apontamento_id, alterado_por, alterado_em, motivo from public.apontamento_producao_historico) x)')::int > 0
                   and pg_temp.valor_como('comum', '(select count(*) from public.vw_apontamentos_canonicos)')::int > 0,
  'V15: operador continua lendo produtos (sem preço) + roteiro, apontamentos (colunas do Painel/Realizados), previsão sem preço, histórico sem os jsonb, vw_apontamentos_canonicos');
-- gravação do preço continua para quem tem a chave; RETURNING do preço passa a exigir a view
select pg_temp.chk(pg_temp.exec_como('so_produtos', format('update public.produtos set valor_unitario = 12.34 where id = %L', (select prod from esc15))) = 'ok:1'
                   and pg_temp.exec_como('so_produtos', format('update public.produtos set valor_unitario = 12.34 where id = %L returning valor_unitario', (select prod from esc15))) like 'ERRO[42501]%',
  'V15: produtos grava o preço; devolver o preço no RETURNING (select do PostgREST após insert/update) passa a ser recusado — a tela precisa ler pela view');

-- UPDATE/DELETE por id (como o PostgREST faz: ?id=eq.x) continuam; só o filtro por coluna sem SELECT (preço, ctid) é recusado
select pg_temp.chk(pg_temp.exec_como('so_produtos', format('update public.produtos set ativo = ativo, imagem_path = imagem_path where id = %L', (select prod from esc15))) = 'ok:1'
                   and pg_temp.exec_como('admin', format('update public.produtos set ativo = ativo where id = %L', (select prod from esc15))) = 'ok:1'
                   and pg_temp.exec_como('admin', format('delete from public.produtos where id = %L', (select prod from esc15))) not like 'ERRO[42501]%'
                   and pg_temp.exec_como('comum', format('update public.apontamentos_producao set observacao = observacao where id = (select id from public.apontamentos_producao where status = ''produzindo'' order by id limit 1)')) = 'ok:1'
                   and pg_temp.exec_como('admin', format('update public.produtos set ativo = ativo where ctid = (select ctid from public.produtos where id = %L)', (select prod from esc15))) like 'ERRO[42501]%',
  'V15: UPDATE/DELETE por id seguem funcionando (Produtos ativo/foto, admin); filtro por ctid passa a exigir SELECT da coluna de sistema (explica NEG_GRANT na matriz RLS da Fase 0)');

rollback;
