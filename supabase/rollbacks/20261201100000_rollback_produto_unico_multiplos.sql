-- Reversão de 20261201100000_produto_unico_multiplos.sql (rodar com psql a partir de supabase/rollbacks/: usa \ir).
-- Volta as funções às versões de 20261115110000 / 20261115120000 / 20261121100000. Não apaga dados.
-- ATENÇÃO: com MAIS DE UM produto único cadastrado, as funções antigas voltam a pegar "o primeiro" produto na conversão da Previsão.
\set ON_ERROR_STOP on
begin;
drop function if exists public.produto_unico_ativar(date, text, boolean);
alter function public.produto_unico_ativar_conector34(date, text, boolean) rename to produto_unico_ativar;
drop function if exists public.produto_unico_unificar_previsao(uuid, uuid);
drop function if exists public.produto_unico_separar_previsao(uuid, uuid);
drop function if exists public.produto_unico_converter_previsao(uuid, numeric, text, uuid);
drop function if exists public.produto_unico_reverter_previsao(uuid, text, uuid);
\ir ../migrations/20261115110000_produto_canonico_conversao.sql
\ir ../migrations/20261115120000_produto_unico_ativacao.sql
commit;
\ir ../migrations/20261121100000_apontamento_produto_unico_modo_manual.sql
delete from supabase_migrations.schema_migrations where version = '20261201100000';
