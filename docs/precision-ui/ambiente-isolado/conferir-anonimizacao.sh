#!/bin/bash
# Conta ocorrências de nomes/e-mails reais (lidos do sittech_isolado) dentro dos dados do sittech_e2e. Não imprime nomes.
umask 077; T=$(mktemp -d)
psql -X -h /tmp -p 55432 -U postgres -d sittech_isolado -Atc "select nome from funcionarios union select nome from usuarios union select split_part(email,'@',1) from usuarios union select split_part(nome,' ',1) from funcionarios union select split_part(nome,' ',1) from usuarios" | awk 'length($0)>=4' > $T/nomes.txt
pg_dump -h /tmp -p 55432 -U postgres -d sittech_e2e --data-only -n public -n auth > $T/e2e.sql
echo "nomes verificados: $(wc -l < $T/nomes.txt)"
echo "ocorrencias no e2e: $(grep -c -i -F -f $T/nomes.txt $T/e2e.sql)"
grep -o -i -F -f $T/nomes.txt $T/e2e.sql | awk '{print length($0)}' | sort | uniq -c | head
rm -rf "$T"
