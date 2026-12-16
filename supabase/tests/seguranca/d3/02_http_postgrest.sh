#!/bin/bash
# D3 (Fase 10) — prova por HTTP REAL (PostgREST local, porta 54333 do bloco D3) com o JWT do operador A (chave
# escala_fechamento), do admin e de serviço (service_role). Fase A: cópia = PROD hoje. Fase B: cópia + D3.
# Segredo JWT gerado na hora, só em /tmp, nunca versionado. Saída só com status HTTP, códigos e contagens.
# Uso (WSL): bash 02_http_postgrest.sh   [BASE=sittech_f10_aud_r2 para a base com R2]
set -e
D=$(cd "$(dirname "$0")" && pwd); S=$D/../../..
MIG=$S/migrations/20261211100000_seguranca_d3_auditoria_apontamentos.sql
BASE=${BASE:-sittech_f10_aud_base}; PORTA=54333; PGR=${PGR:-$HOME/pg-isolado-fase0/bin/postgrest}
Q="psql -X -q -At -h /tmp -p 55432 -U postgres"
SEG=$(python3 -c 'import secrets;print(secrets.token_hex(32))')
mkdir -p "$D/saida"; OUT="$D/saida/02_http_$BASE.log"; : > "$OUT"

jwt() { python3 - "$SEG" "$1" "$2" <<'PY'
import sys,json,hmac,hashlib,base64,time
k,sub,role=sys.argv[1],sys.argv[2],sys.argv[3]
b=lambda x: base64.urlsafe_b64encode(x).rstrip(b'=').decode()
c={"role":role,"exp":int(time.time())+3600}
if sub: c["sub"]=sub
h=b(json.dumps({"alg":"HS256","typ":"JWT"}).encode()); p=b(json.dumps(c).encode())
print(h+'.'+p+'.'+b(hmac.new(k.encode(),(h+'.'+p).encode(),hashlib.sha256).digest()))
PY
}
req() { # metodo rota corpo -> "status|corpo curto"
  local r; r=$(curl -s -o /tmp/d3-resp.json -w '%{http_code}' -X "$1" "http://127.0.0.1:$PORTA$2" -H "Authorization: Bearer $TOK" -H 'Content-Type: application/json' -H 'Prefer: return=minimal' -H 'Prefer: count=exact' ${3:+-d "$3"})
  echo "$r|$(head -c 110 /tmp/d3-resp.json | tr -d '\n' | sed -E 's/[0-9a-f-]{36}/<id>/g')"
}
cnt() { # GET com contagem (Content-Range)
  curl -s -o /dev/null -D - "http://127.0.0.1:$PORTA$1" -H "Authorization: Bearer $TOK" -H 'Prefer: count=exact' -H 'Range: 0-0' | tr -d '\r' | awk -v IGNORECASE=1 '/^HTTP/{s=$2} /^content-range/{c=$2} END{print s "|" c}'
}

for FASE in A B; do
  DB=${BASE}_h$(echo $FASE | tr AB ab)
  $Q -d postgres -c "drop database if exists $DB with (force)" -c "create database $DB template $BASE" >/dev/null
  # auth.uid() do backup local lê só a GUC antiga; aqui usa a definição do Supabase (a de PROD), que também lê request.jwt.claims (PostgREST 16)
  $Q -d $DB -c "create or replace function auth.uid() returns uuid language sql stable as \$\$ select coalesce(nullif(current_setting('request.jwt.claim.sub', true), ''), (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub'))::uuid \$\$" >/dev/null
  [ $FASE = B ] && $Q -d $DB -1 -v ON_ERROR_STOP=1 -f $MIG >/dev/null
  cat > /tmp/d3-pgrst.conf <<CONF
db-uri = "postgres://authenticator@/$DB?host=/tmp&port=55432"
db-schemas = "public"
db-anon-role = "anon"
db-pool = 4
jwt-secret = "$SEG"
server-host = "127.0.0.1"
server-port = $PORTA
log-level = "warn"
CONF
  chmod 600 /tmp/d3-pgrst.conf
  "$PGR" /tmp/d3-pgrst.conf > /tmp/d3-pgrst.log 2>&1 & PID=$!
  for i in $(seq 1 30); do curl -s -o /dev/null "http://127.0.0.1:$PORTA/" && break; sleep 0.5; done
  OPA=$($Q -d $DB -c "select u.auth_user_id from usuarios u where u.ativo and u.papel='usuario' and exists (select 1 from usuario_permissoes p where p.usuario_id=u.id and p.permissao='escala_fechamento') order by u.id limit 1")
  ADM=$($Q -d $DB -c "select auth_user_id from usuarios where ativo and papel='admin' and auth_user_id is not null order by id limit 1")
  TOK=$(jwt "$OPA" authenticated)
  V=$($Q -d $DB -c "select a.id from apontamentos_producao a join produtos p on p.id=a.produto_id and p.ativo where a.status='produzindo' and a.data <= current_date-20 and a.funcionario_id is not null order by a.data desc, a.id limit 1")
  V2=$($Q -d $DB -c "select a.id from apontamentos_producao a where a.status='produzindo' and a.data <= current_date-20 order by a.data desc, a.id offset 3 limit 1")
  PAR=$($Q -d $DB -c "select id from apontamento_paradas order by id limit 1")
  OC=$($Q -d $DB -c "select id from ocorrencias_maquina order by id limit 1")
  MOT=$($Q -d $DB -c "select id from motivos_parada where ativo order by id limit 1")
  read PROD FUNC QP QR < <($Q -F ' ' -d $DB -c "select produto_id, funcionario_id, quantidade_produzida, quantidade_refugo from apontamentos_producao where id='$V'")
  N0=$($Q -d $DB -c "select count(*) from registro_versoes where registro_chave='$V'")
  echo "$FASE|H1 PATCH /apontamentos_producao (quantidade, apontamento de 20+ dias)|$(req PATCH "/apontamentos_producao?id=eq.$V" "{\"quantidade_refugo\": $QR}")" >> "$OUT"
  echo "$FASE|H2 PATCH /apontamentos_producao (preço congelado)|$(req PATCH "/apontamentos_producao?id=eq.$V" '{"valor_unitario_produto_vigente": 1}')" >> "$OUT"
  echo "$FASE|H3 POST /apontamento_producao_historico (forjado)|$(req POST /apontamento_producao_historico "{\"apontamento_id\":\"$V\",\"dados_anteriores\":{},\"dados_novos\":{},\"alterado_por\":\"$($Q -d $DB -c "select id from usuarios where auth_user_id='$OPA'")\",\"motivo\":\"forjado\"}")" >> "$OUT"
  echo "$FASE|H4 POST /rpc/set_config (marcador da regularização)|$(req POST /rpc/set_config '{"setting_name":"app.regularizacao_historica","new_value":"on:1","is_local":true}')" >> "$OUT"
  echo "$FASE|H5 POST /apontamento_paradas (parada forjada)|$(req POST /apontamento_paradas "{\"apontamento_id\":\"$V\",\"motivo_id\":\"$MOT\",\"minutos\":5,\"descricao\":\"forjada\",\"criado_por\":\"$($Q -d $DB -c "select id from usuarios where auth_user_id='$OPA'")\"}")" >> "$OUT"
  echo "$FASE|H6 PATCH /apontamento_paradas|$(req PATCH "/apontamento_paradas?id=eq.$PAR" '{"descricao":"x"}')" >> "$OUT"
  echo "$FASE|H7 PATCH /ocorrencias_maquina|$(req PATCH "/ocorrencias_maquina?id=eq.$OC" '{"descricao":"x"}')" >> "$OUT"
  echo "$FASE|H8 GET /registro_versoes (operador)|$(cnt "/registro_versoes?select=id")" >> "$OUT"
  echo "$FASE|H9 GET /apontamento_producao_historico (operador)|$(cnt "/apontamento_producao_historico?select=id,motivo")" >> "$OUT"
  echo "$FASE|H10 GET /apontamento_paradas (operador, leitura da tela)|$(cnt "/apontamento_paradas?select=minutos")" >> "$OUT"
  echo "$FASE|H11 POST /rpc/editar_apontamento_producao (tela)|$(req POST /rpc/editar_apontamento_producao "{\"p_apontamento_id\":\"$V\",\"p_produto_id\":\"$PROD\",\"p_funcionario_id\":\"$FUNC\",\"p_quantidade_produzida\":$(python3 -c "print($QP+1)"),\"p_quantidade_refugo\":$QR,\"p_motivo\":\"d3 http\"}")" >> "$OUT"
  echo "$FASE|H12 DELETE /apontamentos_producao (operador)|$(req DELETE "/apontamentos_producao?id=eq.$V")" >> "$OUT"
  echo "$FASE|H13 POST /rpc/excluir_apontamento_producao sem motivo (operador)|$(req POST /rpc/excluir_apontamento_producao "{\"p_apontamento_id\":\"$V2\"}")" >> "$OUT"
  TOK=$(jwt "$ADM" authenticated)
  echo "$FASE|H14 GET /apontamento_producao_historico (admin)|$(cnt "/apontamento_producao_historico?select=id,motivo")" >> "$OUT"
  echo "$FASE|H15 POST /rpc/excluir_apontamento_producao sem motivo (admin, chamada da tela antiga)|$(req POST /rpc/excluir_apontamento_producao "{\"p_apontamento_id\":\"$V2\"}")" >> "$OUT"
  if [ $FASE = B ]; then
    echo "$FASE|H16 POST /rpc/excluir_apontamento_producao com motivo (admin, tela nova)|$(req POST /rpc/excluir_apontamento_producao "{\"p_apontamento_id\":\"$V2\",\"p_motivo\":\"d3 http exclusão\"}")" >> "$OUT"
    echo "$FASE|H17 GET /auditoria_apontamentos (admin)|$(cnt "/auditoria_apontamentos?select=tipo")" >> "$OUT"
  fi
  TOK=$(jwt "" service_role)
  echo "$FASE|H18 POST /rpc/escala_sombra_apontamentos (service_role, motor da Escala)|$(req POST /rpc/escala_sombra_apontamentos "{\"p_semana_inicio\":\"$($Q -d $DB -c "select date_trunc('week', current_date)::date")\"}" | cut -c1-4)" >> "$OUT"
  echo "$FASE|H19 POST /rpc/fechar_atrasos_vencidos (service_role, cron)|$(req POST /rpc/fechar_atrasos_vencidos '{}' | cut -c1-4)" >> "$OUT"
  echo "$FASE|H20 PATCH /apontamentos_producao (service_role)|$(req PATCH "/apontamentos_producao?id=eq.$V" "{\"quantidade_refugo\": $QR}")" >> "$OUT"
  echo "$FASE|versões novas no registro automático para o apontamento|$(( $($Q -d $DB -c "select count(*) from registro_versoes where registro_chave='$V'") - N0 ))" >> "$OUT"
  if [ $FASE = B ]; then
    echo "$FASE|origens gravadas (edição pela tela)|$($Q -d $DB -c "select string_agg(distinct coalesce(origem,'null') || ' papel=' || coalesce(ator_papel,'-'), '; ') from registro_versoes where registro_chave='$V' and txid is not null")" >> "$OUT"
    echo "$FASE|view: edição e exclusão (origem + motivo)|$($Q -d $DB -c "select set_config('request.jwt.claims', json_build_object('sub','$ADM','role','authenticated')::text, false) is null; select string_agg(tipo || ' ' || origem || ' motivo=' || coalesce(motivo,'-') || ' papel=' || coalesce(papel,'-'), '; ' order by tipo) from auditoria_apontamentos where registro in ('$V','$V2') and txid is not null and tabela='apontamentos_producao'" | tail -1)" >> "$OUT"
  fi
  kill $PID; wait $PID 2>/dev/null || true
  $Q -d postgres -c "drop database if exists $DB with (force)" >/dev/null
done
rm -f /tmp/d3-pgrst.conf /tmp/d3-resp.json /tmp/d3-pgrst.log
cat "$OUT"
