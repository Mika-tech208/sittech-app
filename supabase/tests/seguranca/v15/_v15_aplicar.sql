-- V15 completo = as DUAS migrations de publicação, exatamente como irão para PROD (cópias byte a byte em migracoes/,
-- conferidas por executar.ps1 contra a branch de segurança). Usado pelos testes 02–08.
\ir migracoes/migrations/20261203120000_seguranca_v15_1_preco_protegido.sql
\ir migracoes/migrations/20261203120100_seguranca_v15_4_revogacao_coluna_preco.sql
