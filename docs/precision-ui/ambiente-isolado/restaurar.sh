#!/bin/bash
# Recria o banco "sittech_isolado" a partir do backup de PROD convertido em SQL. Só no cluster isolado 55432.
set -e
DIR=/mnt/c/dev/pg-isolado-fase0
PS="psql -h /tmp -p 55432 -U postgres -v ON_ERROR_STOP=0 -q"
psql -h /tmp -p 55432 -U postgres -qc "drop database if exists sittech_isolado" -c "create database sittech_isolado"
$PS -d sittech_isolado -v ON_ERROR_STOP=1 -f $DIR/prelude.sql
# remove meta-comandos \restrict do pg_dump 17 que o psql 16 pode não conhecer
sed -e '/^\restrict /d' -e '/^\unrestrict /d' -e 's/^SET transaction_timeout = 0;//' $DIR/public.sql > /tmp/public16.sql
$PS -d sittech_isolado -f /tmp/public16.sql > $DIR/restaurar.log 2>&1 || true
psql -h /tmp -p 55432 -U postgres -d sittech_isolado -v ON_ERROR_STOP=1 -q -c "insert into auth.users(id) select distinct auth_user_id from public.usuarios where auth_user_id is not null on conflict do nothing" -c "alter table only public.usuarios add constraint usuarios_auth_user_id_fkey foreign key (auth_user_id) references auth.users(id) on delete set null" >> $DIR/restaurar.log 2>&1
grep -v "usuarios_auth_user_id_fkey\" violates\|usuarios_auth_user_id_fkey" $DIR/restaurar.log > /dev/null
echo "erros: $(grep -c ERROR $DIR/restaurar.log)"
grep ERROR $DIR/restaurar.log | sort | uniq -c | sort -rn | head -20
psql -h /tmp -p 55432 -U postgres -d sittech_isolado -Atc "select count(*) from pg_tables where schemaname='public'"
