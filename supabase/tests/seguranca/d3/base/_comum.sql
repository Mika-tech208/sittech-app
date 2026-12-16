-- CÓPIA (D3, Fase 10) da cópia da Fase 9 Frente C (analise/fase9-auditoria-historica 817f6e5), que veio de chore/precision-ui-fase0 (e931c28). Mudanças: trava que aceita sittech_f9_ana_* e sittech_f10_aud_*; no _cenario_operador, a coluna txid fora da foto do histórico.
-- Linha de base (Precision UI fase 0) — utilitários comuns.
-- Incluído por cada teste logo após `begin;` (via \ir). Tudo vive em pg_temp
-- e na transação do teste, que termina SEMPRE em rollback.
-- Só pode rodar no banco isolado `sittech_isolado` (trava abaixo).
do $$ begin
  if current_database() !~ '^(sittech_isolado(_[a-z0-9]+)?|sittech_f9_ana_[a-z0-9_]+|sittech_f10_aud_[a-z0-9_]+)$' then
    raise exception 'TRAVA: estes testes só rodam no banco isolado sittech_isolado (atual: %)', current_database();
  end if;
end $$;

set local client_min_messages = notice;

-- registro de cada chamada feita como perfil (para o relatório: entrada -> retorno/mensagem de recusa)
create temp table casos (ordem serial primary key, perfil text, chamada text, retorno text);

-- assert com mensagem: PASS vira NOTICE, falha vira exceção "FALHOU: ..." (com o último retorno registrado)
create or replace function pg_temp.chk(ok boolean, msg text) returns void language plpgsql as $f$
begin
  if not coalesce(ok, false) then
    raise exception 'FALHOU: % || último retorno: %', msg, (select perfil || ' -> ' || left(retorno, 300) from casos order by ordem desc limit 1);
  end if;
  raise notice 'PASS: %', msg;
end $f$;

-- Perfis de teste. Reais (lidos do backup, sem nomes) + sintéticos criados
-- só dentro desta transação (somem no rollback).
create temp table perfis (perfil text primary key, auth_id uuid, usuario_id uuid, role_db text);
insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-00000000a001', 'linha-base-sem-perm@exemplo.invalid'),
  ('00000000-0000-4000-8000-00000000a002', 'linha-base-inativo@exemplo.invalid');
insert into usuarios (id, auth_user_id, nome, email, papel, ativo) values
  ('00000000-0000-4000-8000-00000000b001', '00000000-0000-4000-8000-00000000a001', 'Teste sem permissao', 'linha-base-sem-perm@exemplo.invalid', 'usuario', true),
  ('00000000-0000-4000-8000-00000000b002', '00000000-0000-4000-8000-00000000a002', 'Teste inativo', 'linha-base-inativo@exemplo.invalid', 'admin', false);
insert into perfis values
  ('anon', null, null, 'anon'),
  ('inativo', '00000000-0000-4000-8000-00000000a002', '00000000-0000-4000-8000-00000000b002', 'authenticated'),
  ('sem_perm', '00000000-0000-4000-8000-00000000a001', '00000000-0000-4000-8000-00000000b001', 'authenticated'),
  ('comum', (select auth_user_id from usuarios u where u.ativo and u.papel = 'usuario' and u.auth_user_id is not null
               and exists (select 1 from usuario_permissoes p where p.usuario_id = u.id and p.permissao = 'ausencias_funcionarios') order by u.id limit 1),
            null, 'authenticated'),
  ('comum2', (select auth_user_id from usuarios u where u.ativo and u.papel = 'usuario' and u.auth_user_id is not null
               and exists (select 1 from usuario_permissoes p where p.usuario_id = u.id and p.permissao = 'escala_fechamento') order by u.id limit 1),
            null, 'authenticated'),
  ('admin', (select auth_user_id from usuarios u where u.ativo and u.papel = 'admin' and u.auth_user_id is not null order by u.id limit 1),
            null, 'authenticated'),
  ('service_role', null, null, 'service_role');
update perfis p set usuario_id = u.id from usuarios u where u.auth_user_id = p.auth_id and p.usuario_id is null;
grant select on perfis to public;

-- Troca o "usuário logado" da transação (como o PostgREST faria com o JWT).
create or replace function pg_temp.como(p_perfil text) returns void language plpgsql as $f$
declare v perfis;
begin
  perform set_config('role', 'none', true);
  select * into v from perfis where perfil = p_perfil;
  if not found then raise exception 'perfil de teste desconhecido: %', p_perfil; end if;
  perform set_config('request.jwt.claim.sub', coalesce(v.auth_id::text, ''), true);
  perform set_config('request.jwt.claim.role', v.role_db, true);
  perform set_config('request.jwt.claims', json_build_object('sub', v.auth_id, 'role', v.role_db)::text, true);
  perform set_config('role', v.role_db, true);
end $f$;

-- Volta a ser o superusuário do teste (para conferir o que foi gravado).
create or replace function pg_temp.como_teste() returns void language plpgsql as $f$
begin
  perform set_config('role', 'none', true);
  perform set_config('request.jwt.claim.sub', '', true);
  perform set_config('request.jwt.claim.role', '', true);
  perform set_config('request.jwt.claims', '', true);
end $f$;

-- Só as claims de um perfil, continuando superusuário (views como funcionarios_elegibilidade filtram por auth.uid()).
create or replace function pg_temp.claims_de(p_perfil text) returns void language plpgsql as $f$
declare v perfis;
begin
  select * into v from perfis where perfil = p_perfil;
  perform set_config('request.jwt.claim.sub', coalesce(v.auth_id::text, ''), true);
  perform set_config('request.jwt.claims', json_build_object('sub', v.auth_id, 'role', v.role_db)::text, true);
end $f$;

-- Executa SQL como um perfil e devolve 'ok:<linhas>' ou 'ERRO[sqlstate]: msg'.
-- p_desfazer=true: o efeito é desfeito na hora (subtransação), útil p/ sondas.
-- p_desfazer=false: o efeito fica na transação do teste (rollback no fim).
create or replace function pg_temp.exec_como(p_perfil text, p_sql text, p_desfazer boolean default true) returns text language plpgsql as $f$
declare v_n bigint; v_res text;
begin
  begin
    perform pg_temp.como(p_perfil);
    execute p_sql;
    get diagnostics v_n = row_count;
    v_res := 'ok:' || v_n;
    if p_desfazer then raise exception using errcode = 'TST01', message = v_res; end if;
  exception
    when sqlstate 'TST01' then v_res := sqlerrm;
    when others then v_res := 'ERRO[' || sqlstate || ']: ' || sqlerrm;
  end;
  perform pg_temp.como_teste();
  if p_sql not like 'select count(*)%' then
    insert into casos (perfil, chamada, retorno) values (p_perfil, left(p_sql, 200), v_res);
  end if;
  return v_res;
end $f$;

-- Executa uma expressão escalar (ex.: chamada de RPC) como um perfil e devolve o valor em texto.
create or replace function pg_temp.valor_como(p_perfil text, p_expr text, p_desfazer boolean default false) returns text language plpgsql as $f$
declare v text;
begin
  begin
    perform pg_temp.como(p_perfil);
    execute 'select (' || p_expr || ')::text' into v;
    if p_desfazer then raise exception using errcode = 'TST01', message = coalesce(v, '<null>'); end if;
  exception
    when sqlstate 'TST01' then v := sqlerrm;
    when others then v := 'ERRO[' || sqlstate || ']: ' || sqlerrm;
  end;
  perform pg_temp.como_teste();
  if p_expr not like '(select count(*)%' then
    insert into casos (perfil, chamada, retorno) values (p_perfil, left(p_expr, 200), v);
  end if;
  return v;
end $f$;

-- (funções em pg_temp já têm EXECUTE para PUBLIC por padrão)

-- Contagem das tabelas de auditoria/rastro (para medir "auditoria gerada" por fluxo).
create or replace function pg_temp.rastro() returns jsonb language sql as $f$
  select jsonb_build_object(
    'auditoria', (select count(*) from auditoria),
    'apontamento_producao_historico', (select count(*) from apontamento_producao_historico),
    'apontamento_regularizacao_historica', (select count(*) from apontamento_regularizacao_historica),
    'registro_versoes', (select count(*) from registro_versoes),
    'escala_producao_eventos', (select count(*) from escala_producao_eventos),
    'funcionario_situacao_historico', (select count(*) from funcionario_situacao_historico),
    'ausencia_funcionario_historico', (select count(*) from ausencia_funcionario_historico),
    'escala_fechamento_reaberturas', (select count(*) from escala_fechamento_reaberturas));
$f$;
create or replace function pg_temp.delta(a jsonb, b jsonb) returns jsonb language sql as $f$
  select coalesce(jsonb_object_agg(k, (b->>k)::bigint - (a->>k)::bigint) filter (where (b->>k)::bigint <> (a->>k)::bigint), '{}'::jsonb)
  from jsonb_object_keys(a) k;
$f$;

select pg_temp.chk((select count(*) from perfis where perfil in ('comum','comum2','admin') and auth_id is not null and usuario_id is not null) = 3,
                   'pré: perfis reais admin/comum/comum2 encontrados no backup');
