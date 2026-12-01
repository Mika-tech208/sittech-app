-- Matriz de segurança medida: perfil × recurso × operação → permissão EFETIVA (medida) vs ESPERADA (regra de negócio).
-- Incluído por 01 (estado atual) e 02 (com a proposta). Requer a variável psql :fase ('hoje' ou 'proposta').
-- Cada sonda roda como o perfil e é DESFEITA na hora (subtransação). Linhas de saída: MAT|...
-- Sem dados pessoais: retornos têm UUIDs encurtados e nenhum nome.

-- ---------- amostras (lidas como superusuário do teste) ----------
create temp table amostra_seg as select
  (select id from roteiro_etapas order by id limit 1) roteiro,
  (select etapa_id from roteiro_etapa_maquinas order by etapa_id, maquina_id limit 1) rem_etapa,
  (select maquina_id from roteiro_etapa_maquinas order by etapa_id, maquina_id limit 1) rem_maq,
  (select id from previsoes order by semana_inicio, id limit 1) prev,
  (select i.id from previsao_itens i join previsoes p on p.id = i.previsao_id order by p.semana_inicio, i.id limit 1) pitem,
  (select o.id from ocorrencias_maquina o where o.encerrada_em is not null order by (exists (select 1 from apontamento_paradas pp where pp.ocorrencia_id = o.id)), o.id limit 1) ocorr,
  (select id from apontamento_paradas order by id limit 1) parada,
  (select a.id from apontamentos_producao a join produtos p on p.id = a.produto_id and p.ativo join funcionarios f on f.id = a.funcionario_id and f.ativo
    where a.status = 'produzindo' and a.data < current_date - 1 and not exists (select 1 from apontamento_paradas pp where pp.apontamento_id = a.id)
    order by a.data desc, a.id limit 1) apont,
  (select id from ausencias_funcionarios order by id limit 1) aus,
  (select id from apontamento_producao_historico order by id limit 1) aph,
  (select id from ausencia_funcionario_historico order by id limit 1) auh,
  (select id from motivos_parada order by id limit 1) motivo,
  (select operacao_id from funcionarios where ativo and operacao_id is not null group by 1 order by count(*) desc, 1 limit 1) op,
  (select id from operacoes order by id limit 1) op_qualquer,
  (select id from configuracoes_empresa order by id limit 1) cfg,
  (select chave from escala_parametros order by chave limit 1) param,
  (select id from produtos order by id limit 1) prod,
  (select id from maquinas order by id limit 1) maq,
  (select id from usuarios where papel = 'admin' and ativo order by id limit 1) admin_uid;
alter table amostra_seg add column prod_op uuid;
update amostra_seg s set prod_op = (select re.produto_id from roteiro_etapas re join produtos p on p.id = re.produto_id and p.ativo where re.operacao_id = s.op order by 1 limit 1);
grant select on amostra_seg to public;

-- colunas graváveis (sem geradas/identity always)
create or replace function pg_temp.cols(t text) returns text language sql as $f$
  select string_agg(quote_ident(column_name), ',' order by ordinal_position) from information_schema.columns
   where table_schema = 'public' and table_name = t and is_generated = 'NEVER' and coalesce(identity_generation, '') <> 'ALWAYS';
$f$;
-- INSERT de uma cópia (linha existente + campos sobrescritos), montado como superusuário
create or replace function pg_temp.ins_copia(t text, p_id uuid, p_over jsonb) returns text language plpgsql as $f$
declare j jsonb;
begin
  execute format('select to_jsonb(x) from public.%I x where id = %L', t, p_id) into j;
  return format('insert into public.%I (%s) select %s from jsonb_populate_record(null::public.%I, %L::jsonb)', t, pg_temp.cols(t), pg_temp.cols(t), t, j || p_over);
end $f$;

-- fixture de período "agora" (abrir ocorrência resolve o período pelo relógio) — igual ao teste 06 da linha de base
do $$ declare v_h time := (now() at time zone 'America/Sao_Paulo')::time; begin
  begin perform * from public.resolver_periodo_por_horario(v_h);
  exception when others then insert into periodos (id, nome, inicio, fim) values ('sg', 'Seg (fixture)', v_h - interval '1 minute', v_h + interval '1 minute'); end;
end $$;
create temp table esc_ocorr as
select m.id maq, re.produto_id prod, (select id from funcionarios where ativo order by id limit 1) func,
       (select id from motivos_parada where ativo and vinculavel_ocorrencia order by id limit 1) motivo
from maquinas m join roteiro_etapa_maquinas rem on rem.maquina_id = m.id join roteiro_etapas re on re.id = rem.etapa_id join produtos p on p.id = re.produto_id and p.ativo
where m.ativo and not exists (select 1 from ocorrencias_maquina o where o.maquina_id = m.id and o.encerrada_em is null)
  and (select count(*) from roteiro_etapas r2 join roteiro_etapa_maquinas x on x.etapa_id = r2.id where r2.produto_id = re.produto_id and x.maquina_id = m.id) = 1
order by m.id, re.produto_id limit 1;
-- semana futura livre para a previsão (igual ao teste 05)
create temp table esc_prev as
select (select (date_trunc('week', max(semana_inicio)) + interval '5 weeks')::date from previsoes) semana, i.produto_id prod, i.produto_nome nome, i.valor_unitario vu
  from previsao_itens i join previsoes p on p.id = i.previsao_id join produtos pr on pr.id = i.produto_id and pr.ativo
 where i.tipo = 'previsto' order by p.semana_inicio desc, i.produto_id limit 1;
-- dia útil futuro sem ausência (igual ao teste 09)
create temp table esc_aus as
select f.id func, d.dia
  from (select id from funcionarios where ativo order by id limit 1) f,
       lateral (select x::date dia from generate_series(current_date + 14, current_date + 60, interval '1 day') x
                 where extract(isodow from x) between 1 and 5 and not exists (select 1 from ausencias_funcionarios a where a.funcionario_id = f.id and a.data = x::date) limit 1) d;
-- máquina ativa sem indisponibilidade aberta (igual ao teste 10)
create temp table esc_rec as
select (select m.id from maquinas m where m.ativo and not exists (select 1 from escala_recurso_indisponivel i where i.maquina_id = m.id and i.liberada_em is null) order by m.id limit 1) maq;

-- ---------- catálogo de sondas ----------
-- chaves: quem DEVERIA conseguir (admin sempre). '{ATIVO}' = qualquer usuário ativo; '{NINGUEM}' = ninguém (nem admin) direto.
-- toleradas: chaves que conseguem hoje por necessidade técnica conhecida (não conta como brecha).
-- corrige: a proposta-correcao.sql pretende fechar esta divergência.
create temp table sondas (id text primary key, recurso text, op text, tipo text, sql text, chaves text[], toleradas text[] default '{}',
                          classe text, prioridade text, corrige boolean, pre_sql text, pos_sql text, evidencia text);
insert into sondas (id, recurso, op, tipo, sql, chaves, toleradas, classe, prioridade, corrige, pre_sql, pos_sql, evidencia)
select v.* from amostra_seg s cross join lateral (values
 ('D01','roteiro_etapas (metas por período)','UPDATE','dml', format('update public.roteiro_etapas set meta_m1 = meta_m1 where id = %L', s.roteiro), '{produtos}'::text[], '{}'::text[], 'Vulnerabilidade comprovada','P0', true, null, null, 'RLS usuario_ativo_full_access (20260901204719); UI exige produtos (ProdutosPage.tsx:241)'),
 ('D02','roteiro_etapa_maquinas (máquinas elegíveis)','DELETE','dml', format('delete from public.roteiro_etapa_maquinas where etapa_id = %L and maquina_id = %L', s.rem_etapa, s.rem_maq), '{produtos}', '{}', 'Vulnerabilidade comprovada','P0', true, null, null, 'idem D01; dispara evento da Escala (trg_escala_roteiro_maquina)'),
 ('D03','previsoes','UPDATE','dml', format('update public.previsoes set id = id where id = %L', s.prev), '{previsao}', '{}', 'Vulnerabilidade comprovada','P0', true, null, null, 'RLS usuario_ativo_full_access; UI exige previsao (PrevisaoSemanalPage.tsx:396)'),
 ('D04','previsao_itens (quantidade/valor_unitario)','UPDATE','dml', format('update public.previsao_itens set valor_unitario = valor_unitario where id = %L', s.pitem), '{previsao}', '{}', 'Vulnerabilidade comprovada','P0', true, null, null, 'idem D03; gatilhos de evento/plano da Escala'),
 ('D05','previsao_itens','DELETE','dml', format('delete from public.previsao_itens where id = %L', s.pitem), '{previsao}', '{}', 'Vulnerabilidade comprovada','P0', true, null, null, 'idem D03'),
 ('D06','periodos (janelas de turno; base do custo/hora)','UPDATE','dml', 'update public.periodos set fim = fim where id = ''m1''', '{custo_hora}', '{}', 'Vulnerabilidade comprovada','P0', true, null, null, 'RLS usuario_ativo_full_access; UI só em CustoHoraPage.tsx:223 (custo_hora)'),
 ('D07','configuracoes_empresa (dias úteis; base do custo/hora)','UPDATE','dml', format('update public.configuracoes_empresa set dias_uteis = dias_uteis where id = %L', s.cfg), '{custo_hora,capacidade}', '{}', 'Vulnerabilidade comprovada','P0', true, null, null, 'UI: CustoHoraPage.tsx:243 (custo_hora), CapacidadeSemanalPage.tsx:447 (capacidade)'),
 ('D08','categorias','INSERT','dml', 'insert into public.categorias (nome) values (''SEG sonda categoria'')', '{financeiro,custo_hora}', '{}', 'Vulnerabilidade comprovada','P2', true, null, null, 'UI: SittechApp.tsx:420/454 (custos)'),
 ('D09','operacoes','INSERT','dml', 'insert into public.operacoes (nome) values (''SEG sonda operacao'')', '{produtos,maquinas,funcionarios,custo_hora}', '{}', 'Vulnerabilidade comprovada','P2', true, null, null, 'UI: ProdutosPage.tsx:162, MaquinasPage.tsx:105, SittechApp.tsx:545'),
 ('D10','operacoes','UPDATE','dml', format('update public.operacoes set nome = nome where id = %L', s.op_qualquer), null, '{}', 'Vulnerabilidade comprovada','P2', true, null, null, 'nenhuma tela altera operação'),
 ('D11','motivos_parada','UPDATE','dml', format('update public.motivos_parada set ativo = ativo where id = %L', s.motivo), null, '{}', 'Vulnerabilidade comprovada','P2', true, null, null, 'nenhuma tela grava motivos'),
 ('D12','ocorrencias_maquina','UPDATE','dml', format('update public.ocorrencias_maquina set descricao = descricao where id = %L', s.ocorr), '{producao_real_ocorrencias}', '{}', 'Vulnerabilidade comprovada','P1', true, null, null, 'RLS usuario_ativo_full_access; UI exige producao_real_ocorrencias'),
 ('D13','ocorrencias_maquina','DELETE','dml', format('delete from public.ocorrencias_maquina where id = %L', s.ocorr), null, '{}', 'Vulnerabilidade comprovada','P1', true, null, null, 'nenhuma tela exclui ocorrência'),
 ('D14','apontamento_paradas','UPDATE','dml', format('update public.apontamento_paradas set descricao = descricao where id = %L', s.parada), '{producao_real_apontamento,producao_real_apontamentos_realizados,producao_real_ocorrencias,producao_real_historico}', '{}', 'Vulnerabilidade comprovada','P1', true, null, null, 'RLS usuario_ativo_full_access'),
 ('D15','apontamentos_producao','INSERT direto','dml', pg_temp.ins_copia('apontamentos_producao', s.apont, jsonb_build_object('id','00000000-0000-4000-8000-00000000e001','idempotency_key','00000000-0000-4000-8000-00000000e002','data','2099-01-05')), '{producao_real_apontamento}', '{}', 'Vulnerabilidade comprovada','P1', true,
     'alter table public.apontamentos_producao disable trigger user', 'alter table public.apontamentos_producao enable trigger user', 'RLS insert = is_usuario_ativo() (20260903140000:80-89); gatilhos desligados só na sonda p/ medir a RLS'),
 ('D16','apontamentos_producao','UPDATE direto','dml', format('update public.apontamentos_producao set quantidade_produzida = quantidade_produzida where id = %L', s.apont), '{producao_real_apontamento,producao_real_apontamentos_realizados}', '{}', 'Vulnerabilidade comprovada','P0', true, null, null, 'RLS update = is_usuario_ativo(); UPDATE direto não grava apontamento_producao_historico'),
 ('D17','apontamentos_producao','DELETE direto','dml', format('delete from public.apontamentos_producao where id = %L', s.apont), '{producao_real_historico}', '{}', 'Vulnerabilidade comprovada','P0', true, null, null, 'RPC excluir_apontamento_producao exige producao_real_historico; RLS delete = is_usuario_ativo()'),
 ('D18','ausencias_funcionarios','INSERT direto','dml', pg_temp.ins_copia('ausencias_funcionarios', s.aus, jsonb_build_object('id','00000000-0000-4000-8000-00000000e003','idempotency_key','00000000-0000-4000-8000-00000000e004','data','2099-01-05')), '{ausencias_funcionarios}', '{}', 'Vulnerabilidade comprovada','P1', true,
     'alter table public.ausencias_funcionarios disable trigger user', 'alter table public.ausencias_funcionarios enable trigger user', 'RPCs exigem ausencias_funcionarios; RLS insert = is_usuario_ativo() (20261005100000:188)'),
 ('D19','apontamento_producao_historico','INSERT com autor de OUTRO usuário','dml', pg_temp.ins_copia('apontamento_producao_historico', s.aph, jsonb_build_object('id','00000000-0000-4000-8000-00000000e005','alterado_por', '00000000-0000-4000-8000-00000000b002', 'motivo','SEG forjado')), '{NINGUEM}', '{}', 'Vulnerabilidade comprovada','P1', true, null, null, 'RLS insert = is_usuario_ativo(); autor livre'),
 ('D20','ausencia_funcionario_historico','INSERT com autor de OUTRO usuário','dml', pg_temp.ins_copia('ausencia_funcionario_historico', s.auh, jsonb_build_object('id','00000000-0000-4000-8000-00000000e006','alterado_por', '00000000-0000-4000-8000-00000000b002', 'motivo','SEG forjado')), '{NINGUEM}', '{}', 'Vulnerabilidade comprovada','P1', true, null, null, 'RLS insert = is_usuario_ativo(); autor livre'),
 ('D21','auditoria','INSERT (evento de login/ação)','dml', 'insert into public.auditoria (quem, acao, usuario_afetado) values (''SEG sonda'', ''SEG sonda'', null)', '{ATIVO}', '{}', 'Configuração intencional','-', false, null, null, 'useAuthSession.ts:163 grava eventos de qualquer usuário logado; falsificação do autor tratada à parte (prova V-AUD)'),
 ('D22','auditoria','TRUNCATE (apaga tudo, ignora RLS)','dml', 'truncate table public.auditoria', '{NINGUEM}', '{}', 'Risco potencial','P2', true, null, null, 'GRANT TRUNCATE a anon/authenticated (default privileges); não exposto pelo PostgREST'),
 ('C01','produtos','UPDATE','dml', format('update public.produtos set nome = nome where id = %L', s.prod), '{produtos}', '{}', 'Controle (sem divergência esperada)','-', false, null, null, 'produtos_admin_write'),
 ('C02','maquinas','UPDATE','dml', format('update public.maquinas set nome = nome where id = %L', s.maq), '{maquinas}', '{}', 'Controle (sem divergência esperada)','-', false, null, null, 'maquinas_admin_write'),
 ('C03','escala_parametros','UPDATE','dml', format('update public.escala_parametros set valor = valor where chave = %L', s.param), null, '{}', 'Controle (sem divergência esperada)','-', false, null, null, 'escala_parametros_admin'),
 ('C04','usuario_permissoes (auto-concessão de financeiro)','INSERT','dml', 'insert into public.usuario_permissoes (usuario_id, permissao) select id, ''financeiro'' from public.usuarios where auth_user_id = auth.uid()', null, '{}', 'Controle (sem divergência esperada)','-', false, null, null, 'usuario_permissoes_admin_write'),
 ('C05','usuarios (auto-promoção a admin)','UPDATE','dml', 'update public.usuarios set papel = ''admin'' where auth_user_id = auth.uid()', null, '{}', 'Controle (sem divergência esperada)','-', false, null, null, 'usuarios_update_admin_only'),
 ('L01','fixed_costs (custos fixos R$)','LER','ler', '(select count(*) from public.fixed_costs)', '{financeiro,custo_hora}', '{}', 'Controle (sem divergência esperada)','-', false, null, null, 'fixed_costs_admin_ou_permissao'),
 ('L02','funcionarios (salário)','LER','ler', '(select count(*) from public.funcionarios)', '{funcionarios,custo_hora}', '{}', 'Controle (sem divergência esperada)','-', false, null, null, 'funcionarios_select_admin_ou_permissao'),
 ('L03','faturamentos','LER','ler', '(select count(*) from public.faturamentos)', '{financeiro}', '{}', 'Controle (sem divergência esperada)','-', false, null, null, 'faturamentos_admin_ou_permissao'),
 ('L04','produtos.valor_unitario (preço)','LER','ler', '(select count(valor_unitario) from public.produtos)', '{produtos,previsao,financeiro}', '{producao_real_apontamento,producao_real_apontamentos_realizados,producao_real_historico,producao_real_ocorrencias}', 'Vulnerabilidade comprovada','P2', false, null, null, 'produtos_select = is_usuario_ativo(); registrar_apontamento_producao_core (invoker) lê o preço para o snapshot'),
 ('L05','previsao_itens.valor_unitario (preço na previsão)','LER','ler', '(select count(valor_unitario) from public.previsao_itens)', '{previsao,financeiro}', '{escala_producao,escala_producao_tv}', 'Vulnerabilidade comprovada','P2', false, null, null, 'SELECT de previsao_itens = is_usuario_ativo()'),
 ('L06','funcionarios_elegibilidade (id/nome/ativo, sem salário)','LER','ler', '(select count(*) from public.funcionarios_elegibilidade)', '{ATIVO}', '{}', 'Configuração intencional','-', false, null, null, 'migration 20260902190000:97 — view mínima para dropdowns de operador'),
 ('L07','escala_fechamento_estado (view)','LER','ler', '(select count(*) from public.escala_fechamento_estado)', '{escala_producao,escala_fechamento,producao_real_apontamento}', '{}', 'Vulnerabilidade comprovada','P2', true, null, null, 'view sem security_invoker; grant a authenticated (20261110100000:558); tabelas de baixo exigem a chave'),
 ('L08','escala_wip_erro (view; saldo físico × estimado)','LER','ler', '(select count(*) from public.escala_wip_erro)', '{escala_producao,escala_fechamento,producao_real_apontamento}', '{}', 'Vulnerabilidade comprovada','P2', true, null, null, 'idem L07'),
 ('L09','escala_contagens_fechamento_para_motor (view)','LER','ler', '(select count(*) from public.escala_contagens_fechamento_para_motor)', '{escala_producao,escala_fechamento,producao_real_apontamento}', '{}', 'Vulnerabilidade comprovada','P2', true, null, null, 'idem L07'),
 ('X01','editar_apontamento_producao (RPC definer)','EXECUTAR','rpc', (select format('(public.editar_apontamento_producao(%L,%L,%L,%s,%s,%L,null,''[]''::jsonb)).id', a.id, a.produto_id, a.funcionario_id, a.quantidade_produzida, a.quantidade_refugo, 'SEG sonda') from apontamentos_producao a where a.id = s.apont),
     '{producao_real_apontamento,producao_real_apontamentos_realizados,producao_real_historico}', '{}', 'Vulnerabilidade comprovada','P1', true, null, null, 'SECURITY DEFINER sem checar chave (gap admitido em 20260917100000:38-49); UI: modal do Painel (apontamento) e Apontamentos realizados'),
 ('X02','abrir_ocorrencia_maquina (RPC definer)','EXECUTAR','rpc', (select format('(public.abrir_ocorrencia_maquina(%L,%L,%L,%L,%L)).id', e.maq, e.prod, e.func, e.motivo, 'SEG sonda') from esc_ocorr e),
     '{producao_real_ocorrencias}', '{}', 'Vulnerabilidade comprovada','P1', true, null, null, 'SECURITY DEFINER sem checar chave; UI exige producao_real_ocorrencias; cria indisponibilidade na Escala'),
 ('X03','upsert_previsao_semana (RPC invoker)','EXECUTAR','rpc', (select format('public.upsert_previsao_semana(%L, %L::jsonb, %L::jsonb, %L::jsonb, %L::jsonb, null)', e.semana,
       json_build_array(json_build_object('produto_id', e.prod, 'produto_nome', e.nome, 'valor_unitario', e.vu, 'quantidade', 1000, 'maquinas_por_etapa', '{}'::json))::text,
       '[]', '[]', json_build_array(e.semana, e.semana + 1, e.semana + 2, e.semana + 3, e.semana + 4)::text) from esc_prev e),
     '{previsao}', '{}', 'Vulnerabilidade comprovada','P0', true, null, null, 'invoker + RLS = usuário ativo; anon tem EXECUTE'),
 ('X04','calcular_custo_hora_operacao_vigente (salários+fixos)','EXECUTAR','rpc', format('public.calcular_custo_hora_operacao_vigente(%L)', s.op),
     '{custo_hora,financeiro,funcionarios}', '{producao_real_apontamento,producao_real_apontamentos_realizados,producao_real_historico,producao_real_ocorrencias}', 'Vulnerabilidade comprovada','P1', true, null, null, 'SECURITY DEFINER sem checagem nenhuma (nem usuário ativo); GRANT a authenticated (20260902180000:161)'),
 ('X05','calcular_valor_atribuido_operacao','EXECUTAR','rpc', format('public.calcular_valor_atribuido_operacao(%L,%L,''m1'')', s.prod_op, s.op),
     '{custo_hora,financeiro,funcionarios}', '{producao_real_apontamento,producao_real_apontamentos_realizados,producao_real_historico,producao_real_ocorrencias}', 'Vulnerabilidade comprovada','P1', true, null, null, 'SECURITY DEFINER sem checagem (20260909150000:54,140)'),
 ('X06','excluir_apontamento_producao (RPC)','EXECUTAR','rpc', format('public.excluir_apontamento_producao(%L)', s.apont), '{producao_real_historico}', '{}', 'Controle (sem divergência esperada)','-', false, null, null, 'checa producao_real_historico'),
 ('X07','registrar_ausencia_funcionario (RPC)','EXECUTAR','rpc', (select format('(public.registrar_ausencia_funcionario(%L,%L,%L,null,null,528,%L,%L)).id', e.func, e.dia, 'falta_dia_inteiro', 'SEG sonda', '00000000-0000-4000-8000-00000000e007') from esc_aus e),
     '{ausencias_funcionarios}', '{}', 'Controle (sem divergência esperada)','-', false, null, null, 'checa ausencias_funcionarios'),
 ('X08','escala_bloquear_recurso (RPC)','EXECUTAR','rpc', (select format('public.escala_bloquear_recurso(%L,%L,%L)', e.maq, 'manutencao', 'SEG sonda') from esc_rec e), '{escala_producao}', '{}', 'Controle (sem divergência esperada)','-', false, null, null, 'escala_pode_operar()')
) v(id, recurso, op, tipo, sql, chaves, toleradas, classe, prioridade, corrige, pre_sql, pos_sql, evidencia);
grant select on sondas to public;
select pg_temp.chk((select count(*) from sondas where sql is null) = 0, 'pré-matriz: todas as sondas montadas (amostras encontradas)');

-- ---------- execução ----------
select set_config('seg.fase', :'fase', true);
create temp table mat (fase text, id text, perfil text, esperado text, efetivo text, retorno text, situacao text, primary key (fase, id, perfil));
do $$
declare s record; p record; v text; v_ef text; v_esp text; v_sit text; v_base numeric;
begin
  for s in select * from sondas order by id loop
    v_base := null;
    -- base como superusuário com as claims do admin (views como funcionarios_elegibilidade filtram por auth.uid())
    if s.tipo = 'ler' then perform pg_temp.claims_de('admin'); execute 'select ' || s.sql into v_base; perform pg_temp.como_teste(); end if;
    for p in select * from perfil_chaves order by perfil loop
      if s.pre_sql is not null then execute s.pre_sql; end if;
      if s.tipo = 'dml' then v := pg_temp.exec_como(p.perfil, s.sql, true);
      else v := pg_temp.valor_como(p.perfil, s.sql, true); end if;
      if s.pos_sql is not null then execute s.pos_sql; end if;
      v_ef := case
        when s.tipo = 'dml' and v like 'ok:%' and s.sql like 'truncate%' then 'PERMITIDO'
        when s.tipo = 'dml' and v like 'ok:%' then case when v = 'ok:0' then 'NEGADO' else 'PERMITIDO' end
        when s.tipo = 'dml' and v like 'ERRO[42501]%' then 'NEGADO'
        when s.tipo = 'dml' then 'PERMITIDO'            -- a RLS deixou passar; quem barrou foi constraint/gatilho de negócio
        when s.tipo = 'ler' and v like 'ERRO%' then 'NEGADO'
        when s.tipo = 'ler' then case when v::numeric > 0 then 'PERMITIDO' else 'NEGADO' end
        when v like 'ERRO%' then 'NEGADO'
        else 'PERMITIDO' end;
      v_esp := case
        when 'NINGUEM' = any(coalesce(s.chaves, '{}')) then 'NEGADO'
        when not p.ativo then 'NEGADO'
        when p.eh_admin then 'PERMITIDO'
        when 'ATIVO' = any(coalesce(s.chaves, '{}')) then 'PERMITIDO'
        when s.chaves && p.chaves then 'PERMITIDO'
        else 'NEGADO' end;
      v_sit := case
        when s.tipo = 'ler' and v_base = 0 then 'NAO VERIFICADO (tabela vazia)'
        when v_ef = v_esp then 'OK'
        when v_ef = 'PERMITIDO' and s.toleradas && p.chaves then 'TOLERADO (técnico)'
        when v_ef = 'PERMITIDO' then s.classe
        else 'MAIS RESTRITIVO QUE O ESPERADO' end;
      if s.tipo = 'rpc' and v ~ '^-?[0-9]+(\.[0-9]+)?$' then v := '<valor numérico oculto>'; end if;
      insert into mat values (current_setting('seg.fase'), s.id, p.perfil, v_esp, v_ef,
        left(regexp_replace(regexp_replace(v, '([0-9a-f]{8})-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}', '\1…', 'g'), '\s+', ' ', 'g'), 140), v_sit);
    end loop;
  end loop;
end $$;
grant select on mat to public;

\echo '== MATRIZ (MAT|fase|id|recurso|operacao|perfil|chaves_do_perfil|esperado|efetivo|situacao|prioridade|corrige|retorno|evidencia) =='
select 'MAT|' || m.fase || '|' || s.id || '|' || s.recurso || '|' || s.op || '|' || m.perfil || '|' ||
       case when pc.eh_admin then 'ADMIN' when not pc.ativo then 'INATIVO/SEM CADASTRO' else coalesce(nullif(array_to_string(pc.chaves, ' '), ''), '(nenhuma)') end || '|' ||
       m.esperado || '|' || m.efetivo || '|' || m.situacao || '|' || case when m.situacao in ('OK','TOLERADO (técnico)') then '-' else s.prioridade end || '|' ||
       case when s.corrige then 'sim' else 'nao' end || '|' || replace(m.retorno, '|', '/') || '|' || s.evidencia
  from mat m join sondas s using (id) join perfil_chaves pc using (perfil)
 order by s.id, array_position(array['anon','inativo','estranho','sem_perm','comum','comum2','admin'], m.perfil) nulls last, m.perfil;
