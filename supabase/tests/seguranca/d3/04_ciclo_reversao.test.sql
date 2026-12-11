-- D3 (Fase 10) — ciclo de publicação na cópia: APLICAR → gravações reais → REVERTER → gravações → REAPLICAR → gravações.
-- Prova: (1) catálogo depois da reversão = o de antes (única diferença aceita: a constraint de `registro_versoes.tabela`
-- volta NOT VALID quando a trilha já tem linhas de paradas/histórico, para não apagá-las); (2) catálogo depois de reaplicar
-- = o da 1ª aplicação, sem diferença; (3) nenhum dado perdido ou alterado por reverter/reaplicar, inclusive as linhas de
-- histórico e da trilha gravadas enquanto a D3 esteve no ar; (4) linhas antigas do histórico continuam sem vínculo
-- inventado (apontamento_ref e txid nulos). Banco: cópia de sittech_f10_aud_r2 (PROD esperado em 16/12). ROLLBACK no fim.
-- Uso: ver executar.sh. Saída: só contagens, códigos e md5.
begin;
\ir base/_v15_comum.sql
create temp table retrato (etapa text, tabela text, n bigint, h text);
create temp table imp (etapa text, item text);
create or replace function pg_temp.rota(p_metodo text, p_rota text) returns void language sql as $f$
  select set_config('request.method', coalesce(p_metodo, ''), true), set_config('request.path', coalesce(p_rota, ''), true);
$f$;
create or replace function pg_temp.via(p_perfil text, p_metodo text, p_rota text, p_expr text) returns text language plpgsql as $f$
declare v text;
begin
  perform pg_temp.rota(p_metodo, p_rota);
  v := pg_temp.valor_como(p_perfil, p_expr, false);
  perform pg_temp.rota(null, null);
  raise notice 'GRAVA|%|%|%', p_perfil, p_rota, regexp_replace(left(v, 120), '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}', '<id>', 'g');
  return v;
end $f$;
create or replace function pg_temp.impressao() returns table (item text) language sql as $f$
  select 'FUN|' || p.oid::regprocedure::text || '|' || p.prosecdef || '|' || md5(pg_get_functiondef(p.oid)) || '|' || coalesce((select string_agg(x::text, ',' order by x::text) from unnest(p.proacl) x), '')
    from pg_proc p where p.pronamespace = 'public'::regnamespace
  union all
  select 'ACL|' || c.relname || '|' || coalesce((select string_agg(x::text, ',' order by x::text) from unnest(c.relacl) x), '') || '|rls=' || c.relrowsecurity
    from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind in ('r','v','m')
  union all
  select 'ATTACL|' || c.relname || '|' || a.attname || '|' || coalesce((select string_agg(x::text, ',' order by x::text) from unnest(a.attacl) x), '') || '|' || format_type(a.atttypid, a.atttypmod) || '|' || coalesce(pg_get_expr(d.adbin, d.adrelid), '')
    from pg_class c join pg_attribute a on a.attrelid = c.oid and a.attnum > 0 and not a.attisdropped
    left join pg_attrdef d on d.adrelid = c.oid and d.adnum = a.attnum
   where c.relnamespace = 'public'::regnamespace and c.relkind in ('r','v')
     and not (c.relname in ('registro_versoes','apontamento_producao_historico','apontamento_regularizacao_historica') and a.attname in ('txid','origem','ator_papel','ator_chaves','autorizacao','apontamento_ref'))
  union all
  select 'TRG|' || tgrelid::regclass::text || '|' || tgname || '|' || md5(pg_get_triggerdef(oid)) || '|' || tgenabled::text from pg_trigger where not tgisinternal and tgrelid::regclass::text not like 'pg_%'
  union all
  select 'POL|' || polrelid::regclass::text || '|' || polname || '|' || polcmd::text || '|' || array_to_string(polroles::regrole[], ',') || '|' || md5(coalesce(pg_get_expr(polqual, polrelid), '') || coalesce(pg_get_expr(polwithcheck, polrelid), '')) from pg_policy
  union all
  select 'CON|' || conrelid::regclass::text || '|' || conname || '|' || md5(pg_get_constraintdef(oid)) from pg_constraint where connamespace = 'public'::regnamespace
  union all
  select 'IDX|' || indexrelid::regclass::text from pg_index i join pg_class c on c.oid = i.indrelid where c.relnamespace = 'public'::regnamespace;
$f$;
-- retrato dos DADOS (linhas inteiras, todas as colunas, inclusive as novas quando existem): contagem + md5 por tabela
create or replace function pg_temp.dados() returns table (tabela text, n bigint, h text) language sql as $f$
  select 'apontamentos_producao', count(*), md5(coalesce(string_agg(to_jsonb(t)::text, '|' order by t.id), '')) from public.apontamentos_producao t
  union all select 'apontamento_paradas', count(*), md5(coalesce(string_agg(to_jsonb(t)::text, '|' order by t.id), '')) from public.apontamento_paradas t
  union all select 'ocorrencias_maquina', count(*), md5(coalesce(string_agg(to_jsonb(t)::text, '|' order by t.id), '')) from public.ocorrencias_maquina t
  union all select 'apontamento_producao_historico', count(*), md5(coalesce(string_agg(to_jsonb(t)::text, '|' order by t.id), '')) from public.apontamento_producao_historico t
  union all select 'apontamento_regularizacao_historica', count(*), md5(coalesce(string_agg(to_jsonb(t)::text, '|' order by t.id), '')) from public.apontamento_regularizacao_historica t
  union all select 'registro_versoes', count(*), md5(coalesce(string_agg(to_jsonb(t)::text, '|' order by t.id), '')) from public.registro_versoes t;
$f$;
create or replace function pg_temp.mesmos_dados(p_a text, p_b text) returns boolean language sql as $f$
  select not exists ((select tabela, n, h from retrato where etapa = p_a except select tabela, n, h from retrato where etapa = p_b)
              union all (select tabela, n, h from retrato where etapa = p_b except select tabela, n, h from retrato where etapa = p_a));
$f$;
create or replace function pg_temp.dif(p_a text, p_b text) returns setof text language sql as $f$
  (select '-' || item from imp where etapa = p_a except select '-' || item from imp where etapa = p_b)
  union all (select '+' || item from imp where etapa = p_b except select '+' || item from imp where etapa = p_a);
$f$;

-- ===== 0) estado de PROD em 16/12 (V15-4 + R2), antes da D3 =====
select 'R2_APLICADA|' || (to_regprocedure('public.pode_ver_custo_operacional()') is not null);
insert into imp select 'C0', item from pg_temp.impressao();
insert into retrato select 'S0', * from pg_temp.dados();
create temp table hist_antigo as select id from public.apontamento_producao_historico;
select 'HIST_ANTIGO|' || count(*) || '|sem_vinculo=' || count(*) filter (where h.apontamento_id is null)
  from public.apontamento_producao_historico h;
create temp table alvo as select
  (select a.id from apontamentos_producao a join produtos p on p.id = a.produto_id and p.ativo
    where a.status = 'produzindo' and a.data <= current_date - 20 and a.funcionario_id is not null
      and exists (select 1 from funcionarios f where f.id = a.funcionario_id) order by a.data desc, a.id limit 1) velho,
  (select a.id from apontamentos_producao a join produtos p on p.id = a.produto_id and p.ativo join maquinas m on m.id = a.maquina_id and m.ativo
     join funcionarios f on f.id = a.funcionario_id and f.ativo
    where a.data = date '2026-11-05' and a.status = 'produzindo' and a.etapa_id is not null order by a.id limit 1) regul,
  (select id from motivos_parada where ativo and vinculavel_ocorrencia order by id limit 1) motivo_oc;
grant select on alvo to public;

-- ===== 1) APLICAR a D3 =====
\i :migracao
insert into imp select 'C1', item from pg_temp.impressao();
insert into retrato select 'S1', * from pg_temp.dados();
select pg_temp.chk((select count(*) from (select pg_temp.dif('C0', 'C1')) x) > 0, 'APLICAR: catálogo mudou (D3 no ar)');
select pg_temp.chk(not exists (select 1 from public.apontamento_producao_historico h join hist_antigo o using (id) where h.apontamento_ref is not null or h.txid is not null),
  'APLICAR: histórico antigo SEM vínculo inventado (apontamento_ref e txid nulos nas ' || (select count(*) from hist_antigo) || ' linhas antigas)');
select pg_temp.chk((select count(*) from public.registro_versoes where txid is not null or origem is not null) = 0,
  'APLICAR: trilha antiga sem origem/txid inventados');
select pg_temp.chk(pg_temp.mesmos_dados('S0', 'S1') is not null
  and (select bool_and(a.n = b.n) from retrato a join retrato b using (tabela) where a.etapa = 'S0' and b.etapa = 'S1'),
  'APLICAR: nenhuma linha criada ou apagada pela migration (6 tabelas)');

-- ===== 2) gravações reais com a D3 no ar (telas = RPCs, com o JWT dos operadores reais e do admin) =====
do $$ declare a alvo; e record; r record; v text; begin
  select * into a from alvo; select * into e from esc15;
  select * into r from apontamentos_producao where id = a.velho;
  perform pg_temp.via('comum2', 'POST', '/rpc/editar_apontamento_producao',
    format('(select ''ok|'' || x.id from public.editar_apontamento_producao(%L,%L,%L,%s,%s,''ciclo: edição com D3'') x)', r.id, r.produto_id, r.funcionario_id, r.quantidade_produzida + 1, r.quantidade_refugo));
  perform pg_temp.via('comum', 'POST', '/rpc/registrar_apontamento_producao_retroativo',
    format('(select ''ok|'' || x.id from public.registrar_apontamento_producao_retroativo(%L,%L,%L,10,0,%L,%L,''m1'',''ciclo retro'',%L::jsonb) x)',
      e.maq, e.prod, e.func, '00000000-0000-4000-8000-0000000c1c01', e.dia, jsonb_build_array(jsonb_build_object('motivo_id', e.motivo, 'minutos', 5, 'descricao', 'ciclo parada'))));
  select * into r from apontamentos_producao where id = a.regul;
  perform pg_temp.via('admin', 'POST', '/rpc/regularizar_apontamento_historico',
    format('(select ''ok|'' || (x ->> ''acao'') from public.regularizar_apontamento_historico(%L,%L,%L,%L,%L,%s,%s,%L,%L,false) x)',
      r.data, r.periodo_id, r.maquina_id, r.funcionario_id, r.produto_id, r.quantidade_produzida + 1, r.quantidade_refugo, r.etapa_id, r.id));
  v := pg_temp.via('comum', 'POST', '/rpc/abrir_ocorrencia_maquina',
    format('(select ''ok|'' || x.id from public.abrir_ocorrencia_maquina(%L,%L,%L,%L,''ciclo ocorrência'') x)', e.maq, e.prod, e.func, a.motivo_oc));
  perform pg_temp.via('comum', 'POST', '/rpc/encerrar_ocorrencia_maquina',
    format('(select ''ok|'' || x.id from public.encerrar_ocorrencia_maquina(%L,''ciclo solução'') x)', nullif(split_part(v, '|', 2), '')));
  perform pg_temp.via('admin', 'POST', '/rpc/excluir_apontamento_producao',
    format('(select ''ok|'' || coalesce(public.excluir_apontamento_producao(%L, ''ciclo: excluído com D3'')::text, ''''))',
      (select id from apontamentos_producao where idempotency_key = '00000000-0000-4000-8000-0000000c1c01')));
end $$;
insert into retrato select 'S2', * from pg_temp.dados();
create temp table hist_d3 as select id, motivo, apontamento_ref, txid from public.apontamento_producao_historico where id not in (select id from hist_antigo);
create temp table trilha_d3 as select id, tabela, op, origem, ator_papel, autorizacao from public.registro_versoes where origem is not null;
select pg_temp.chk((select count(*) from hist_d3) >= 2 and (select count(*) from hist_d3 where motivo = 'ciclo: excluído com D3' and apontamento_ref is not null) = 1,
  'COM D3: histórico novo gravado (' || (select count(*) from hist_d3) || ' linhas), exclusão com motivo e vínculo preservado');
select pg_temp.chk((select count(*) from trilha_d3 where tabela = 'apontamento_paradas') >= 1 and (select count(*) from trilha_d3) >= 4,
  'COM D3: trilha com origem gravada (' || (select count(*) from trilha_d3) || ' versões; paradas incluídas)');
select 'AUD_COM_D3|' || pg_temp.valor_como('admin', '(select string_agg(k || ''='' || n, ''; '' order by k) from (select tipo || ''|'' || tabela || ''|'' || origem || ''|motivo='' || (motivo is not null) k, count(*) n
  from public.auditoria_apontamentos where txid = txid_current() group by 1) x)', false);

-- ===== 3) REVERTER =====
\i :reverter
insert into imp select 'C2', item from pg_temp.impressao();
insert into retrato select 'S3', * from pg_temp.dados();
select 'DIF_REVERSAO|' || d from pg_temp.dif('C0', 'C2') d order by 1;
select pg_temp.chk((select array_agg(substr(d, 2) order by d) from pg_temp.dif('C0', 'C2') d) is null
                or (select count(*) from pg_temp.dif('C0', 'C2')) = 2
                   and (select bool_and(d like '_CON|registro_versoes|registro_versoes_tabela_check|%') from pg_temp.dif('C0', 'C2') d),
  'REVERTER: catálogo = o de antes da D3 (' || (select count(*) from imp where etapa = 'C0') || ' itens); única diferença aceita: constraint da trilha NOT VALID');
select pg_temp.chk((select convalidated = false and pg_get_constraintdef(oid) like '%apontamentos_producao%' and pg_get_constraintdef(oid) not like '%apontamento_paradas%'
                      from pg_constraint where conname = 'registro_versoes_tabela_check'),
  'REVERTER: constraint volta à lista ORIGINAL (NOT VALID só para manter as linhas de paradas gravadas com a D3)');
select pg_temp.chk(pg_temp.mesmos_dados('S2', 'S3'), 'REVERTER: NENHUM dado perdido ou alterado (6 tabelas, linhas inteiras, inclusive a trilha e o histórico gravados com a D3)');
select pg_temp.chk((select count(*) from public.apontamento_producao_historico h join hist_d3 d using (id) where h.motivo is not distinct from d.motivo and h.apontamento_ref is not distinct from d.apontamento_ref) = (select count(*) from hist_d3),
  'REVERTER: motivo e vínculo das linhas gravadas com a D3 continuam lá');

-- ===== 4) operação com a D3 revertida (= hoje): tela antiga sem motivo, gravação direta volta a valer =====
do $$ declare a alvo; e record; r record; begin
  select * into a from alvo; select * into e from esc15;
  select * into r from apontamentos_producao where id = a.velho;
  perform pg_temp.via('comum2', 'POST', '/rpc/editar_apontamento_producao',
    format('(select ''ok|'' || x.id from public.editar_apontamento_producao(%L,%L,%L,%s,%s,''ciclo: edição revertida'') x)', r.id, r.produto_id, r.funcionario_id, r.quantidade_produzida + 1, r.quantidade_refugo));
  perform pg_temp.via('comum', 'POST', '/rpc/registrar_apontamento_producao_retroativo',
    format('(select ''ok|'' || x.id from public.registrar_apontamento_producao_retroativo(%L,%L,%L,11,0,%L,%L,''m2'',''ciclo retro 2'',''[]''::jsonb) x)',
      e.maq, e.prod, e.func, '00000000-0000-4000-8000-0000000c1c02', e.dia));
  perform pg_temp.via('admin', 'POST', '/rpc/excluir_apontamento_producao',
    format('(select ''ok|'' || coalesce(public.excluir_apontamento_producao(%L)::text, ''''))',
      (select id from apontamentos_producao where idempotency_key = '00000000-0000-4000-8000-0000000c1c02')));
end $$;
select pg_temp.chk(has_table_privilege('authenticated', 'public.apontamentos_producao', 'update'), 'REVERTIDO: permissões de hoje de volta (UPDATE direto aberto como hoje)');
insert into retrato select 'S4', * from pg_temp.dados();

-- ===== 5) REAPLICAR =====
\i :migracao
insert into imp select 'C3', item from pg_temp.impressao();
insert into retrato select 'S5', * from pg_temp.dados();
select 'DIF_REAPLICAR|' || d from pg_temp.dif('C1', 'C3') d order by 1;
select pg_temp.chk(not exists (select 1 from pg_temp.dif('C1', 'C3')),
  'REAPLICAR: catálogo idêntico ao da 1ª aplicação (' || (select count(*) from imp where etapa = 'C1') || ' itens)');
select pg_temp.chk(pg_temp.mesmos_dados('S4', 'S5'), 'REAPLICAR: NENHUM dado perdido ou alterado (6 tabelas)');
select pg_temp.chk(pg_temp.valor_como('admin', '(select count(*) from public.auditoria_apontamentos a where a.tipo = ''EXCLUSAO'' and a.tabela = ''apontamentos_producao'' and a.motivo = ''ciclo: excluído com D3'')', false)::int = 1,
  'REAPLICAR: a view volta a mostrar a exclusão gravada na 1ª aplicação, com o motivo');
select pg_temp.chk(not exists (select 1 from public.apontamento_producao_historico h join hist_antigo o using (id) where h.apontamento_ref is not null or h.txid is not null),
  'REAPLICAR: histórico antigo continua sem vínculo inventado');

-- ===== 6) gravações depois de reaplicar =====
do $$ declare e record; begin
  select * into e from esc15;
  perform pg_temp.via('comum', 'POST', '/rpc/registrar_apontamento_producao_retroativo',
    format('(select ''ok|'' || x.id from public.registrar_apontamento_producao_retroativo(%L,%L,%L,12,0,%L,%L,''m1'',''ciclo retro 3'',''[]''::jsonb) x)',
      e.maq, e.prod, e.func, '00000000-0000-4000-8000-0000000c1c03', e.dia));
end $$;
select pg_temp.chk(pg_temp.via('admin', 'POST', '/rpc/excluir_apontamento_producao',
    format('(select ''ok|'' || coalesce(public.excluir_apontamento_producao(%L)::text, ''''))', (select id from apontamentos_producao where idempotency_key = '00000000-0000-4000-8000-0000000c1c03'))) like 'ERRO[P0001]: MOTIVO_EXCLUSAO_OBRIGATORIO%',
  'REAPLICADO: exclusão sem motivo recusada');
select pg_temp.chk(pg_temp.via('admin', 'POST', '/rpc/excluir_apontamento_producao',
    format('(select ''ok|'' || coalesce(public.excluir_apontamento_producao(%L, ''ciclo: reaplicado'')::text, ''''))', (select id from apontamentos_producao where idempotency_key = '00000000-0000-4000-8000-0000000c1c03'))) like 'ok|%',
  'REAPLICADO: exclusão com motivo gravada');
select pg_temp.chk(not has_table_privilege('authenticated', 'public.apontamentos_producao', 'update') and not has_table_privilege('authenticated', 'public.apontamento_paradas', 'insert')
               and not has_table_privilege('authenticated', 'public.apontamento_producao_historico', 'insert'),
  'REAPLICADO: gravação direta pela API fechada de novo (a recusa 42501 com o JWT real está provada no 01 e no 02)');
select 'RESUMO|historico_antigo=' || (select count(*) from hist_antigo) || '|historico_novo=' || (select count(*) from public.apontamento_producao_historico where id not in (select id from hist_antigo))
  || '|trilha_com_origem=' || (select count(*) from public.registro_versoes where origem is not null);
rollback;
