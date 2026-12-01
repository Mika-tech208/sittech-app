-- Regressão da bateria da Fase 0 COM a proposta aplicada (incluído pelo executar.ps1 nas cópias geradas em saida/regressao/).
-- Os asserts "ACHADO-BASE" da Fase 0 documentam BRECHAS do estado atual; com a proposta eles devem deixar de valer.
-- Aqui eles não abortam o arquivo: viram NOTICE "BRECHA-FECHADA" (esperado) ou "BRECHA-AINDA-ABERTA" (não coberto).
-- Recusa de anon/inativo/sem_perm/estranho que passou a vir com a mensagem da proposta (AUTZ_*) vira NOTICE
-- "RECUSA-MANTIDA-MENSAGEM-NOVA" (continua recusado). Todos os outros asserts (fluxos legítimos, validações,
-- recusas de perfis reais) continuam obrigatórios.
create or replace function pg_temp.chk(ok boolean, msg text) returns void language plpgsql as $f$
begin
  if msg like 'ACHADO-BASE%' then
    if coalesce(ok, false) then raise notice 'BRECHA-AINDA-ABERTA: %', msg; else raise notice 'BRECHA-FECHADA: %', msg; end if;
    return;
  end if;
  -- recusa que continua recusa, só com a mensagem nova da proposta (AUTZ_*), para perfis que DEVEM ser recusados: não é regressão
  if not coalesce(ok, false) and exists (select 1 from (select perfil, retorno from casos order by ordem desc limit 1) u
                                        where u.perfil in ('anon', 'inativo', 'sem_perm', 'estranho') and u.retorno like 'ERRO[42501]: AUTZ_%') then
    raise notice 'RECUSA-MANTIDA-MENSAGEM-NOVA: % || %', msg, (select perfil || ' -> ' || left(retorno, 160) from casos order by ordem desc limit 1);
    return;
  end if;
  if not coalesce(ok, false) then
    raise exception 'FALHOU: % || último retorno: %', msg, (select perfil || ' -> ' || left(retorno, 300) from casos order by ordem desc limit 1);
  end if;
  raise notice 'PASS: %', msg;
end $f$;
