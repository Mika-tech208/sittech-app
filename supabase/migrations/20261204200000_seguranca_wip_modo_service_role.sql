-- B3 (Fase 9, Frente B): o servidor (service_role) passa a poder LER o modo do estoque intermediário via escala_wip_modo().
-- APLICADO EM PROD em 14/12/2026 17:35 (autorização do usuário de 14/12; backup C:\dev\backups-prod\grant-wip-20261214\backup-1735). Reversão: supabase/rollbacks/ (mesmo nome).
--
-- Defeito: GET /api/escala/wip (src/app/api/escala/wip/route.ts:37) chama escala_wip_modo() com o cliente service_role.
-- Desde a criação da função (20261022100000: "revoke all ... from public, anon; grant ... to authenticated") o service_role
-- nunca teve EXECUTE: a chamada recebe 42501, o erro é ignorado e a rota responde modoWip:false mesmo com wip_modo = 'ativo'
-- (PROD: ativo desde 21/10). Efeito: o bloco "Estoque intermediário" da Previsão fica oculto e os limites não são calculados nessa consulta.
--
-- Menor privilégio:
--  - só EXECUTE desta função, só para service_role (o servidor; BYPASSRLS, já lê escala_parametros direto);
--  - a função só devolve o texto do parâmetro wip_modo (nenhum dado novo);
--  - anon continua SEM e authenticated continua COM (como hoje): nada se amplia para o navegador;
--  - nenhuma flag, parâmetro, motor, tabela wip_* ou saldo muda.
do $$ begin
  if to_regprocedure('public.escala_wip_modo()') is null then raise exception 'B3: escala_wip_modo() não existe'; end if;
  if has_function_privilege('service_role', 'public.escala_wip_modo()', 'execute') then raise exception 'B3 já aplicada'; end if;
end $$;

grant execute on function public.escala_wip_modo() to service_role;
