-- V15 / 06 — obter_indicadores_producao (bloco F, 03/12) sobre a proposta etapas 1–3, só nesta transação:
--   (1) admin e histórico+financeiro recebem EXATAMENTE as mesmas linhas, na mesma ordem e com os mesmos números (md5);
--   (2) histórico SEM financeiro recebe as mesmas linhas e os mesmos números, exceto produto_valor_unitario = NULL;
--   (3) custos continuam iguais para todos que já os recebiam (decisão: custos ficam para o R2);
--   (4) recusas iguais (mesma mensagem) para quem não tem producao_real_historico; núcleo fora do navegador;
--   (5) obter_paradas_producao.valor_atribuido_operacao também NULL para histórico sem financeiro (herda o bloco D);
--   (6) reversão V15 devolve o preço ao histórico sem financeiro (comportamento de hoje).
-- Saída sem valores monetários (só md5, contagens e mensagens). Termina em ROLLBACK.
begin;
\ir ../_seg_comum.sql

-- perfil sintético histórico + financeiro (só nesta transação)
insert into auth.users (id, email) values ('00000000-0000-4000-8000-0000000a0021', 'seg-hist_fin@exemplo.invalid');
insert into usuarios (id, auth_user_id, nome, email, papel, ativo)
  values ('00000000-0000-4000-8000-0000000b0021', '00000000-0000-4000-8000-0000000a0021', 'Teste seg hist_fin', 'seg-hist_fin@exemplo.invalid', 'usuario', true);
insert into usuario_permissoes (usuario_id, permissao) values
  ('00000000-0000-4000-8000-0000000b0021', 'producao_real_historico'), ('00000000-0000-4000-8000-0000000b0021', 'financeiro');
insert into perfis values ('hist_fin', '00000000-0000-4000-8000-0000000a0021', '00000000-0000-4000-8000-0000000b0021', 'authenticated');

-- só financeiro (vê preço, mas não tem producao_real_historico)
insert into auth.users (id, email) values ('00000000-0000-4000-8000-0000000a0020', 'seg-so_financeiro@exemplo.invalid');
insert into usuarios (id, auth_user_id, nome, email, papel, ativo)
  values ('00000000-0000-4000-8000-0000000b0020', '00000000-0000-4000-8000-0000000a0020', 'Teste seg so_financeiro', 'seg-so_financeiro@exemplo.invalid', 'usuario', true);
insert into usuario_permissoes (usuario_id, permissao) values ('00000000-0000-4000-8000-0000000b0020', 'financeiro');
insert into perfis values ('so_financeiro', '00000000-0000-4000-8000-0000000a0020', '00000000-0000-4000-8000-0000000b0020', 'authenticated');

\ir ../proposta-correcao.sql

-- expressões medidas (período inteiro do banco; ordem = ordem devolvida pela função)
create temp table ind_expr (nome text primary key, expr text);
insert into ind_expr values
  ('md5_tudo',      '(select md5(coalesce(string_agg(to_jsonb(t)::text, ''|'' order by o), '''')) from public.obter_indicadores_producao(''2000-01-01'', ''2100-01-01'') with ordinality t(apontamento_id, data, periodo_id, periodo_nome, status, motivo_sem_producao, produto_id, produto_nome, maquina_id, maquina_nome, operacao_id, operacao_nome, funcionario_id, funcionario_nome, etapa_id, etapa_ordem, is_ultima_etapa, quantidade_produzida, quantidade_refugo, meta_periodo_vigente, duracao_periodo_horas_vigente, minutos_parados, custo_hora_operacao_vigente, custo_operacional_periodo_vigente, custo_unitario_referencia_periodo_vigente, produto_valor_unitario, etapa_maquinas_elegiveis, o))'),
  ('md5_sem_preco', '(select md5(coalesce(string_agg((to_jsonb(t) - ''produto_valor_unitario'')::text, ''|'' order by o), '''')) from public.obter_indicadores_producao(''2000-01-01'', ''2100-01-01'') with ordinality t(apontamento_id, data, periodo_id, periodo_nome, status, motivo_sem_producao, produto_id, produto_nome, maquina_id, maquina_nome, operacao_id, operacao_nome, funcionario_id, funcionario_nome, etapa_id, etapa_ordem, is_ultima_etapa, quantidade_produzida, quantidade_refugo, meta_periodo_vigente, duracao_periodo_horas_vigente, minutos_parados, custo_hora_operacao_vigente, custo_operacional_periodo_vigente, custo_unitario_referencia_periodo_vigente, produto_valor_unitario, etapa_maquinas_elegiveis, o))'),
  ('md5_conj',      '(select md5(coalesce(string_agg(to_jsonb(t)::text, ''|'' order by to_jsonb(t)::text), '''')) from public.obter_indicadores_producao(''2000-01-01'', ''2100-01-01'') t)'),
  ('md5_custos',    '(select md5(coalesce(string_agg(concat_ws('','', custo_hora_operacao_vigente, custo_operacional_periodo_vigente, custo_unitario_referencia_periodo_vigente), ''|'' order by apontamento_id), '''')) from public.obter_indicadores_producao(''2000-01-01'', ''2100-01-01''))'),
  ('linhas',        '(select count(*) from public.obter_indicadores_producao(''2000-01-01'', ''2100-01-01''))'),
  ('com_preco',     '(select count(produto_valor_unitario) from public.obter_indicadores_producao(''2000-01-01'', ''2100-01-01''))'),
  ('paradas_valor', '(select count(valor_atribuido_operacao) from public.obter_paradas_producao(''2000-01-01'', ''2100-01-01''))');
grant select on ind_expr to public;

create temp table ind_med (fase text, perfil text, nome text, valor text, primary key (fase, perfil, nome));
grant all on ind_med to public;
create or replace function pg_temp.medir(p_fase text) returns void language plpgsql as $f$
declare p text; e record;
begin
  foreach p in array array['admin', 'hist_fin', 'so_historico', 'so_financeiro', 'so_produtos', 'comum', 'sem_perm', 'inativo', 'anon'] loop
    for e in select * from ind_expr loop
      insert into ind_med values (p_fase, p, e.nome, pg_temp.valor_como(p, e.expr));
    end loop;
  end loop;
end $f$;
create or replace function pg_temp.v(p_fase text, p_perfil text, p_nome text) returns text language sql as $f$
  select valor from ind_med where fase = p_fase and perfil = p_perfil and nome = p_nome;
$f$;

select pg_temp.medir('antes');
select pg_temp.chk(pg_temp.v('antes', 'admin', 'linhas')::int > 0 and pg_temp.v('antes', 'admin', 'com_preco')::int > 0, 'antes: admin recebe linhas e preço');
select pg_temp.chk(pg_temp.v('antes', 'so_historico', 'com_preco')::int > 0, 'antes (prova): histórico SEM financeiro recebe produto_valor_unitario');

\ir _v15_aplicar.sql
select pg_temp.medir('v15');

-- (1) quem pode ver preço: idêntico
select pg_temp.chk(pg_temp.v('v15', p, 'md5_tudo') = pg_temp.v('antes', p, 'md5_tudo') and pg_temp.v('v15', p, 'md5_tudo') !~ '^ERRO',
  'V15: ' || p || ' recebe exatamente as mesmas linhas/números/ordem (md5 de todas as colunas)')
  from unnest(array['admin', 'hist_fin']) p;
select pg_temp.chk(pg_temp.v('v15', 'hist_fin', 'md5_conj') = pg_temp.v('v15', 'admin', 'md5_conj'), 'V15: histórico+financeiro = admin (mesmo conjunto de linhas; a função não tem ORDER BY)');
-- (2) histórico sem financeiro: mesmas linhas, preço NULL
select pg_temp.chk(pg_temp.v('v15', 'so_historico', 'com_preco') = '0', 'V15: histórico SEM financeiro recebe 0 linhas com produto_valor_unitario');
select pg_temp.chk(pg_temp.v('v15', 'so_historico', 'linhas') = pg_temp.v('antes', 'so_historico', 'linhas'), 'V15: histórico SEM financeiro recebe o mesmo número de linhas');
select pg_temp.chk(pg_temp.v('v15', 'so_historico', 'md5_sem_preco') = pg_temp.v('antes', 'so_historico', 'md5_sem_preco'),
  'V15: histórico SEM financeiro: todas as outras colunas idênticas, na mesma ordem');
-- (3) custos inalterados para todos que os recebiam
select pg_temp.chk(pg_temp.v('v15', p, 'md5_custos') = pg_temp.v('antes', p, 'md5_custos'), 'V15: custos inalterados para ' || p)
  from unnest(array['admin', 'hist_fin', 'so_historico']) p;
-- (4) recusas iguais (mesma mensagem) para quem não tem producao_real_historico
select pg_temp.chk(pg_temp.v('v15', p, 'linhas') = pg_temp.v('antes', p, 'linhas') and pg_temp.v('v15', p, 'linhas') like 'ERRO%',
  'V15: ' || p || ' continua recusado, mesma mensagem: ' || left(pg_temp.v('v15', p, 'linhas'), 90))
  from unnest(array['so_financeiro', 'so_produtos', 'comum', 'sem_perm', 'inativo', 'anon']) p;
select pg_temp.chk(pg_temp.valor_como('so_historico', '(select count(*) from public.obter_indicadores_producao__nucleo(''2000-01-01'', ''2100-01-01''))') like 'ERRO[42501]%',
  'V15: o núcleo obter_indicadores_producao__nucleo não é executável pelo navegador');
select pg_temp.chk(pg_temp.valor_como('admin', '(select count(*) from public.obter_indicadores_producao__nucleo(''2000-01-01'', ''2100-01-01''))') like 'ERRO[42501]%',
  'V15: núcleo recusado também ao admin pelo navegador (só o invólucro)');
select pg_temp.chk(not has_function_privilege('anon', 'public.obter_indicadores_producao(date,date,uuid,uuid,uuid,uuid,text)', 'execute')
  and has_function_privilege('authenticated', 'public.obter_indicadores_producao(date,date,uuid,uuid,uuid,uuid,text)', 'execute'),
  'V15: invólucro executável só por authenticated (anon sem EXECUTE)');
-- filtros e padrões continuam (mesma assinatura)
select pg_temp.chk(pg_temp.valor_como('admin', '(select count(*) from public.obter_indicadores_producao(''2000-01-01'', ''2100-01-01'', p_periodo_id => ''m1''))')
  = (select count(*)::text from apontamentos_producao where periodo_id = 'm1'), 'V15: parâmetro nomeado/padrões iguais (p_periodo_id)');
-- (5) paradas: valor atribuído (fração do preço) NULL para histórico sem financeiro; admin igual
select pg_temp.chk(pg_temp.v('v15', 'so_historico', 'paradas_valor') = '0' and pg_temp.v('v15', 'admin', 'paradas_valor') = pg_temp.v('antes', 'admin', 'paradas_valor'),
  'V15: obter_paradas_producao.valor_atribuido_operacao NULL p/ histórico sem financeiro; admin igual (' || pg_temp.v('antes', 'so_historico', 'paradas_valor') || ' antes)');

-- (6) reversão
\ir _v15_reverter.sql
select pg_temp.medir('rev');
select pg_temp.chk(pg_temp.v('rev', p, 'md5_tudo') = pg_temp.v('antes', p, 'md5_tudo'), 'reversão: ' || p || ' volta exatamente ao de hoje')
  from unnest(array['admin', 'hist_fin', 'so_historico']) p;
select pg_temp.chk(to_regprocedure('public.obter_indicadores_producao__nucleo(date,date,uuid,uuid,uuid,uuid,text)') is null, 'reversão: núcleo removido (nome original de volta)');

select 'IND|' || fase || '|' || perfil || '|' || nome || '|' || case when nome like 'md5%' then left(valor, 8) else left(valor, 120) end
  from ind_med order by fase, perfil, nome;
rollback;
