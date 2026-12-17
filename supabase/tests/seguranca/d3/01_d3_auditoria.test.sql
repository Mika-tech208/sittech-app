-- D3 (Fase 10) — auditoria das alterações de apontamento: estado de PROD hoje (fase A) × migration D3 (fase B) × reversão.
-- Banco: sittech_f10_aud_* = cópia de sittech_isolado (backup de PROD 01/12) + migrations de origin/main f10e322 + V15-4
-- (= catálogo de PROD) — e, na 2ª rodada, + R2 (compatibilidade). Tudo numa transação que termina em ROLLBACK.
-- Uso (WSL): bash executar.sh  (roda nos 2 bancos)
-- Perfis: 'comum' e 'comum2' = as 2 contas de operador do backup, com as MESMAS chaves dos 2 operadores de PROD; 'admin';
-- 'sem_perm'; sintéticos de uma chave (so_historico, so_apont, so_auditoria...). Papel `authenticated` com o JWT de cada
-- perfil (como o PostgREST faz); service_role com o JWT de serviço (rotas /api, cron). request.method/request.path são
-- definidos como o PostgREST define (prova HTTP real em 02_http_postgrest.sh).
-- Saída: só contagens, códigos de erro e md5 (sem nomes, quantidades ou preços).
-- Data de referência da escolha dos registros de teste (T-12, corrigido em 17/12/2026): a base é uma cópia CONGELADA de PROD,
-- então o "registro antigo" precisa ser escolhido por uma data fixa, não pela data real do computador (com current_date o
-- registro escolhido mudava a cada dia e, a partir de 17/12, caía num apontamento que o gatilho de máquina sem produção recusa
-- na fase A). Padrão = 11/12/2026, a data em que o teste foi escrito e aprovado. Outra data: psql -v d3_data_ref=AAAA-MM-DD.
-- Só a escolha do registro muda; nenhuma expectativa, regra, permissão ou critério de aprovação.
\if :{?d3_data_ref}
\else
\set d3_data_ref '2026-12-11'
\endif
begin;
\ir base/_v15_comum.sql

-- perfil sintético só com a chave `auditoria` (para provar a máscara de preço/custo na view)
insert into auth.users (id, email) values ('00000000-0000-4000-8000-0000000a0021', 'seg-so_auditoria@exemplo.invalid');
insert into usuarios (id, auth_user_id, nome, email, papel, ativo)
  values ('00000000-0000-4000-8000-0000000b0021', '00000000-0000-4000-8000-0000000a0021', 'Teste seg so_auditoria', 'seg-so_auditoria@exemplo.invalid', 'usuario', true);
insert into usuario_permissoes (usuario_id, permissao) values ('00000000-0000-4000-8000-0000000b0021', 'auditoria');
insert into perfis values ('so_auditoria', '00000000-0000-4000-8000-0000000a0021', '00000000-0000-4000-8000-0000000b0021', 'authenticated');

select pg_temp.chk((select chaves from perfil_chaves where perfil = 'comum') = '{ausencias_funcionarios,producao_real_apontamento,producao_real_apontamentos_realizados,producao_real_ocorrencias}'
               and (select chaves from perfil_chaves where perfil = 'comum2') = '{escala_fechamento,producao_real_apontamento,producao_real_apontamentos_realizados,producao_real_ocorrencias}',
  'pré: comum/comum2 têm EXATAMENTE as chaves dos 2 operadores de PROD');
select pg_temp.chk(not has_column_privilege('authenticated', 'public.produtos', 'valor_unitario', 'select')
               and has_table_privilege('authenticated', 'public.apontamentos_producao', 'update')
               and (select valor #>> '{}' from escala_parametros where chave = 'escala_fechamento_fisico_modo') = 'desligado',
  'pré: banco no estado de PROD (V15-4 aplicada, UPDATE direto aberto, fechamento físico desligado = modo manual)');
select 'R2_APLICADA|' || (to_regprocedure('public.pode_ver_custo_operacional()') is not null);

-- ===== dados de teste (lidos como superusuário; só ids) =====
create temp table alvo as select
  (select a.id from apontamentos_producao a join produtos p on p.id = a.produto_id and p.ativo
    where a.status = 'produzindo' and a.data <= :'d3_data_ref'::date - 20 and a.funcionario_id is not null
      and exists (select 1 from funcionarios f where f.id = a.funcionario_id)
    order by a.data desc, a.id limit 1) velho,
  (select a.id from apontamentos_producao a join produtos p on p.id = a.produto_id and p.ativo
    where a.status = 'produzindo' and a.data <= :'d3_data_ref'::date - 20 and a.funcionario_id is not null
    order by a.data desc, a.id offset 1 limit 1) velho2,
  (select a.id from apontamentos_producao a join produtos p on p.id = a.produto_id and p.ativo join maquinas m on m.id = a.maquina_id and m.ativo
     join funcionarios f on f.id = a.funcionario_id and f.ativo
    where a.data = date '2026-11-05' and a.status = 'produzindo' and a.etapa_id is not null order by a.id limit 1) regul,
  (select a.id from apontamentos_producao a
    where a.data = date '2026-11-05' and a.status = 'produzindo' order by a.id offset 1 limit 1) regul_exc,
  (select p.id from apontamento_paradas p order by p.id limit 1) parada,
  (select o.id from ocorrencias_maquina o order by o.id limit 1) ocorr,
  (select id from motivos_parada where ativo and vinculavel_ocorrencia order by id limit 1) motivo_oc;
grant select on alvo to public;
select pg_temp.chk((select velho is not null and velho2 is not null and regul is not null and regul_exc is not null and parada is not null and ocorr is not null from alvo),
  'pré: apontamento antigo (>= 20 dias), 2 apontamentos de 05/11 (data liberada), uma parada e uma ocorrência escolhidos');

create or replace function pg_temp.rota(p_metodo text, p_rota text) returns void language sql as $f$
  select set_config('request.method', coalesce(p_metodo, ''), true), set_config('request.path', coalesce(p_rota, ''), true);
$f$;

-- ===== sondas: o que cada perfil consegue fazer pela API (cada uma desfeita na hora) =====
create temp table sonda (fase text, perfil text, via text, valor text, primary key (fase, perfil, via));
grant all on sonda to public;
create or replace function pg_temp.sondar(p_fase text) returns void language plpgsql as $f$
declare p text; s record; a alvo; v_u uuid; v_res text;
begin
  select * into a from alvo;
  foreach p in array array['comum', 'comum2', 'admin', 'sem_perm', 'so_historico'] loop
    v_u := (select usuario_id from perfis where perfil = p);
    for s in select * from (values
      ('D1 PATCH direto: quantidade de apontamento antigo', 'PATCH', '/apontamentos_producao',
         format('update public.apontamentos_producao set quantidade_produzida = quantidade_produzida + 1 where id = %L', a.velho)),
      ('D2 PATCH direto: preço congelado (sem ler)', 'PATCH', '/apontamentos_producao',
         format('update public.apontamentos_producao set valor_unitario_produto_vigente = 1 where id = %L', a.velho)),
      ('D3 PATCH direto: mover de dia e trocar o autor', 'PATCH', '/apontamentos_producao',
         format('update public.apontamentos_producao set data = data - 1, criado_por = (select usuario_id from perfis where perfil = ''admin'') where id = %L', a.velho)),
      ('D4 POST direto: apontamento retroativo sem RPC (sem meta/validação, autor forjado)', 'POST', '/apontamentos_producao',
         format('insert into public.apontamentos_producao (status, produto_id, etapa_id, operacao_id, maquina_id, funcionario_id, periodo_id, data, hora_lancamento, quantidade_produzida, quantidade_refugo, periodo_inicio_vigente, periodo_fim_vigente, meta_periodo_vigente, custo_hora_operacao_vigente, idempotency_key, criado_por) select a.status, a.produto_id, a.etapa_id, a.operacao_id, a.maquina_id, a.funcionario_id, ''m1'', e.dia, a.hora_lancamento, 99999, 0, a.periodo_inicio_vigente, a.periodo_fim_vigente, a.meta_periodo_vigente, 0, gen_random_uuid(), (select usuario_id from perfis where perfil = ''admin'') from public.apontamentos_producao a, esc15 e where a.maquina_id = e.maq and a.produto_id = e.prod and a.status = ''produzindo'' order by a.data desc limit 1')),
      ('D5 DELETE direto de apontamento', 'DELETE', '/apontamentos_producao', format('delete from public.apontamentos_producao where id = %L', a.velho)),
      ('D6 POST direto: histórico forjado', 'POST', '/apontamento_producao_historico',
         format('insert into public.apontamento_producao_historico (apontamento_id, dados_anteriores, dados_novos, alterado_por, motivo) values (%L, ''{}'', ''{}'', %L, ''forjado'')', a.velho, v_u)),
      ('D7 PATCH registro_versoes (log)', 'PATCH', '/registro_versoes', 'update public.registro_versoes set op = op where tabela = ''apontamentos_producao'''),
      ('D8 DELETE registro_versoes (log)', 'DELETE', '/registro_versoes', 'delete from public.registro_versoes where tabela = ''apontamentos_producao'''),
      ('D9 PATCH histórico com motivo', 'PATCH', '/apontamento_producao_historico', 'update public.apontamento_producao_historico set motivo = motivo'),
      ('D10 DELETE histórico com motivo', 'DELETE', '/apontamento_producao_historico', 'delete from public.apontamento_producao_historico'),
      ('D11 DELETE trilha da regularização', 'DELETE', '/apontamento_regularizacao_historica', 'delete from public.apontamento_regularizacao_historica'),
      ('D12 marcador de regularização + PATCH direto (só por SQL; o PostgREST não expõe set_config)', 'PATCH', '/apontamentos_producao',
         format('update public.apontamentos_producao set quantidade_refugo = quantidade_refugo where id = %L and set_config(''app.regularizacao_historica'', ''on:'' || txid_current(), true) is not null', a.velho)),
      ('D13 POST direto: parada forjada em apontamento antigo', 'POST', '/apontamento_paradas',
         format('insert into public.apontamento_paradas (apontamento_id, motivo_id, minutos, descricao, criado_por) values (%L, %L, 5, ''forjada'', %L)', a.velho, (select id from motivos_parada where ativo order by id limit 1), v_u)),
      ('D14 PATCH direto: minutos de parada', 'PATCH', '/apontamento_paradas', format('update public.apontamento_paradas set descricao = coalesce(descricao, '''') || '' '' where id = %L', a.parada)),
      ('D15 DELETE direto de parada', 'DELETE', '/apontamento_paradas', format('delete from public.apontamento_paradas where id = %L', a.parada)),
      ('D16 PATCH direto: ocorrência de máquina', 'PATCH', '/ocorrencias_maquina', format('update public.ocorrencias_maquina set descricao = descricao || '' '' where id = %L', a.ocorr)),
      ('D17 DELETE direto de ocorrência', 'DELETE', '/ocorrencias_maquina', format('delete from public.ocorrencias_maquina where id = %L', a.ocorr)),
      ('D18 RPC interna vincular_ocorrencias (chamada direta)', 'POST', '/rpc/vincular_ocorrencias_encerradas_ao_apontamento',
         format('select public.vincular_ocorrencias_encerradas_ao_apontamento(%L)', a.velho))
    ) t(via, metodo, rota, sql) loop
      perform pg_temp.rota(s.metodo, s.rota);
      v_res := pg_temp.exec_como(p, s.sql, true);
      perform pg_temp.rota(null, null);
      insert into sonda values (p_fase, p, s.via, left(regexp_replace(v_res, '\s+', ' ', 'g'), 90));
    end loop;
    insert into sonda values (p_fase, p, 'L1 lê registro_versoes (linhas)', pg_temp.valor_como(p, '(select count(*) from public.registro_versoes)', true));
    insert into sonda values (p_fase, p, 'L2 lê histórico com motivo (linhas)', pg_temp.valor_como(p, '(select count(*) from public.apontamento_producao_historico)', true));
    insert into sonda values (p_fase, p, 'L3 lê auditoria_apontamentos (linhas)', pg_temp.valor_como(p, '(select count(*) from public.auditoria_apontamentos)', true));
    insert into sonda values (p_fase, p, 'L4 lê paradas (linhas)', pg_temp.valor_como(p, '(select count(*) from public.apontamento_paradas)', true));
    insert into sonda values (p_fase, p, 'L5 lê ocorrências (linhas)', pg_temp.valor_como(p, '(select count(*) from public.ocorrencias_maquina)', true));
    perform pg_temp.como_teste();
    insert into sonda values (p_fase, p, 'T1 TRUNCATE registro_versoes', (select pg_temp.exec_como(p, 'truncate public.registro_versoes', true)));
  end loop;
end $f$;
create or replace function pg_temp.so(p_fase text, p_perfil text, p_via text) returns text language sql as $f$
  select valor from sonda where fase = p_fase and perfil = p_perfil and via like p_via || ' %';
$f$;

-- ===== fluxos legítimos (telas, RPCs, serviços internos), gravados e conferidos =====
create temp table fluxo (fase text, rotulo text, perfil text, retorno text, primary key (fase, rotulo));
grant all on fluxo to public;
create or replace function pg_temp.fl(p_fase text, p_rotulo text, p_perfil text, p_metodo text, p_rota text, p_expr text) returns text language plpgsql as $f$
declare v text;
begin
  perform pg_temp.rota(p_metodo, p_rota);
  v := pg_temp.valor_como(p_perfil, p_expr, false);
  perform pg_temp.rota(null, null);
  insert into fluxo values (p_fase, p_rotulo, p_perfil, v);
  return v;
end $f$;
-- md5 sem os ids gerados na hora (gen_random_uuid difere entre as fases)
create or replace function pg_temp.sem_id(j jsonb) returns text language sql immutable as $f$ select regexp_replace(j::text, '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}', '', 'g') $f$;
create or replace function pg_temp.fluxos(p_fase text) returns void language plpgsql as $f$
declare a alvo; v text; r record; e record; v_exc text; v_func uuid := '00000000-0000-4000-8000-0000000d3f01'; v_ap uuid; v_plano jsonb;
begin
  select * into a from alvo; select * into e from esc15;
  -- motivo da exclusão: fase A = assinatura de hoje (sem motivo); fase B = assinatura nova (a tela manda o motivo)
  v_exc := case when p_fase = 'A' then '' else ', ''d3 teste: exclusão''' end;
  -- F1 operador corrige apontamento antigo (>= 20 dias) pela tela (RPC editar, com motivo) — dia anterior continua editável
  select * into r from apontamentos_producao where id = a.velho;
  perform pg_temp.fl(p_fase, 'F1 operador edita apontamento de 20+ dias pela RPC', 'comum2', 'POST', '/rpc/editar_apontamento_producao',
    format('(select ''ok|'' || x.id from public.editar_apontamento_producao(%L,%L,%L,%s,%s,''d3 teste: correção antiga'') x)',
      r.id, r.produto_id, r.funcionario_id, r.quantidade_produzida + 1, r.quantidade_refugo));
  -- F2 operador lança retroativo com parada manual (tela "Outro período")
  perform pg_temp.fl(p_fase, 'F2 operador lança retroativo com parada (RPC)', 'comum', 'POST', '/rpc/registrar_apontamento_producao_retroativo',
    format('(select ''ok|'' || x.id from public.registrar_apontamento_producao_retroativo(%L,%L,%L,10,0,%L,%L,''m1'',''d3 retro'',%L::jsonb) x)',
      e.maq, e.prod, e.func, '00000000-0000-4000-8000-0000000d3001', e.dia,
      jsonb_build_array(jsonb_build_object('motivo_id', e.motivo, 'minutos', 5, 'descricao', 'd3 parada'))));
  -- F3 operador tenta regularizar (recusado nas duas fases) e F4 admin regulariza 05/11 (data liberada)
  select * into r from apontamentos_producao where id = a.regul;
  perform pg_temp.fl(p_fase, 'F3 operador tenta regularizar 05/11', 'comum2', 'POST', '/rpc/regularizar_apontamento_historico',
    format('(select ''ok|'' || (x ->> ''acao'') from public.regularizar_apontamento_historico(%L,%L,%L,%L,%L,%s,%s,%L,%L,false) x)',
      r.data, r.periodo_id, r.maquina_id, r.funcionario_id, r.produto_id, r.quantidade_produzida, r.quantidade_refugo, r.etapa_id, r.id));
  perform pg_temp.fl(p_fase, 'F4 admin regulariza 05/11 (data liberada)', 'admin', 'POST', '/rpc/regularizar_apontamento_historico',
    format('(select ''ok|'' || (x ->> ''acao'') from public.regularizar_apontamento_historico(%L,%L,%L,%L,%L,%s,%s,%L,%L,false) x)',
      r.data, r.periodo_id, r.maquina_id, r.funcionario_id, r.produto_id, r.quantidade_produzida + 1, r.quantidade_refugo, r.etapa_id, r.id));
  perform pg_temp.fl(p_fase, 'F4b admin exclui na regularização de 05/11', 'admin', 'POST', '/rpc/regularizar_excluir_apontamento_historico',
    format('(select ''ok|'' || (x ->> ''acao'') from public.regularizar_excluir_apontamento_historico(%L) x)', a.regul_exc));
  -- F5 admin corrige apontamento antigo com REABERTURA válida (janela simulada: o REABRIR exige fechamento físico ativo)
  set local session_replication_role = replica;
  insert into escala_fechamento_aberturas (semana_inicio, data, periodo_id, aberto_por, dispositivo, valido_ate)
    select date_trunc('week', x.data)::date, x.data, x.periodo_id, (select usuario_id from perfis where perfil = 'admin'), 'reabertura', now() + interval '60 minutes'
      from apontamentos_producao x where x.id = a.velho2;
  set local session_replication_role = origin;
  select * into r from apontamentos_producao where id = a.velho2;
  perform pg_temp.fl(p_fase, 'F5 admin edita com reabertura válida', 'admin', 'POST', '/rpc/editar_apontamento_producao',
    format('(select ''ok|'' || x.id from public.editar_apontamento_producao(%L,%L,%L,%s,%s,''d3 teste: com reabertura'') x)',
      r.id, r.produto_id, r.funcionario_id, r.quantidade_produzida + 1, r.quantidade_refugo));
  -- F6 admin exclui o retroativo do F2 (tela Realizados; fase B com motivo)
  perform pg_temp.fl(p_fase, 'F6 admin exclui pela RPC', 'admin', 'POST', '/rpc/excluir_apontamento_producao',
    format('(select ''ok|'' || coalesce(public.excluir_apontamento_producao(%L%s)::text, ''void''))',
      (select id from apontamentos_producao where idempotency_key = '00000000-0000-4000-8000-0000000d3001'), v_exc));
  -- F7 perfil com a chave Histórico (não-admin) exclui apontamento antigo
  perform pg_temp.fl(p_fase, 'F7 perfil Histórico exclui apontamento antigo', 'so_historico', 'POST', '/rpc/excluir_apontamento_producao',
    format('(select ''ok|'' || coalesce(public.excluir_apontamento_producao(%L%s)::text, ''void''))', a.velho, v_exc));
  -- F8 operador (sem Histórico) tenta excluir: recusado nas duas fases com a MESMA mensagem
  perform pg_temp.fl(p_fase, 'F8 operador tenta excluir', 'comum', 'POST', '/rpc/excluir_apontamento_producao',
    format('(select ''ok|'' || coalesce(public.excluir_apontamento_producao(%L%s)::text, ''void''))', a.velho2, v_exc));
  -- F9 ocorrência: operador abre e encerra (paradas gravadas pelo encerramento)
  v := pg_temp.fl(p_fase, 'F9a operador abre ocorrência', 'comum', 'POST', '/rpc/abrir_ocorrencia_maquina',
    format('(select ''ok|'' || x.id from public.abrir_ocorrencia_maquina(%L,%L,%L,%L,''d3 ocorrência'') x)', e.maq, e.prod, e.func, a.motivo_oc));
  perform pg_temp.fl(p_fase, 'F9b operador encerra ocorrência', 'comum', 'POST', '/rpc/encerrar_ocorrencia_maquina',
    format('(select ''ok|'' || x.id from public.encerrar_ocorrencia_maquina(%L,''d3 solução'') x)', nullif(split_part(v, '|', 2), '')));
  -- F10 perfil SEM a chave Ocorrências tenta encerrar uma ocorrência aberta (diferença documentada: hoje passa "vazio")
  v := pg_temp.fl(p_fase, 'F10a admin abre ocorrência', 'admin', 'POST', '/rpc/abrir_ocorrencia_maquina',
    format('(select ''ok|'' || x.id from public.abrir_ocorrencia_maquina(%L,%L,%L,%L,''d3 ocorrência 2'') x)', e.maq, e.prod, e.func, a.motivo_oc));
  perform pg_temp.fl(p_fase, 'F10b perfil só Apontamento tenta encerrar', 'so_apont', 'POST', '/rpc/encerrar_ocorrencia_maquina',
    format('(select ''ok|'' || coalesce(x.id::text, ''<nulo>'') || ''|encerrada='' || (x.encerrada_em is not null) from public.encerrar_ocorrencia_maquina(%L,''d3 solução'') x)', nullif(split_part(v, '|', 2), '')));
  -- F11 unificação de funcionário (admin; "excluir funcionário" hoje = desativar ou unificar): move apontamentos, grava histórico
  insert into funcionarios (id, nome, operacao_id, salario_base, ativo) values
    (v_func, 'Teste D3 unificação A', (select operacao_id from funcionarios where id = e.func), 0, true),
    ('00000000-0000-4000-8000-0000000d3f02', 'Teste D3 unificação B', (select operacao_id from funcionarios where id = e.func), 0, true);
  insert into apontamentos_producao (status, produto_id, etapa_id, operacao_id, maquina_id, funcionario_id, periodo_id, data, hora_lancamento, quantidade_produzida, quantidade_refugo,
                                     periodo_inicio_vigente, periodo_fim_vigente, meta_periodo_vigente, custo_hora_operacao_vigente, idempotency_key, criado_por)
    select x.status, x.produto_id, x.etapa_id, x.operacao_id, x.maquina_id, v_func, 'm2', e.dia, x.hora_lancamento, 7, 0, x.periodo_inicio_vigente, x.periodo_fim_vigente,
           x.meta_periodo_vigente, x.custo_hora_operacao_vigente, '00000000-0000-4000-8000-0000000d3002', x.criado_por
      from apontamentos_producao x where x.maquina_id = e.maq and x.produto_id = e.prod and x.status = 'produzindo' order by x.data desc limit 1
    returning id into v_ap;
  perform pg_temp.claims_de('admin');
  v_plano := public.funcionario_exclusao_simular(v_func, '00000000-0000-4000-8000-0000000d3f02', '{}'::jsonb);
  perform pg_temp.como_teste();
  insert into fluxo values (p_fase, 'F11a simulação da unificação (pode executar)', 'admin', 'ok|' || coalesce(v_plano ->> 'pode_executar', '?') || '|' || coalesce(v_plano ->> 'bloqueios', '') || coalesce(v_plano ->> 'pendencias', ''));
  perform pg_temp.fl(p_fase, 'F11 admin unifica funcionário', 'admin', 'POST', '/rpc/funcionario_exclusao_executar',
    format('(select ''ok|'' || (x ->> ''ok'') || ''|'' || (x ->> ''modo'') from public.funcionario_exclusao_executar(%L, %L, ''{}''::jsonb, %L) x)', v_func, '00000000-0000-4000-8000-0000000d3f02', v_plano ->> 'assinatura'));
  -- F12 fechamento do apontamento simplificado (modo desligado em PROD): mesma recusa nas duas fases
  perform pg_temp.fl(p_fase, 'F12 fechamento simplificado (flag desligada em PROD)', 'comum2', 'POST', '/rpc/registrar_apontamentos_fechamento',
    format('(select ''ok|'' || x::text from public.registrar_apontamentos_fechamento(%L, ''m1'', ''[]''::jsonb) x)', e.dia));
  -- F13 serviços internos com service_role (motor da Escala, fechamento, WIP, cron): md5 do que recebem
  perform pg_temp.fl(p_fase, 'F13a service_role: escala_sombra_apontamentos', 'service_role', 'POST', '/rpc/escala_sombra_apontamentos',
    format('(select md5(coalesce(string_agg(pg_temp.sem_id(to_jsonb(t)), ''|'' order by pg_temp.sem_id(to_jsonb(t))), '''')) from public.escala_sombra_apontamentos(%L) t)', e.dia));
  perform pg_temp.fl(p_fase, 'F13b service_role: escala_fechamento_paradas', 'service_role', 'POST', '/rpc/escala_fechamento_paradas',
    format('(select md5(coalesce(string_agg(pg_temp.sem_id(to_jsonb(t)), ''|'' order by pg_temp.sem_id(to_jsonb(t))), '''')) from public.escala_fechamento_paradas(%L, %L) t)', (select x.data from apontamentos_producao x join apontamento_paradas p on p.apontamento_id = x.id order by x.data desc limit 1), (select x.periodo_id from apontamentos_producao x join apontamento_paradas p on p.apontamento_id = x.id order by x.data desc limit 1)));
  perform pg_temp.fl(p_fase, 'F13c service_role: wip_producao_boas', 'service_role', 'POST', '/rpc/wip_producao_boas',
    format('(select md5(coalesce(string_agg(pg_temp.sem_id(to_jsonb(t)), ''|'' order by pg_temp.sem_id(to_jsonb(t))), '''')) from public.wip_producao_boas(%L::uuid[], current_date - 30) t)', (select array_agg(distinct produto_id) from apontamentos_producao where data >= current_date - 30)));
  perform pg_temp.fl(p_fase, 'F13d service_role: escala_apontamento_em (lê o histórico)', 'service_role', 'POST', '/rpc/escala_apontamento_em',
    format('(select md5(coalesce(pg_temp.sem_id(to_jsonb(t)), '''')) from public.escala_apontamento_em(%L, now()) t)', a.velho2));
  perform pg_temp.fl(p_fase, 'F13e service_role (cron): fechar_atrasos_vencidos', 'service_role', 'POST', '/rpc/fechar_atrasos_vencidos',
    '(select md5(coalesce(pg_temp.sem_id(to_jsonb(t)), '''')) from public.fechar_atrasos_vencidos() t)');
  perform pg_temp.fl(p_fase, 'F13f admin: obter_paradas_producao (tela Paradas)', 'admin', 'POST', '/rpc/obter_paradas_producao',
    '(select md5(coalesce(string_agg(pg_temp.sem_id(to_jsonb(t)), ''|'' order by pg_temp.sem_id(to_jsonb(t))), '''')) from public.obter_paradas_producao(current_date - 60, current_date) t)');
  perform pg_temp.fl(p_fase, 'F13g admin: obter_indicadores_producao (Indicadores/Economia)', 'admin', 'POST', '/rpc/obter_indicadores_producao',
    '(select md5(coalesce(string_agg(pg_temp.sem_id(to_jsonb(t)), ''|'' order by pg_temp.sem_id(to_jsonb(t))), '''')) from public.obter_indicadores_producao(current_date - 60, current_date) t)');
end $f$;

create or replace function pg_temp.impressao() returns table (item text) language sql as $f$
  select 'FUN|' || p.oid::regprocedure::text || '|' || p.prosecdef || '|' || md5(pg_get_functiondef(p.oid)) || '|' || coalesce((select string_agg(x::text, ',' order by x::text) from unnest(p.proacl) x), '')
    from pg_proc p where p.pronamespace = 'public'::regnamespace
  union all
  select 'ACL|' || c.relname || '|' || coalesce((select string_agg(x::text, ',' order by x::text) from unnest(c.relacl) x), '') || '|rls=' || c.relrowsecurity
    from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind in ('r','v','m')
  union all
  select 'ATTACL|' || c.relname || '|' || a.attname || '|' || coalesce((select string_agg(x::text, ',' order by x::text) from unnest(a.attacl) x), '') || '|' || format_type(a.atttypid, a.atttypmod) || '|' || coalesce(pg_get_expr(d.adbin, d.adrelid), '')
    from pg_class c join pg_attribute a on a.attrelid = c.oid and a.attnum > 0 and not a.attisdropped
    left join pg_attrdef d on d.adrelid = c.oid and d.adnum = a.attnum
   where c.relnamespace = 'public'::regnamespace and c.relkind in ('r','v')
     and not (c.relname in ('registro_versoes','apontamento_producao_historico','apontamento_regularizacao_historica') and a.attname in ('txid','origem','ator_papel','ator_chaves','autorizacao','apontamento_ref'))
  union all
  select 'TRG|' || tgrelid::regclass::text || '|' || tgname || '|' || md5(pg_get_triggerdef(oid)) || '|' || tgenabled::text from pg_trigger where not tgisinternal and tgrelid::regclass::text not like 'pg_%'
  union all
  select 'POL|' || polrelid::regclass::text || '|' || polname || '|' || polcmd::text || '|' || array_to_string(polroles::regrole[], ',') || '|' || md5(coalesce(pg_get_expr(polqual, polrelid), '') || coalesce(pg_get_expr(polwithcheck, polrelid), '')) from pg_policy
  union all
  select 'CON|' || conrelid::regclass::text || '|' || conname || '|' || md5(pg_get_constraintdef(oid)) from pg_constraint where connamespace = 'public'::regnamespace
  union all
  select 'IDX|' || indexrelid::regclass::text from pg_index i join pg_class c on c.oid = i.indrelid where c.relnamespace = 'public'::regnamespace;
$f$;

create temp table cen (rotulo text primary key, perfil text, retorno text, id uuid);
grant all on cen to public;
create or replace function pg_temp.cen_rpc(p_rotulo text, p_perfil text, p_expr text) returns void language plpgsql as $f$
declare v text;
begin
  v := pg_temp.valor_como(p_perfil, p_expr, false);
  insert into cen values (p_rotulo, p_perfil, v, case when v !~ '^ERRO' and split_part(v, '|', 2) ~ '^[0-9a-f-]{36}$' then split_part(v, '|', 2)::uuid end);
end $f$;
create or replace function pg_temp.rotular(j text) returns text language plpgsql as $f$
declare r record;
begin
  for r in select rotulo, id from cen where id is not null loop j := replace(j, r.id::text, '<' || split_part(r.rotulo, ' ', 1) || '>'); end loop;
  return j;
end $f$;

-- ===================== FASE A: PROD hoje =====================
select pg_temp.sondar('A');
create temp table imp_a as select item from pg_temp.impressao();
savepoint a0; select pg_temp.fluxos('A');
select coalesce(jsonb_agg(to_jsonb(f)), '[]')::text as fluxo_a from fluxo f where fase = 'A' \gset
rollback to savepoint a0;
insert into fluxo select * from jsonb_populate_recordset(null::fluxo, (:'fluxo_a')::jsonb);
savepoint a1; \set op comum
\ir base/_cenario_operador.sql
\set capA_comum :cap
rollback to savepoint a1;
savepoint a2; \set op comum2
\ir base/_cenario_operador.sql
\set capA_comum2 :cap
rollback to savepoint a2;

-- ===================== FASE B: migration D3 =====================
\i :migracao
select pg_temp.sondar('B');
savepoint b0; select pg_temp.fluxos('B');
select coalesce(jsonb_agg(to_jsonb(f)), '[]')::text as fluxo_b from fluxo f where fase = 'B' \gset
-- conteúdo da auditoria nos fluxos (lida com o JWT do admin, como a tela faria)
select pg_temp.claims_de('admin');
create temp table aud as select * from auditoria_apontamentos where quando >= now();
select pg_temp.claims_de('so_auditoria');
create temp table aud_so as select * from auditoria_apontamentos where quando >= now();
select pg_temp.como_teste();
select 'AUD|' || tipo || '|' || tabela || '|' || coalesce(origem, '-') || '|papel=' || coalesce(papel, '-') || '|motivo=' || (motivo is not null) || '|aut=' || coalesce(split_part(autorizacao, ':', 1), '-')
       || '|periodo=' || (periodo_id is not null) || '|' || count(*)
  from aud group by tipo, tabela, origem, papel, motivo is not null, split_part(autorizacao, ':', 1), periodo_id is not null order by 1;
select pg_temp.chk(exists (select 1 from aud where tabela = 'apontamentos_producao' and tipo = 'ALTERACAO' and origem = 'RPC:editar_apontamento_producao'
                             and papel = 'usuario' and motivo = 'd3 teste: correção antiga' and idade_dias >= 20 and 'producao_real_apontamento' = any (chaves)
                             and antes is not null and depois is not null and periodo_id is not null and data_apontamento is not null and usuario_id = (select usuario_id from perfis where perfil = 'comum2')),
  'D3: edição antiga do operador aparece com autor, papel, chaves, data/período, antes/depois, motivo, origem e idade');
select pg_temp.chk(exists (select 1 from aud where tipo = 'ALTERACAO' and origem = 'REGULARIZACAO_HISTORICA' and autorizacao = 'REGULARIZACAO_DATA_LIBERADA:2026-11-05' and motivo is not null)
               and exists (select 1 from aud where tipo = 'EXCLUSAO' and tabela = 'apontamentos_producao' and origem = 'REGULARIZACAO_HISTORICA' and autorizacao = 'REGULARIZACAO_DATA_LIBERADA:2026-11-05' and motivo is not null),
  'D3: regularização (alteração e exclusão) aparece como REGULARIZACAO_HISTORICA, com a data liberada e motivo');
select pg_temp.chk(exists (select 1 from aud where registro = (select velho2 from alvo)::text and autorizacao like 'REABERTURA:%' and motivo = 'd3 teste: com reabertura'),
  'D3: correção dentro de reabertura válida registra a reabertura como autorização');
select pg_temp.chk(exists (select 1 from aud where tipo = 'INCLUSAO' and origem = 'RPC:registrar_apontamento_producao_retroativo' and tabela = 'apontamentos_producao')
               and exists (select 1 from aud where tipo = 'INCLUSAO' and tabela = 'apontamento_paradas' and origem = 'RPC:registrar_apontamento_producao_retroativo' and data_apontamento is not null and periodo_id = 'm1'),
  'D3: inclusão retroativa e sua parada aparecem com origem, data e período');
select pg_temp.chk(exists (select 1 from aud where tipo = 'EXCLUSAO' and tabela = 'apontamentos_producao' and origem = 'RPC:excluir_apontamento_producao' and motivo = 'd3 teste: exclusão' and papel = 'admin')
               and exists (select 1 from aud where tipo = 'EXCLUSAO' and tabela = 'apontamentos_producao' and origem = 'RPC:excluir_apontamento_producao' and motivo = 'd3 teste: exclusão' and papel = 'usuario' and registro = (select velho from alvo)::text)
               and exists (select 1 from aud where tipo = 'EXCLUSAO' and tabela = 'apontamento_paradas' and origem = 'RPC:excluir_apontamento_producao' and data_apontamento is not null),
  'D3: exclusões pela RPC (admin e perfil Histórico) aparecem com o MOTIVO; as paradas apagadas em cascata também');
select pg_temp.chk(exists (select 1 from aud where tabela = 'apontamento_paradas' and tipo = 'INCLUSAO' and origem = 'RPC:encerrar_ocorrencia_maquina' and usuario_id = (select usuario_id from perfis where perfil = 'comum'))
                or not exists (select 1 from apontamentos_producao ap, esc15 e where ap.maquina_id = e.maq and ap.data = (now() at time zone 'America/Sao_Paulo')::date),
  'D3: paradas criadas pelo encerramento da ocorrência aparecem (quando há apontamento no período da ocorrência)');
select pg_temp.chk(exists (select 1 from aud where tabela = 'apontamentos_producao' and tipo = 'ALTERACAO' and origem = 'RPC:funcionario_exclusao_executar' and papel = 'admin'
                             and motivo like 'Unificação de funcionário:%' and campos_alterados @> array['funcionario_id']),
  'D3: unificação de funcionário aparece como ALTERACAO com o motivo gravado pela própria função');
select pg_temp.chk((select count(*) from registro_versoes where txid is null and registrado_em >= now()) = 0,
  'D3: toda versão nova tem txid (liga ao motivo gravado na mesma transação)');
select pg_temp.chk(exists (select 1 from aud where antes ? 'valor_unitario_produto_vigente' or depois ? 'valor_unitario_produto_vigente')
               and exists (select 1 from aud where antes ? 'custo_hora_operacao_vigente' or depois ? 'custo_hora_operacao_vigente')
               and (select count(*) from aud_so) = (select count(*) from aud)
               and not exists (select 1 from aud_so where antes ?| array['valor_unitario_produto_vigente','custo_hora_operacao_vigente','custo_operacional_periodo_vigente','custo_unitario_referencia_periodo_vigente']
                                                     or depois ?| array['valor_unitario_produto_vigente','custo_hora_operacao_vigente','custo_operacional_periodo_vigente','custo_unitario_referencia_periodo_vigente']),
  'D3: view — admin vê preço e custo congelados; chave `auditoria` sem Financeiro/Produtos vê as MESMAS linhas sem preço e sem custo');
-- exclusão sem motivo (chamada da tela antiga) e com motivo em branco: recusadas com a mensagem nova
select pg_temp.chk(pg_temp.valor_como('admin', format('(select public.excluir_apontamento_producao(%L)::text)', (select velho2 from alvo)), true) like 'ERRO[P0001]: MOTIVO_EXCLUSAO_OBRIGATORIO%'
               and pg_temp.valor_como('admin', format('(select public.excluir_apontamento_producao(%L, ''   '')::text)', (select velho2 from alvo)), true) like 'ERRO[P0001]: MOTIVO_EXCLUSAO_OBRIGATORIO%'
               and pg_temp.valor_como('comum', format('(select public.excluir_apontamento_producao(%L)::text)', (select velho2 from alvo)), true) like 'ERRO[P0001]: Usuário não tem permissão para excluir apontamentos%',
  'D3: exclusão sem motivo ou com motivo em branco recusada (MOTIVO_EXCLUSAO_OBRIGATORIO); sem permissão: a MESMA mensagem de hoje, antes da do motivo');
rollback to savepoint b0;
insert into fluxo select * from jsonb_populate_recordset(null::fluxo, (:'fluxo_b')::jsonb);
savepoint b1; \set op comum
\ir base/_cenario_operador.sql
\set capB_comum :cap
rollback to savepoint b1;
savepoint b2; \set op comum2
\ir base/_cenario_operador.sql
\set capB_comum2 :cap
rollback to savepoint b2;

-- ===================== relatório (só códigos/contagens) =====================
select 'SONDA|' || perfil || '|' || via || '|A=' || max(valor) filter (where fase = 'A') || '|B=' || coalesce(max(valor) filter (where fase = 'B'), '-') from sonda group by perfil, via order by perfil, via;
select 'FLUXO|' || rotulo || '|' || perfil || '|A=' || left(regexp_replace(max(retorno) filter (where fase = 'A'), '[0-9a-f-]{36}', '<id>', 'g'), 110)
       || '|B=' || left(regexp_replace(max(retorno) filter (where fase = 'B'), '[0-9a-f-]{36}', '<id>', 'g'), 110) from fluxo group by rotulo, perfil order by 1;
select 'RET|' || x.p || '|' || ((x.b)::jsonb -> 'retornos')::text from (values ('comum', :'capB_comum'), ('comum2', :'capB_comum2')) x(p, b);
select 'RASTRO|' || x.p || '|A=' || ((x.a)::jsonb -> 'rastro')::text || '|B=' || ((x.b)::jsonb -> 'rastro')::text
  from (values ('comum', :'capA_comum', :'capB_comum'), ('comum2', :'capA_comum2', :'capB_comum2')) x(p, a, b);
select 'DIFKEY|' || x.p || '|' || k.key from (values ('comum', :'capA_comum', :'capB_comum'), ('comum2', :'capA_comum2', :'capB_comum2')) x(p, a, b), jsonb_each((x.a)::jsonb) k
 where k.value is distinct from ((x.b)::jsonb -> k.key);

-- (1) trabalho dos operadores: gravações e leituras idênticas (só muda a contagem de versões em "rastro": as paradas
--     passam a ser versionadas — diferença esperada)
select pg_temp.chk((:'capA_comum')::jsonb - 'rastro' = (:'capB_comum')::jsonb - 'rastro', 'operador B (Ausências): 13 fluxos das telas — gravações (todas as colunas) e leituras IDÊNTICAS antes × D3');
select pg_temp.chk((:'capA_comum2')::jsonb - 'rastro' = (:'capB_comum2')::jsonb - 'rastro', 'operador A (Fechamento): 13 fluxos das telas — gravações (todas as colunas) e leituras IDÊNTICAS antes × D3');
select pg_temp.chk(not exists (select 1 from jsonb_each_text((:'capB_comum')::jsonb -> 'retornos') where value <> 'ok' and key not in ('A3', 'A4'))
               and ((:'capA_comum')::jsonb -> 'retornos') = ((:'capB_comum')::jsonb -> 'retornos'),
  'operador B: S1–S9 (inclui encerrar ocorrência), A1, A2 aceitos com a D3; A3/A4 com a MESMA resposta da fase A (relógio)');
select pg_temp.chk(not exists (select 1 from jsonb_each_text((:'capB_comum2')::jsonb -> 'retornos') where key like 'S%' and value <> 'ok'), 'operador A: os 9 fluxos de apontamento/ocorrência aceitos com a D3');
select pg_temp.chk(((:'capB_comum')::jsonb -> 'rastro' ->> 'registro_versoes')::int > ((:'capA_comum')::jsonb -> 'rastro' ->> 'registro_versoes')::int
               and ((:'capB_comum')::jsonb -> 'rastro') - 'registro_versoes' = ((:'capA_comum')::jsonb -> 'rastro') - 'registro_versoes',
  'rastro: só registro_versoes cresce (versões das paradas); as outras trilhas têm a mesma contagem');
-- (2) fluxos legítimos: mesmo resultado antes × D3, exceto F10b (diferença documentada)
select pg_temp.chk(not exists (select 1 from fluxo a join fluxo b on b.rotulo = a.rotulo and b.fase = 'B' where a.fase = 'A' and a.rotulo <> 'F10b perfil só Apontamento tenta encerrar'
                    and regexp_replace(a.retorno, '[0-9a-f-]{36}', '', 'g') is distinct from regexp_replace(b.retorno, '[0-9a-f-]{36}', '', 'g'))
               and (select count(*) from fluxo where fase = 'A') = (select count(*) from fluxo where fase = 'B'),
  'F1–F13 (editar antigo, retroativo, regularizar/excluir na regularização, reabertura, excluir admin/Histórico, ocorrência, exclusão de funcionário, fechamento, serviços internos): resultado IDÊNTICO antes × D3');
select pg_temp.chk((select retorno from fluxo where fase = 'B' and rotulo like 'F4 %') = 'ok|ALTERADO' and (select retorno from fluxo where fase = 'B' and rotulo like 'F4b %') = 'ok|EXCLUIDO'
               and (select retorno from fluxo where fase = 'B' and rotulo like 'F3 %') like 'ERRO[P0001]: REGULARIZACAO_SEM_PERMISSAO%',
  'regularização: admin continua regularizando e excluindo em 05/11; operador continua recusado');
select pg_temp.chk((select retorno from fluxo where fase = 'B' and rotulo like 'F1 %') like 'ok|%' and (select retorno from fluxo where fase = 'B' and rotulo like 'F6 %') = 'ok|'
               and (select retorno from fluxo where fase = 'B' and rotulo like 'F7 %') = 'ok|' and (select retorno from fluxo where fase = 'B' and rotulo like 'F11 %') = 'ok|true|unificacao'
               and (select retorno from fluxo where fase = 'B' and rotulo like 'F9b %') like 'ok|%',
  'D3: edição de 20+ dias, exclusões (admin e Histórico), encerrar ocorrência e exclusão de funcionário continuam funcionando');
select pg_temp.chk((select retorno from fluxo where fase = 'B' and rotulo like 'F10b %') like 'ERRO[42501]: AUTZ_SEM_PERMISSAO%',
  'D3: perfil sem a chave Ocorrências não encerra ocorrência (hoje a chamada "passa" sem gravar nada: ' || (select left(regexp_replace(retorno, '[0-9a-f-]{36}', '<id>', 'g'), 60) from fluxo where fase = 'A' and rotulo like 'F10b %') || ')');
-- (3) vias diretas
select pg_temp.chk(pg_temp.so('A', p, v) like 'ok:1%', 'HOJE: ' || p || ' consegue pela API direta: ' || v)
  from unnest(array['comum', 'comum2']) p, unnest(array['D1', 'D2', 'D3', 'D4', 'D6', 'D13', 'D14', 'D15', 'D16']) v;
select pg_temp.chk(pg_temp.so('B', p, v) like 'ERRO[42501]%', 'D3: ' || p || ' recusado (42501) em ' || v)
  from unnest(array['comum', 'comum2', 'admin', 'sem_perm', 'so_historico']) p,
       unnest(array['D1', 'D2', 'D3', 'D4', 'D5', 'D6', 'D12', 'D13', 'D14', 'D15', 'D16', 'D17']) v;
select pg_temp.chk(pg_temp.so('B', p, 'D18') like 'ERRO[42501]%', 'D3: ' || p || ' não chama a RPC interna vincular_ocorrencias') from unnest(array['comum', 'comum2', 'sem_perm']) p;
select pg_temp.chk(pg_temp.so(f, p, v) like 'ERRO[42501]%', f || ': ' || p || ' não altera nem apaga trilha (' || v || ')')
  from unnest(array['A', 'B']) f, unnest(array['comum', 'comum2', 'admin', 'sem_perm', 'so_historico']) p, unnest(array['D7', 'D8', 'D9', 'D10', 'D11', 'T1']) v;
-- (4) leitura das trilhas
select pg_temp.chk(pg_temp.so(f, p, 'L1') = '0', f || ': ' || p || ' não lê o registro automático (0 linhas)') from unnest(array['A', 'B']) f, unnest(array['comum', 'comum2', 'sem_perm', 'so_historico']) p;
select pg_temp.chk(pg_temp.so('A', p, 'L2') ~ '^[1-9][0-9]*$', 'HOJE: ' || p || ' lê o histórico com motivo (' || pg_temp.so('A', p, 'L2') || ' linhas)') from unnest(array['comum', 'comum2', 'sem_perm']) p;
select pg_temp.chk(pg_temp.so('B', p, 'L2') = '0', 'D3: ' || p || ' não lê o histórico com motivo (0 linhas)') from unnest(array['comum', 'comum2', 'sem_perm', 'so_historico']) p;
select pg_temp.chk(pg_temp.so('B', 'admin', 'L2') = pg_temp.so('A', 'admin', 'L2'), 'D3: admin lê o histórico inteiro (' || pg_temp.so('B', 'admin', 'L2') || ' linhas)');
select pg_temp.chk(pg_temp.so('B', p, 'L3') = '0', 'D3: ' || p || ' não lê auditoria_apontamentos (0 linhas)') from unnest(array['comum', 'comum2', 'sem_perm', 'so_historico']) p;
select pg_temp.chk(pg_temp.so('B', 'admin', 'L3') ~ '^[1-9][0-9]*$', 'D3: admin lê auditoria_apontamentos (' || pg_temp.so('B', 'admin', 'L3') || ' linhas)');
select pg_temp.chk(pg_temp.so('A', p, v) = pg_temp.so('B', p, v), 'leitura operacional preservada: ' || p || ' ' || v || ' = ' || pg_temp.so('B', p, v))
  from unnest(array['comum', 'comum2', 'sem_perm', 'admin']) p, unnest(array['L4', 'L5']) v;
-- (5) trilha imune a TRUNCATE e UPDATE até para o dono
savepoint b3;
do $$ declare ok1 boolean := false; ok2 boolean := false; ok3 boolean := false; begin
  begin truncate public.registro_versoes; exception when others then ok1 := sqlerrm like 'REGISTRO_VERSOES_IMUTAVEL%'; end;
  begin truncate public.apontamento_producao_historico; exception when others then ok2 := sqlerrm like 'APONTAMENTO_HISTORICO_IMUTAVEL%'; end;
  begin update public.apontamento_producao_historico set motivo = 'x' where true; exception when others then ok3 := sqlerrm like 'APONTAMENTO_HISTORICO_IMUTAVEL%'; end;
  delete from public.apontamento_producao_historico where id = (select id from public.apontamento_producao_historico order by alterado_em limit 1);
  perform pg_temp.chk(ok1 and ok2 and ok3, 'D3: TRUNCATE/UPDATE nas trilhas recusados até para o dono das tabelas (só desligando gatilho = migration)');
end $$;
rollback to savepoint b3;

-- (6) reversão = catálogo de antes (menos as colunas novas, que ficam de propósito)
\i :reverter
create temp table imp_rev as select item from pg_temp.impressao();
select 'DIF|' || item from ((select item from imp_a except select item from imp_rev) union all (select item from imp_rev except select item from imp_a)) x;
select pg_temp.chk(not exists (select item from imp_a except select item from imp_rev) and not exists (select item from imp_rev except select item from imp_a),
  'REVERSÃO: catálogo idêntico ao de antes (funções/ACL, ACL de tabela e coluna, gatilhos, policies, constraints, índices): ' || (select count(*) from imp_a) || ' itens');
rollback;
