#!/bin/bash
Q="psql -h /tmp -p 55432 -U postgres -d sittech_isolado -At"
$Q -c "select conname from pg_constraint where conname='usuarios_auth_user_id_fkey'"
$Q -f /mnt/c/dev/pg-isolado-fase0/schema-digest.sql > /mnt/c/dev/pg-isolado-fase0/digest-isolado.txt
$Q -c "select 'apontamentos_producao',count(*) from apontamentos_producao union all select 'produtos',count(*) from produtos union all select 'previsoes',count(*) from previsoes union all select 'escala_producao_dias',count(*) from escala_producao_dias union all select 'funcionarios',count(*) from funcionarios order by 1"
