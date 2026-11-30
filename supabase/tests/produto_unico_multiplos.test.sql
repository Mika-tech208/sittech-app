-- Teste de banco: PRODUTO ÚNICO com mais de um produto (Conector 3/4 + Conector 1"). Termina em ROLLBACK (não deixa nada).
-- Pré-requisitos: migration 20261201100000 aplicada; produtos únicos CONECTOR_3_4_UNICO e CONECTOR_1_UNICO cadastrados (ops 10 e 11); planejamento habilitado.
\set ON_ERROR_STOP on
begin;
create or replace function pg_temp.chk(p_ok boolean, p_msg text) returns void language plpgsql as $$ begin if not coalesce(p_ok, false) then raise exception 'FALHOU: %', p_msg; end if; raise notice 'ok: %', p_msg; end $$;

do $t$
declare
  u34 uuid; u1 uuid; prev uuid; r jsonb; v_n int; v_q numeric; semana date := date '2026-12-07';
  l34c uuid := '27c229d7-f192-41eb-aad1-0c69ece53eba'; l34a uuid := 'a027ac97-ffd1-4834-8ed0-d3a94aac4aee';
  l1c uuid := '447e23d7-5e58-4954-abcb-3b9d86853c3c'; l1a uuid := 'c933d6da-fcee-4605-846e-8f113ec04853';
  it uuid; erro text;
begin
  select produto_id into u34 from produto_canonico where codigo = 'CONECTOR_3_4_UNICO';
  select produto_id into u1 from produto_canonico where codigo = 'CONECTOR_1_UNICO';
  perform pg_temp.chk(u34 is not null and u1 is not null, 'os dois produtos únicos existem');
  perform pg_temp.chk(not exists (select 1 from produto_canonico_problemas(u1)), 'cadastro do Conector 1" sem problemas (grafo/rotas)');
  perform pg_temp.chk((select count(*) from produto_rotas where produto_id = u1) = 2, 'Conector 1" tem 2 rotas');
  perform pg_temp.chk((select string_agg(o.nome, ' > ' order by e.ordem) from roteiro_etapas e join operacoes o on o.id = e.operacao_id where e.produto_id = u1)
                      = 'Rosquear + Parafusar > Rosquear > Parafusar > Etiquetar > Embalar', 'etapas do Conector 1" na ordem certa');

  -- Previsão "antiga" (salva antes do planejamento) com os 4 legados: simulada com o bypass das funções de conversão
  insert into previsoes (semana_inicio) values (semana) on conflict do nothing;
  select id into prev from previsoes where semana_inicio = semana;
  delete from previsao_itens where previsao_id = prev;
  perform set_config('sittech.produto_unico_bypass', 'on', true);
  insert into previsao_itens (previsao_id, tipo, produto_id, produto_nome, valor_unitario, quantidade, quantidade_adicional) values
    (prev, 'previsto', l34c, 'Conector 3/4"', 0.1825, 64800, 0), (prev, 'previsto', l34a, 'Conector 3/4" Auto', 0.182, 28500, 0),
    (prev, 'previsto', l1c, 'Conector 1"', 0.1825, 20000, 0), (prev, 'previsto', l1a, 'Conector 1" Auto', 0.1825, 5000, 0);
  insert into previsao_item_maquinas (item_id, etapa_id, maquina_id)
    select i.id, rem.etapa_id, rem.maquina_id from previsao_itens i join roteiro_etapas e on e.produto_id = i.produto_id join roteiro_etapa_maquinas rem on rem.etapa_id = e.id
     where i.previsao_id = prev;
  perform set_config('sittech.produto_unico_bypass', 'off', true);

  -- 1) unificar SÓ o Conector 1"
  r := produto_unico_converter_previsao(prev, null, 'teste', u1);
  perform pg_temp.chk((r ->> 'quantidade')::numeric = 25000, 'Conector 1": 20.000 + 5.000 = 25.000 num item só');
  select count(*), max(quantidade) into v_n, v_q from previsao_itens where previsao_id = prev and produto_id = u1;
  perform pg_temp.chk(v_n = 1 and v_q = 25000, 'item único do Conector 1" gravado');
  perform pg_temp.chk((select count(*) from previsao_itens where previsao_id = prev and produto_id in (l1c, l1a)) = 0, 'legados do Conector 1" saíram da Previsão');
  perform pg_temp.chk((select count(*) from previsao_itens where previsao_id = prev and produto_id in (l34c, l34a)) = 2, 'Conector 3/4 NÃO foi tocado');
  perform pg_temp.chk((select count(*) from previsao_item_maquinas m join previsao_itens i on i.id = m.item_id where i.previsao_id = prev and i.produto_id = u1) = 7,
                      'máquinas dos dois legados nas etapas do único, sem duplicar as comuns (M8, Rosq 6/7, Paraf 10/12, Etiq 15, Emb 17 = 7)');

  -- 2) unificar o resto (sem produto): só o 3/4 ainda tem legados
  r := produto_unico_converter_previsao(prev, null, 'teste');
  perform pg_temp.chk((r ->> 'quantidade')::numeric = 93300 and (r ->> 'produto_canonico_id')::uuid = u34, 'Conector 3/4: 64.800 + 28.500 = 93.300 no produto CERTO');
  perform pg_temp.chk((select count(*) from previsao_itens where previsao_id = prev) = 2, 'Previsão ficou com 2 itens (um por produto único)');
  r := produto_unico_converter_previsao(prev, null, 'teste', u1);
  perform pg_temp.chk((r ->> 'ja_convertida')::boolean, 'unificar de novo é idempotente');

  -- 3) separar SÓ o Conector 1"
  r := produto_unico_reverter_previsao(prev, 'teste', u1);
  perform pg_temp.chk((select count(*) from previsao_itens where previsao_id = prev and produto_id in (l1c, l1a)) = 2
                      and not exists (select 1 from previsao_itens where previsao_id = prev and produto_id = u1), 'separar o Conector 1" restaura os 2 legados dele');
  perform pg_temp.chk(exists (select 1 from previsao_itens where previsao_id = prev and produto_id = u34), 'o item único do 3/4 continua');
  r := produto_unico_reverter_previsao(prev, 'teste');
  perform pg_temp.chk((select count(*) from previsao_itens where previsao_id = prev) = 4, 'separar o resto: volta aos 4 itens originais');

  -- 4) guardas
  begin
    insert into previsao_itens (previsao_id, tipo, produto_id, produto_nome, valor_unitario, quantidade, quantidade_adicional) values (prev, 'previsto', l1c, 'x', 1, 1, 0);
    erro := null;
  exception when others then erro := sqlerrm; end;
  perform pg_temp.chk(erro like 'PRODUTO_LEGADO_APOS_CUTOVER%', 'Previsão nova não aceita mais o legado do Conector 1" (usa o único)');
  begin
    perform produto_unico_ativar(date '2026-12-07', 'teste');
    erro := null;
  exception when others then erro := sqlerrm; end;
  perform pg_temp.chk(erro like 'ATIVAR_MULTIPLOS_PRODUTOS%', 'cutover operacional recusa com 2 produtos únicos');
  begin
    perform produto_unico_converter_previsao(prev, null, 'teste', l1c);
    erro := null;
  exception when others then erro := sqlerrm; end;
  perform pg_temp.chk(erro like 'F2_PRODUTO_NAO_E_UNICO%', 'converter recusa produto que não é único');
end
$t$;
rollback;
