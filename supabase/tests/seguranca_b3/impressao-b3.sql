-- B3 — impressão de conferência (SOMENTE LEITURA). Esperado ANTES: {postgres=X/postgres,authenticated=X/postgres} | false | true | false
-- Esperado DEPOIS: {postgres=X/postgres,authenticated=X/postgres,service_role=X/postgres} | true | true | false
select (select proacl::text from pg_proc where oid = 'public.escala_wip_modo()'::regprocedure) acl,
       has_function_privilege('service_role', 'public.escala_wip_modo()', 'execute') service_role,
       has_function_privilege('authenticated', 'public.escala_wip_modo()', 'execute') authenticated,
       has_function_privilege('anon', 'public.escala_wip_modo()', 'execute') anon;
