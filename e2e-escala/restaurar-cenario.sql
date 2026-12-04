-- Volta o banco isolado ao estado de PROD (modo manual + planejamento do produto único desde 09/11).
do $$ begin if current_database() <> 'sittech_e2e_escala' then raise exception 'TRAVA: só em sittech_e2e_escala'; end if; end $$;
begin;
update escala_parametros set valor = '"2026-11-09"'::jsonb where chave = 'produto_unico_planejamento_desde';
update escala_parametros set valor = '"desligado"'::jsonb where chave = 'escala_fechamento_fisico_modo';
delete from escala_parametros where chave = 'escala_liberacao_desde';
commit;
