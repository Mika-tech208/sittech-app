-- 04 — Fluxo: lançar apontamento (retroativo e tempo real), sem produção, editar, excluir.
-- Mesmas RPCs da tela Produção Real > Apontamento / Apontamentos realizados.
begin;
\ir _comum.sql

-- Escolha determinística dos dados: par máquina+produto já apontado recentemente, com UMA etapa elegível e meta em m1/m2;
-- data D = dia mais recente (até ontem) em que a máquina não tem apontamento em m1 nem m2.
select pg_temp.claims_de('admin');
create temp table esc as
with par as (
  select a.maquina_id maq, a.produto_id prod
    from apontamentos_producao a join produtos p on p.id = a.produto_id and p.ativo join maquinas m on m.id = a.maquina_id and m.ativo
   where a.status = 'produzindo' and a.data >= current_date - 21
     and (select count(*) from roteiro_etapas re join roteiro_etapa_maquinas rem on rem.etapa_id = re.id where re.produto_id = a.produto_id and rem.maquina_id = a.maquina_id) = 1
     and exists (select 1 from roteiro_etapas re join roteiro_etapa_maquinas rem on rem.etapa_id = re.id where re.produto_id = a.produto_id and rem.maquina_id = a.maquina_id and re.meta_m1 > 0 and re.meta_m2 > 0)
   group by 1, 2 order by count(*) desc, 1, 2 limit 1)
select par.maq, par.prod,
  (select re.id from roteiro_etapas re join roteiro_etapa_maquinas rem on rem.etapa_id = re.id where re.produto_id = par.prod and rem.maquina_id = par.maq) etapa,
  (select d::date from generate_series((now() at time zone 'America/Sao_Paulo')::date - 1, (now() at time zone 'America/Sao_Paulo')::date - 10, interval '-1 day') d
    where not exists (select 1 from apontamentos_producao a where a.maquina_id = par.maq and a.data = d::date and a.periodo_id in ('m1','m2')) limit 1) dia,
  (select id from funcionarios_elegibilidade where ativo order by id limit 1) func,
  (select id from funcionarios_elegibilidade where ativo order by id desc limit 1) func2
from par;
select pg_temp.como_teste();
grant select on esc to public;
select pg_temp.chk((select maq is not null and prod is not null and dia is not null and func is not null from esc), 'pré: máquina/produto/data/operador escolhidos');
create temp table r0 as select pg_temp.rastro() r, (select count(*) from apontamentos_producao) n;

-- chamada base (formato da UI): retroativo m1 em D
create or replace function pg_temp.sql_ret(p_key text, p_prod numeric, p_ref numeric, p_per text default 'm1') returns text language sql as $f$
  select format('public.registrar_apontamento_producao_retroativo(%L,%L,%L,%s,%s,%L,%L,%L,%L,%L)',
    e.maq, e.prod, e.func, p_prod, p_ref, p_key, e.dia, p_per, 'linha-de-base', '[]') from esc e;
$f$;

-- recusas
select pg_temp.chk(pg_temp.valor_como('anon', pg_temp.sql_ret('00000000-0000-4000-8000-0000000c0001', 100, 0)) like 'ERRO[42501]: permission denied for function%', 'anon: sem EXECUTE na RPC de apontamento');
select pg_temp.chk(pg_temp.valor_como('inativo', pg_temp.sql_ret('00000000-0000-4000-8000-0000000c0002', 100, 0)) like 'ERRO[P0001]: Período m1 não encontrado%', 'inativo: recusado — mensagem atual é "Período m1 não encontrado" (a RLS de periodos esconde a tabela antes da checagem de usuário)');
create temp table r_semperm as select pg_temp.valor_como('sem_perm', pg_temp.sql_ret('00000000-0000-4000-8000-0000000c0003', 100, 0), true) v;
\echo '== sem_perm chamando registrar_apontamento_producao_retroativo =='
select v from r_semperm;
select pg_temp.chk((select v from r_semperm) like 'ERRO[42501]: new row violates row-level security policy%',
  'sem_perm: a RPC não checa permissão; quem barra é a RLS (INSERT ... RETURNING exige poder LER o apontamento)');
select pg_temp.chk(pg_temp.valor_como('comum', pg_temp.sql_ret('00000000-0000-4000-8000-0000000c0004', 10, 11), true) like '%refugo (11) não pode ser maior%', 'validação: refugo > produzido recusado');
select pg_temp.chk(pg_temp.valor_como('comum', replace(pg_temp.sql_ret('00000000-0000-4000-8000-0000000c0005', 10, 0), (select dia::text from esc), ((now() at time zone 'America/Sao_Paulo')::date + 1)::text), true) like '%data futura%', 'validação: data futura recusada');

-- sucesso (comum = supervisão de produção)
create temp table r1 as select pg_temp.valor_como('comum', pg_temp.sql_ret('00000000-0000-4000-8000-0000000c0010', 1500, 15)) v;
select pg_temp.chk((select v not like 'ERRO%' from r1), 'comum: apontamento retroativo gravado');
create temp table ap as select * from apontamentos_producao where idempotency_key = '00000000-0000-4000-8000-0000000c0010';
select pg_temp.chk((select count(*) = 1 and bool_and(status = 'produzindo' and quantidade_produzida = 1500 and quantidade_refugo = 15 and periodo_id = 'm1'
                     and data = (select dia from esc) and etapa_id = (select etapa from esc) and criado_por = (select usuario_id from perfis where perfil='comum')
                     and meta_periodo_vigente > 0 and valor_unitario_produto_vigente is not null and periodo_inicio_vigente = '07:12' and periodo_fim_vigente = '08:48') from ap),
  'linha gravada: status, quantidades, etapa resolvida pelo roteiro, meta/valor congelados, janela do período, criado_por = usuário logado');
create temp table r_idem as select pg_temp.valor_como('comum', pg_temp.sql_ret('00000000-0000-4000-8000-0000000c0010', 9999, 0)) v;
select pg_temp.chk((select v from r_idem) = (select v from r1)
                   and (select count(*) from apontamentos_producao where idempotency_key = '00000000-0000-4000-8000-0000000c0010') = 1
                   and (select quantidade_produzida from apontamentos_producao where idempotency_key = '00000000-0000-4000-8000-0000000c0010') = 1500,
  'idempotência: mesma chave devolve o mesmo registro e não duplica nem altera');
select pg_temp.chk(pg_temp.valor_como('comum', pg_temp.sql_ret('00000000-0000-4000-8000-0000000c0011', 5, 0), true) like '%Já existe um lançamento da máquina%', 'duplicata (mesma máquina/período/produto/operador, outra chave) recusada');

-- sem produção (m2 do mesmo dia)
select pg_temp.chk(pg_temp.valor_como('comum', format('public.registrar_sem_producao_retroativo(%L,%L,%L,%L,%L,%L)', (select maq from esc), 'outro', '00000000-0000-4000-8000-0000000c0020', (select dia from esc), 'm2', ''), true)
                   like '%Descrição é obrigatória quando o motivo é "outro"%', 'sem produção: motivo "outro" sem descrição recusado');
create temp table r2 as select pg_temp.valor_como('comum', format('public.registrar_sem_producao_retroativo(%L,%L,%L,%L,%L,%L)', (select maq from esc), 'falta_material', '00000000-0000-4000-8000-0000000c0021', (select dia from esc), 'm2', null)) v;
select pg_temp.chk((select status = 'sem_producao' and motivo_sem_producao = 'falta_material' and quantidade_produzida = 0 and produto_id is null and periodo_id = 'm2'
                    from apontamentos_producao where idempotency_key = '00000000-0000-4000-8000-0000000c0021'), 'sem produção gravado (status, motivo, zero peças, sem produto)');
select pg_temp.chk(pg_temp.valor_como('comum', format('public.registrar_apontamento_producao_retroativo(%L,%L,%L,5,0,%L,%L,%L)', (select maq from esc), (select prod from esc), (select func from esc), '00000000-0000-4000-8000-0000000c0022', (select dia from esc), 'm2'), true) like 'ERRO%',
  'status exclusivo: produção no mesmo período de um "sem produção" é recusada');

-- editar (motivo obrigatório; histórico)
create temp table h0 as select count(*) n from apontamento_producao_historico where apontamento_id = (select id from ap);
select pg_temp.chk(pg_temp.valor_como('comum', format('(public.editar_apontamento_producao(%L,%L,%L,1600,16,%L)).id', (select id from ap), (select prod from esc), (select func from esc), ''), true) like '%Motivo da alteração é obrigatório%', 'editar: motivo obrigatório');
select pg_temp.chk(pg_temp.valor_como('comum', format('(public.editar_apontamento_producao(%L,%L,%L,1600,16,%L)).id', (select id from ap), (select prod from esc), (select func from esc), 'linha-de-base: correção')) = (select id::text from ap), 'editar: comum corrige a quantidade');
select pg_temp.chk((select quantidade_produzida = 1600 and quantidade_refugo = 16 from apontamentos_producao where id = (select id from ap))
                   and (select count(*) from apontamento_producao_historico where apontamento_id = (select id from ap)) = (select n from h0) + 1
                   and (select (dados_anteriores->>'quantidade_produzida')::numeric = 1500 and (dados_novos->>'quantidade_produzida')::numeric = 1600 and alterado_por = (select usuario_id from perfis where perfil='comum')
                        from apontamento_producao_historico where apontamento_id = (select id from ap) order by alterado_em desc limit 1),
  'editar: valor novo gravado + histórico com antes/depois e autor');

-- excluir: exige producao_real_historico (comum não tem)
select pg_temp.chk(pg_temp.valor_como('comum', format('public.excluir_apontamento_producao(%L)', (select id from ap)), true) like '%Usuário não tem permissão para excluir apontamentos%', 'excluir: comum (sem producao_real_historico) recusado pela RPC');
select pg_temp.chk(pg_temp.exec_como('comum', format('delete from public.apontamentos_producao where id = %L', (select id from ap))) = 'ok:1',
  'ACHADO-BASE: o mesmo comum apaga o apontamento com DELETE direto na tabela (RLS só exige usuário ativo)');
create temp table r_exc as select pg_temp.valor_como('admin', format('public.excluir_apontamento_producao(%L)', (select id from ap))) v;
select pg_temp.chk((select v from r_exc) not like 'ERRO%'
                   and not exists (select 1 from apontamentos_producao where id = (select id from ap))
                   and exists (select 1 from apontamento_producao_historico where apontamento_id is null and dados_anteriores->>'apontamento_id' = (select id::text from ap)
                               and dados_novos = '{"excluido": true}'::jsonb and alterado_por = (select usuario_id from perfis where perfil='admin')),
  'excluir: admin exclui; histórico {"excluido": true} com snapshot anterior e autor (apontamento_id vira NULL pelo FK SET NULL)');

-- tempo real (depende do relógio: só roda inteiro se agora estiver dentro de um período)
create temp table rt as select pg_temp.valor_como('comum', format('(public.registrar_apontamento_producao(%L,%L,%L,1,0,%L,%L)).periodo_id', (select maq from esc), (select prod from esc), (select func2 from esc), '00000000-0000-4000-8000-0000000c0030', 'linha-de-base tempo real'), true) v;
\echo '== tempo real (registrar_apontamento_producao) =='
select v from rt;
select pg_temp.chk((select v in ('m1','m2','m3','t1','t2','t3') or v like '%não está dentro de nenhum período%' or v like '%Já existe um lançamento%' or v like '%Meta não cadastrada%' from rt),
  'tempo real: resolve o período pelo relógio (ou recusa fora do horário) — resultado coerente');

create temp table r9 as select pg_temp.rastro() r;
\echo '== rastro gerado pelo fluxo (delta) =='
select pg_temp.delta((select r from r0), (select r from r9)) delta, (select count(*) from apontamentos_producao) - (select n from r0) linhas_apontamento_liquidas;
select pg_temp.chk((select (pg_temp.delta((select r from r0), (select r from r9))->>'apontamento_producao_historico')::int >= 2), 'auditoria: histórico de edição e exclusão gerado');
select pg_temp.chk((select (pg_temp.delta((select r from r0), (select r from r9))->>'registro_versoes')::int >= 3), 'auditoria: registro_versoes registra insert/update/delete dos apontamentos');

\echo '== CASOS (perfil | chamada | retorno) =='
select 'CASO|' || perfil || '|' || left(regexp_replace(chamada, '\s+', ' ', 'g'), 110) || '|' || case when retorno like '{%' then 'json{' || (select string_agg(k, ',' order by k) from jsonb_object_keys(retorno::jsonb) k) || '}' else left(regexp_replace(retorno, '\s+', ' ', 'g'), 170) end from casos order by ordem;

rollback;
