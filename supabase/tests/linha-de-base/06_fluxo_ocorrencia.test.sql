-- 06 — Fluxo: abrir e encerrar ocorrência (parada) de máquina — abrir_ocorrencia_maquina / encerrar_ocorrencia_maquina.
begin;
\ir _comum.sql

-- A RPC resolve o período pelo relógio. Se o teste rodar fora do horário de trabalho, cria (só nesta
-- transação) um período-fixture cobrindo "agora" para o fluxo ser exequível; dentro do horário, nada muda.
create temp table fixture_periodo as select false criado;
do $$ declare v_h time := (now() at time zone 'America/Sao_Paulo')::time; begin
  begin
    perform * from public.resolver_periodo_por_horario(v_h);
  exception when others then
    insert into periodos (id, nome, inicio, fim) values ('lb', 'Linha de base (fixture)', v_h - interval '1 minute', v_h + interval '1 minute');
    update fixture_periodo set criado = true;
  end;
end $$;
\echo '== período-fixture criado? =='
select criado from fixture_periodo;

create temp table esc as
select m.id maq, re.produto_id prod, re.id etapa,
  (select id from funcionarios where ativo order by id limit 1) func,
  (select id from motivos_parada where ativo and vinculavel_ocorrencia order by id limit 1) motivo,
  (select id from motivos_parada where ativo and not vinculavel_ocorrencia order by id limit 1) motivo_nao_vinc
from maquinas m join roteiro_etapa_maquinas rem on rem.maquina_id = m.id join roteiro_etapas re on re.id = rem.etapa_id join produtos p on p.id = re.produto_id and p.ativo
where m.ativo and not exists (select 1 from ocorrencias_maquina o where o.maquina_id = m.id and o.encerrada_em is null)
  and (select count(*) from roteiro_etapas r2 join roteiro_etapa_maquinas x on x.etapa_id = r2.id where r2.produto_id = re.produto_id and x.maquina_id = m.id) = 1
order by m.id, re.produto_id limit 1;
grant select on esc to public;
select pg_temp.chk((select maq is not null and motivo is not null and func is not null from esc), 'pré: máquina livre, produto elegível, motivo vinculável e operador');
create temp table r0 as select pg_temp.rastro() r, (select count(*) from escala_recurso_indisponivel) indisp;

create or replace function pg_temp.sql_abrir(p_motivo uuid, p_desc text) returns text language sql as $f$
  select format('(public.abrir_ocorrencia_maquina(%L,%L,%L,%L,%L)).id', e.maq, e.prod, e.func, p_motivo, p_desc) from esc e;
$f$;

select pg_temp.chk(pg_temp.valor_como('anon', pg_temp.sql_abrir((select motivo from esc), 'LB quebra')) like 'ERRO[42501]: permission denied for function%', 'anon: sem EXECUTE');
select pg_temp.chk(pg_temp.valor_como('inativo', pg_temp.sql_abrir((select motivo from esc), 'LB quebra')) like '%Usuário autenticado não encontrado ou inativo%', 'inativo: recusado');
select pg_temp.chk(pg_temp.valor_como('sem_perm', pg_temp.sql_abrir((select motivo from esc), 'LB quebra'), true) ~ '^[0-9a-f-]{36}$',
  'ACHADO-BASE: usuário ativo SEM "producao_real_ocorrencias" abre ocorrência (RPC SECURITY DEFINER sem checar permissão)');
select pg_temp.chk(pg_temp.valor_como('comum', pg_temp.sql_abrir((select motivo from esc), '   ')) like '%Descrição é obrigatória%', 'validação: descrição obrigatória');
select pg_temp.chk((select motivo_nao_vinc from esc) is null or pg_temp.valor_como('comum', pg_temp.sql_abrir((select motivo_nao_vinc from esc), 'LB')) like '%não é vinculável%', 'validação: motivo não vinculável recusado');

create temp table r1 as select pg_temp.valor_como('comum', pg_temp.sql_abrir((select motivo from esc), 'LB quebra do eixo')) v;
create temp table oc as select * from ocorrencias_maquina where id::text = (select v from r1);
select pg_temp.chk((select count(*) = 1 and bool_and(encerrada_em is null and criado_por = (select usuario_id from perfis where perfil='comum') and etapa_id = (select etapa from esc)
                    and tipo in ('quebra','manutencao') and periodo_id_abertura is not null) from oc),
  'comum: ocorrência aberta (tipo pela categoria do motivo, etapa pelo roteiro, período pelo relógio, criado_por = logado)');
select pg_temp.chk(pg_temp.valor_como('comum', pg_temp.sql_abrir((select motivo from esc), 'LB outra')) like '%Já existe uma ocorrência aberta para a máquina%', 'segunda ocorrência aberta na mesma máquina recusada');

select pg_temp.chk(pg_temp.valor_como('comum', format('(public.encerrar_ocorrencia_maquina(%L, %L)).id', (select id from oc), '')) like '%Descrição da solução é obrigatória%', 'encerrar: solução obrigatória');
select pg_temp.chk(pg_temp.valor_como('inativo', format('(public.encerrar_ocorrencia_maquina(%L, %L)).id', (select id from oc), 'x')) like 'ERRO%', 'inativo: encerrar recusado');
create temp table r2 as select pg_temp.valor_como('comum', format('(public.encerrar_ocorrencia_maquina(%L, %L)).id', (select id from oc), 'LB trocado o eixo')) v;
select pg_temp.chk((select v from r2) = (select id::text from oc)
               and (select encerrada_em is not null and encerrado_por = (select usuario_id from perfis where perfil='comum') and descricao_solucao = 'LB trocado o eixo' from ocorrencias_maquina where id = (select id from oc)),
  'comum: ocorrência encerrada com autor e solução');
select pg_temp.chk(pg_temp.valor_como('comum', format('(public.encerrar_ocorrencia_maquina(%L, %L)).id', (select id from oc), 'de novo')) like '%já foi encerrada%', 'encerrar duas vezes recusado');

create temp table r9 as select pg_temp.rastro() r, (select count(*) from escala_recurso_indisponivel) indisp;
\echo '== rastro gerado pelo fluxo ocorrência (delta) + indisponibilidades da escala =='
select pg_temp.delta((select r from r0), (select r from r9)) delta, (select indisp from r9) - (select indisp from r0) novas_indisponibilidades;

\echo '== CASOS (perfil | chamada | retorno) =='
select 'CASO|' || perfil || '|' || left(regexp_replace(chamada, '\s+', ' ', 'g'), 110) || '|' || case when retorno like '{%' then 'json{' || (select string_agg(k, ',' order by k) from jsonb_object_keys(retorno::jsonb) k) || '}' else left(regexp_replace(retorno, '\s+', ' ', 'g'), 170) end from casos order by ordem;

rollback;
