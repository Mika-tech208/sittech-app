-- Restaura as flags originais do banco de testes local e confere.
do $$ begin if current_database() <> 'sittech_e2e' then raise exception 'TRAVA: só em sittech_e2e'; end if; end $$;
update escala_parametros p set valor = o.valor from public._e2e_flags_originais o where o.chave = p.chave;
select 'restaurado', count(*) from escala_parametros p join public._e2e_flags_originais o on o.chave=p.chave and o.valor=p.valor;
drop table public._e2e_flags_originais;
select chave, valor::text from escala_parametros where chave in ('producao_real_modo','producao_real_semanas_ativas','escala_fechamento_fisico_modo','producao_real_planejador_semanas') order by 1;
