-- D6: reescreve TODAS as tabelas do schema public de uma CÓPIA local em ordem física aleatória (semente :semente).
-- Simula "o banco devolver as linhas noutra ordem" (heap/índices com duplicatas). Nenhum valor muda: só a posição física.
set session_replication_role = replica;  -- sem triggers nem FKs durante a regravação (cópia local, superusuário)
select setseed(:semente);
do $$
declare t record; cols text; ov text;
begin
  for t in select c.relname from pg_class c join pg_namespace n on n.oid=c.relnamespace
           where n.nspname='public' and c.relkind='r' order by c.relname loop
    select string_agg(quote_ident(attname), ',' order by attnum) into cols from pg_attribute
      where attrelid = ('public.'||quote_ident(t.relname))::regclass and attnum>0 and not attisdropped and attgenerated='';
    select case when exists(select 1 from pg_attribute where attrelid=('public.'||quote_ident(t.relname))::regclass and attidentity='a') then 'overriding system value' else '' end into ov;
    execute format('create temp table _d6 as select %s from public.%I order by random()', cols, t.relname);
    execute format('delete from public.%I', t.relname);
    execute format('insert into public.%I (%s) %s select %s from _d6', t.relname, cols, ov, cols);
    drop table _d6;
  end loop;
end $$;
reset session_replication_role;
vacuum analyze;
