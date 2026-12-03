-- RUNBOOK V15 — smoke de LEITURA depois de aplicar a V15-1 (e de novo depois da V15-4). SOMENTE LEITURA.
-- Simula, dentro de uma transação SÓ DE LEITURA, o papel do navegador (authenticated) com o JWT de um usuário real
-- escolhido por perfil (o primeiro ativo de cada tipo). Não grava nada: nenhuma RPC de escrita é chamada.
-- Resultado nas linhas "NOTICE:  SMOKE|perfil|item|resultado".
-- Esperado (V15-1): admin/financeiro leem as views com linhas; operador lê as views SEM linhas; leitura da coluna
--   continua funcionando para todos (app atual); obter_indicadores_producao responde para histórico.
-- Esperado (V15-4): leitura direta da coluna de preço = "permission denied" para todos; views iguais ao V15-1.
begin read only;
do $$
declare p record; v text; n bigint;
begin
  for p in
    (select 'admin' perfil, u.auth_user_id from usuarios u where u.ativo and u.papel = 'admin' order by u.nome limit 1)
    union all
    (select 'financeiro', u.auth_user_id from usuarios u join usuario_permissoes up on up.usuario_id = u.id and up.permissao = 'financeiro'
      where u.ativo and u.papel <> 'admin' order by u.nome limit 1)
    union all
    (select 'operador', u.auth_user_id from usuarios u join usuario_permissoes up on up.usuario_id = u.id and up.permissao = 'producao_real_apontamento'
      where u.ativo and u.papel <> 'admin' and not exists (select 1 from usuario_permissoes x where x.usuario_id = u.id and x.permissao in ('financeiro', 'produtos', 'previsao'))
      order by u.nome limit 1)
  loop
    perform set_config('request.jwt.claims', json_build_object('sub', p.auth_user_id, 'role', 'authenticated')::text, true);
    perform set_config('request.jwt.claim.sub', p.auth_user_id::text, true);
    execute 'set local role authenticated';
    begin select count(*) into n from public.produtos_preco_venda; v := n::text; exception when others then v := 'ERRO ' || sqlstate; end;
    raise notice 'SMOKE|%|%|%', p.perfil, 'view produtos_preco_venda (linhas)', v;
    begin select count(*) into n from public.previsao_itens_preco_venda; v := n::text; exception when others then v := 'ERRO ' || sqlstate; end;
    raise notice 'SMOKE|%|%|%', p.perfil, 'view previsao_itens_preco_venda (linhas)', v;
    begin select count(valor_unitario) into n from public.produtos; v := n::text; exception when others then v := 'ERRO ' || sqlstate; end;
    raise notice 'SMOKE|%|%|%', p.perfil, 'coluna produtos.valor_unitario (com valor)', v;
    begin select count(*) into n from (select id, nome, ativo from public.produtos) x; v := n::text; exception when others then v := 'ERRO ' || sqlstate; end;
    raise notice 'SMOKE|%|%|%', p.perfil, 'produtos sem preço (id, nome, ativo)', v;
    begin select count(*) into n from (select id, data, quantidade_produzida from public.apontamentos_producao where data >= current_date - 7) x; v := n::text; exception when others then v := 'ERRO ' || sqlstate; end;
    raise notice 'SMOKE|%|%|%', p.perfil, 'apontamentos 7 dias (sem preço)', v;
    begin v := public.pode_ver_preco_venda()::text; exception when others then v := 'ERRO ' || sqlstate; end;
    raise notice 'SMOKE|%|%|%', p.perfil, 'pode_ver_preco_venda()', v;
    execute 'set local role none'; -- volta ao usuário da sessão (sem sair do modo só leitura)
  end loop;
end $$;
rollback;
