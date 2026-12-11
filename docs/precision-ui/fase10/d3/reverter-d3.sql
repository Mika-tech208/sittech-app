-- D3 — REVERTER em PROD. Rodar com prod-executar.ps1 -Acao arquivo (transação única). O app novo pode ficar no ar: ele tolera o banco antigo.
-- Antes: copiar o rollback da main publicada para a pasta do backup como d3-rollback.sql e conferir o SHA-256 (D3-AUDITORIA.md §P5).
set local lock_timeout = '10s';
set local statement_timeout = '120s';
\ir d3-rollback.sql
