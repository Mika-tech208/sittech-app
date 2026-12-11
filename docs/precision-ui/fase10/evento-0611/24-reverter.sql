-- Evento 06/11 — REVERTER (só se precisar desfazer). PROD: prod-executar.ps1 -Acao arquivo -Arquivo <este arquivo>
-- Volta o evento a status=erro com o erro original e o processado_em original (lidos do próprio texto de auditoria).
-- Efeito colateral conhecido: o aviso vermelho volta a aparecer na tela da Escala (é o estado de antes).
do $$
declare
  v_id  constant uuid := '37d19647-f947-4cb7-a3f3-513e8a7cc777';
  m_err constant text := 'ERRO ORIGINAL (preservado na integra): ';
  v     escala_producao_eventos%rowtype;
  v_err text;
  v_proc timestamptz;
  v_n   integer;
begin
  select * into v from escala_producao_eventos where id = v_id for update;
  if not found or v.status <> 'ignorado' or position(m_err in v.erro) = 0 or v.erro not like 'ENCERRADO ADMINISTRATIVAMENTE%' then
    raise exception 'GUARDA: evento não está no estado encerrado por este procedimento; nada a reverter';
  end if;
  v_err  := substring(v.erro from position(m_err in v.erro) + length(m_err));
  if md5(v_err) <> 'a0fcf840c3f5850dbdb955f639647018' then raise exception 'GUARDA: erro original não confere (md5 %)', md5(v_err); end if;
  v_proc := substring(v.erro from 'processado_em_original=([^;.]+(\.[0-9]+)?[+-][0-9:]+)')::timestamptz;
  if v_proc is null then raise exception 'GUARDA: processado_em original não encontrado no texto'; end if;
  update escala_producao_eventos set status = 'erro', erro = v_err, processado_em = v_proc where id = v_id and status = 'ignorado';
  get diagnostics v_n = row_count;
  if v_n <> 1 then raise exception 'GUARDA: % linhas (esperado 1)', v_n; end if;
  raise notice 'REVERTIDO: status=erro, processado_em=%', v_proc;
end $$;
