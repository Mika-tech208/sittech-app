-- Cenário variante (só no banco isolado sittech_e2e_escala): semanas fora do PLANEJAMENTO do produto único (LEGADO),
-- para exercitar a grade CLICÁVEL (troca em período futuro). O modo manual continua: as três flags de comando seguem desligadas.
do $$ begin if current_database() <> 'sittech_e2e_escala' then raise exception 'TRAVA: só em sittech_e2e_escala'; end if; end $$;
begin;
update escala_parametros set valor = 'null'::jsonb where chave = 'produto_unico_planejamento_desde';
commit;
