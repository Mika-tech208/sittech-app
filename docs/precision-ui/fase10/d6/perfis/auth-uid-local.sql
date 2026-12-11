-- D6 perfis: só nas cópias locais. O PostgREST v16 local entrega o JWT em request.jwt.claims (JSON); a auth.uid() desta cópia
-- só lia o formato antigo. Esta é a MESMA definição usada pelo Supabase (lê os dois formatos). Nenhuma regra de acesso muda.
do $$ begin if current_database() not like 'sittech_f10_desemp_%' then raise exception 'TRAVA: só em sittech_f10_desemp_*'; end if; end $$;
create or replace function auth.uid() returns uuid language sql stable as $f$
  select coalesce(nullif(current_setting('request.jwt.claim.sub', true), ''), (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub'))::uuid
$f$;
