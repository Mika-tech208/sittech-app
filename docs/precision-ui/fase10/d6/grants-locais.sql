-- D6: só nas CÓPIAS locais sittech_f10_desemp_*: o service_role do harness lê todas as tabelas (no Supabase ele já tem esse acesso por padrão;
-- a cópia de PROD restaurada não trouxe esses grants em categorias/configuracoes_empresa e afins). Nenhum dado muda.
grant select on all tables in schema public to service_role;
