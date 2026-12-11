-- Evento 06/11 — APLICAR (encerramento administrativo auditado de UM evento).
-- PROD: prod-executar.ps1 -Acao arquivo -Arquivo <este arquivo>   (o script já abre UMA transação (-1) com ON_ERROR_STOP).
-- DEV:  psql -1 -v ON_ERROR_STOP=1 -f <este arquivo>
-- Não tem BEGIN/COMMIT de propósito: a transação é a do psql -1. Qualquer falha da guarda desfaz tudo.
-- Muda SÓ: status erro -> ignorado, processado_em -> agora e o texto "erro" (o erro original fica preservado na íntegra no fim).
-- Não gera Escala, não mexe em fechamentos, períodos, apontamentos, estoques/WIP, planos nem cria regra automática.
do $$
declare
  v_id   constant uuid := '37d19647-f947-4cb7-a3f3-513e8a7cc777';
  v      escala_producao_eventos%rowtype;
  v_n    integer;
  v_txt  text;
begin
  select * into v from escala_producao_eventos where id = v_id for update;
  if not found then raise exception 'GUARDA: evento % não existe', v_id; end if;
  if v.status <> 'erro' or v.tentativas < 3 or v.tipo <> 'fechamento_fisico'
     or md5(v.erro) <> 'a0fcf840c3f5850dbdb955f639647018'
     or v.payload->>'fechamento_id' <> '7f0ebbf0-e4be-4617-9626-cb0ee309ede6' or v.payload->>'data' <> '2026-11-06' then
    raise exception 'GUARDA: estado inesperado (status=%, tentativas=%, tipo=%, md5=%)', v.status, v.tentativas, v.tipo, md5(v.erro);
  end if;
  if not public.escala_operacao_manual() then
    raise exception 'GUARDA: a operação não está em modo manual; não aplicar';
  end if;
  if not exists (select 1 from escala_fechamentos f where f.id = '7f0ebbf0-e4be-4617-9626-cb0ee309ede6'
                   and f.semana_inicio = date '2026-11-02'
                   and f.semana_inicio + 7 <= (now() at time zone 'America/Sao_Paulo')::date) then
    raise exception 'GUARDA: fechamento/semana não confere ou semana ainda não encerrada';
  end if;

  v_txt := 'ENCERRADO ADMINISTRATIVAMENTE em ' || to_char(now() at time zone 'America/Sao_Paulo', 'DD/MM/YYYY HH24:MI') || ' (horário de Brasília).'
    || ' Decisão: Mikael, decisão por escrito em 11/12/2026, executado pelo Claude Code.'
    || ' Data da análise: 11/12/2026.'
    || ' Motivo: Evento histórico analisado, referente a uma semana encerrada, sem impacto operacional atual, cujo plano anterior foi preservado pelo sistema.'
    || ' Evento original: id=' || v.id || '; tipo=' || v.tipo || '; criado_em=' || v.criado_em || '; semana=2026-11-02; payload=' || v.payload::text || '.'
    || ' Estado antes: status=' || v.status || '; tentativas=' || v.tentativas
    || '; iniciado_em=' || coalesce(v.iniciado_em::text, 'null') || '; processado_em_original=' || coalesce(v.processado_em::text, 'null') || '.'
    || ' Estado depois: status=ignorado; tentativas=' || v.tentativas || ' (inalterado).'
    || ' ERRO ORIGINAL (preservado na integra): ' || v.erro;

  update escala_producao_eventos
     set status = 'ignorado', processado_em = now(), erro = v_txt
   where id = v_id and status = 'erro';
  get diagnostics v_n = row_count;
  if v_n <> 1 then raise exception 'GUARDA: % linhas afetadas (esperado 1); nada foi gravado', v_n; end if;

  if exists (select 1 from escala_producao_eventos where status = 'erro' and tentativas >= 3 and tipo <> 'apontamento_periodo') then
    raise notice 'ATENÇÃO: ainda há outros eventos esgotados (não eram esperados).';
  end if;
  raise notice 'OK: 1 evento encerrado (erro -> ignorado), erro original preservado.';
end $$;
