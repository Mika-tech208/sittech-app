-- V15 / 08 — PREÇO CONGELADO NO APONTAMENTO (03/12), sem e com o V15 na mesma transação:
--   (1) o lançamento (operador sem preço) grava o MESMO valor congelado sem e com o V15 = preço do produto no momento;
--   (2) mudar o preço do produto (perfil `produtos`, como a tela faz: UPDATE por id com valor literal) NÃO altera
--       nenhum apontamento antigo (md5 de id + preço congelado de TODOS os apontamentos igual antes/depois);
--   (3) o lançamento seguinte congela o preço NOVO; o antigo continua com o preço antigo.
-- Saída sem valores monetários (só md5, contagens e booleanos). Termina em ROLLBACK.
begin;
\ir _v15_comum.sql
\ir ../proposta-correcao.sql

create temp table pc (fase text primary key, md5_todos text, preco_lancado_igual_produto boolean, id_lancado uuid, preco_lancado numeric);
grant all on pc to public;
create or replace function pg_temp.md5_congelados() returns text language sql as $f$
  select md5(string_agg(id::text || '=' || coalesce(valor_unitario_produto_vigente::text, 'null'), ',' order by id)) from apontamentos_producao;
$f$;
-- lança como `comum` (sem preço), retroativo no dia livre (m1, ou m2 no segundo lançamento), e devolve o id
create or replace function pg_temp.lancar(p_chave text, p_periodo text default 'm1') returns uuid language plpgsql as $f$
declare v text;
begin
  select pg_temp.valor_como('comum', format('(public.registrar_apontamento_producao_retroativo(%L,%L,%L,10,0,%L,%L,%L,''v15 preço congelado'')).id',
         e.maq, e.prod, e.func, p_chave, e.dia, p_periodo)) into v from esc15 e;
  if v !~ '^[0-9a-f-]{36}$' then raise exception 'FALHOU: lançamento recusado: %', v; end if;
  return v::uuid;
end $f$;

-- (1a) SEM o V15
savepoint sem_v15;
do $$ declare v uuid; begin
  v := pg_temp.lancar('00000000-0000-4000-8000-0000000e0801');
  insert into pc select 'sem', null, a.valor_unitario_produto_vigente = p.valor_unitario, a.id, a.valor_unitario_produto_vigente
    from apontamentos_producao a join produtos p on p.id = a.produto_id where a.id = v;
end $$;
select preco_lancado_igual_produto::text sem_ok, preco_lancado::text sem_preco from pc where fase = 'sem' \gset
rollback to savepoint sem_v15;
insert into pc values ('sem', null, :'sem_ok'::boolean, null, :'sem_preco'::numeric);

-- (1b) COM o V15
\ir v15-proposta.sql
do $$ declare v uuid; begin
  v := pg_temp.lancar('00000000-0000-4000-8000-0000000e0801');
  insert into pc select 'com', null, a.valor_unitario_produto_vigente = p.valor_unitario, a.id, a.valor_unitario_produto_vigente
    from apontamentos_producao a join produtos p on p.id = a.produto_id where a.id = v;
end $$;
select pg_temp.chk((select preco_lancado_igual_produto from pc where fase = 'sem') and (select preco_lancado_igual_produto from pc where fase = 'com'),
  'sem e com V15: o lançamento do operador congela o preço do produto');
select pg_temp.chk((select preco_lancado from pc where fase = 'sem') = (select preco_lancado from pc where fase = 'com'),
  'sem × com V15: o MESMO valor congelado');

-- (2) troca de preço do produto pelo perfil `produtos` (literal, UPDATE por id)
create temp table pc_prod as select e.prod, p.valor_unitario antigo, p.valor_unitario + 1 novo from esc15 e join produtos p on p.id = e.prod;
grant select on pc_prod to public;
update pc set md5_todos = pg_temp.md5_congelados() where fase = 'com';
select pg_temp.chk(pg_temp.exec_como('so_produtos', format('update public.produtos set valor_unitario = %s where id = %L', novo, prod), false) = 'ok:1',
  'perfil produtos troca o preço do produto (valor literal, por id)') from pc_prod;
select pg_temp.chk((select valor_unitario from produtos where id = (select prod from pc_prod)) = (select novo from pc_prod), 'preço do produto mudou');
select pg_temp.chk(pg_temp.md5_congelados() = (select md5_todos from pc where fase = 'com'),
  'troca de preço NÃO altera nenhum apontamento antigo (md5 de id + preço congelado de todos: ' || (select count(*) from apontamentos_producao) || ' linhas)');

-- (3) o próximo lançamento congela o preço novo; o anterior mantém o antigo
create temp table pc_novo (id uuid); grant all on pc_novo to public;
insert into pc_novo select pg_temp.lancar('00000000-0000-4000-8000-0000000e0802', 'm2');
select pg_temp.chk((select valor_unitario_produto_vigente from apontamentos_producao where id = (select id from pc_novo)) = (select novo from pc_prod),
  'lançamento depois da troca congela o preço NOVO');
select pg_temp.chk((select valor_unitario_produto_vigente from apontamentos_producao where id = (select id_lancado from pc where fase = 'com')) = (select antigo from pc_prod),
  'lançamento anterior continua com o preço ANTIGO');
rollback;
