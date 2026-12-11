#!/bin/bash
# D6 (perfis): cópia base = sittech_isolado (NUNCA alterada) + grants locais + etapas 1–3 + V15-1 e V15-4 (= PROD desde 04/12) + perfis sintéticos.
# V15-4 est� em supabase/pendentes no reposit�rio, mas foi aplicada em PROD em 04/12 (seguranca/APLICACAO-V15-4-04-12.md).
# $1 = worktree de onde vêm as migrations V15 (caminho WSL).
set -e
D=$(cd "$(dirname "$0")" && pwd); WT=$1
P="psql -h /tmp -p 55432 -U postgres -v ON_ERROR_STOP=1 -q"
dropdb --if-exists -h /tmp -p 55432 -U postgres sittech_f10_desemp_base
createdb -h /tmp -p 55432 -U postgres -T sittech_isolado sittech_f10_desemp_base
$P -d sittech_f10_desemp_base -f "$D/../grants-locais.sql"
$P -d sittech_f10_desemp_base -f "$D/auth-uid-local.sql"
for m in migrations/20261202140000_seguranca_etapa1_privilegios.sql migrations/20261202185000_seguranca_etapa2_rpcs_auditoria.sql migrations/20261202185100_seguranca_etapa3_rls_por_modulo.sql migrations/20261203120000_seguranca_v15_1_preco_protegido.sql pendentes/20261203120100_seguranca_v15_4_revogacao_coluna_preco.sql; do
  $P -1 -d sittech_f10_desemp_base -f "$WT/supabase/$m"; echo "aplicada $m"
done
$P -d sittech_f10_desemp_base -A -F ' | ' -f "$D/perfis-sinteticos.sql"
