-- Ensaio da proposta O2 em transação desfeita (banco local sittech_f9_sec_*). Só contagens.
begin;
do $$ begin if current_database() not like 'sittech_f9_sec_%' then raise exception 'TRAVA'; end if; end $$;
create or replace function pg_temp.como(p_email text, p_sql text) returns text language plpgsql as $f$
declare v text; u uuid := (select auth_user_id from usuarios where email = p_email);
begin
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true);
  set local role authenticated;
  begin
    execute p_sql into v;
    raise exception using errcode = 'TST01', message = coalesce(v, '<null>'); -- desfaz o efeito (subtransação)
  exception when sqlstate 'TST01' then v := sqlerrm; when others then v := 'ERRO[' || sqlstate || ']';
  end;
  reset role; return v;
end $f$;
create temp table res (fase text, perfil text, via text, v text);
create or replace function pg_temp.medir(f text) returns void language plpgsql as $f$
declare p text;
begin
  foreach p in array array['f9-so-custo-hora@e2e.invalid','f9-so-financeiro@e2e.invalid','admin1@e2e.invalid','f9-hist-sem-fin@e2e.invalid'] loop
    insert into res values (f, p, 'ler', pg_temp.como(p, 'select count(valor)::text from fixed_costs'));
    insert into res values (f, p, 'inserir', pg_temp.como(p, $q$with i as (insert into fixed_costs (descricao, categoria_id, valor) select 'sonda', id, 1 from categorias limit 1 returning 1) select count(*)::text from i$q$));
    insert into res values (f, p, 'alterar', pg_temp.como(p, $q$with u as (update fixed_costs set descricao = descricao returning 1) select count(*)::text from u$q$));
    insert into res values (f, p, 'apagar', pg_temp.como(p, $q$with d as (delete from fixed_costs where descricao = 'inexistente-f9' returning 1) select 'ok'$q$));
  end loop;
end $f$;
select pg_temp.medir('hoje');
\i proposta-o2-fixed-costs.sql
select pg_temp.medir('proposta');
select perfil || '|' || via || '|hoje=' || max(v) filter (where fase='hoje') || '|proposta=' || max(v) filter (where fase='proposta') from res group by perfil, via order by 1;
rollback;
