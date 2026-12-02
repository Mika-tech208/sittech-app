-- Liga os motores SÓ no banco de testes local. Registra os valores originais em tabela própria para restaurar.
do $$ begin if current_database() <> 'sittech_e2e' then raise exception 'TRAVA: só em sittech_e2e'; end if; end $$;
create table if not exists public._e2e_flags_originais as select chave, valor from escala_parametros where false;
insert into public._e2e_flags_originais select chave, valor from escala_parametros
 where chave in ('producao_real_modo','producao_real_semanas_ativas','escala_fechamento_fisico_modo','producao_real_planejador_semanas')
   and not exists (select 1 from public._e2e_flags_originais o where o.chave = escala_parametros.chave);
update escala_parametros set valor = '"ativo"' where chave = 'producao_real_modo';
update escala_parametros set valor = valor || '["2026-11-16","2026-11-23","2026-11-30"]'::jsonb where chave = 'producao_real_semanas_ativas';
update escala_parametros set valor = '"ativo"' where chave = 'escala_fechamento_fisico_modo';
update escala_parametros set valor = valor || '["2026-11-30"]'::jsonb where chave = 'producao_real_planejador_semanas';
select chave, valor::text from escala_parametros where chave in ('producao_real_modo','producao_real_semanas_ativas','escala_fechamento_fisico_modo','producao_real_planejador_semanas') order by 1;
