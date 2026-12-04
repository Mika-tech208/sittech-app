-- Remove os eventos sintéticos do cenário de avisos (banco isolado).
do $$ begin if current_database() <> 'sittech_e2e_escala' then raise exception 'TRAVA: só em sittech_e2e_escala'; end if; end $$;
delete from escala_producao_eventos where criado_em = '2026-12-01 10:10-03';
