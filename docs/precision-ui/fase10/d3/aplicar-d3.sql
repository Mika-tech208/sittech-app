-- D3 — APLICAR em PROD (16/12). Rodar com prod-executar.ps1 -Acao arquivo (transação ÚNICA, ON_ERROR_STOP: qualquer erro desfaz tudo).
-- Antes: copiar a migration da main publicada para a pasta do backup como d3-migration.sql e conferir o SHA-256 (ver D3-AUDITORIA.md §P5).
-- lock_timeout: se alguma gravação segurar as tabelas por mais de 10 s, a transação aborta e NADA é aplicado (repetir depois).
set local lock_timeout = '10s';
set local statement_timeout = '120s';
\ir d3-migration.sql
