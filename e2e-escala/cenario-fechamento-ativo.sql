-- Cenário variante SÓ PARA CAPTURA (banco isolado): fechamento físico ATIVO a partir de 01/12 T1. Com isso M1–M3 de 01/12 saem
-- liberados (TRANSIÇÃO) e T1–T3 ficam "ESTIMADO — NÃO LIBERADO" (aguardando o fechamento do período anterior) — mistura de estados real,
-- calculada pela função do banco (escala_periodo_liberacao), sem fechamento inventado. Em PROD este modo está DESLIGADO.
do $$ begin if current_database() <> 'sittech_e2e_escala' then raise exception 'TRAVA: só em sittech_e2e_escala'; end if; end $$;
begin;
update escala_parametros set valor = 'null'::jsonb where chave = 'produto_unico_planejamento_desde';
update escala_parametros set valor = '"ativo"'::jsonb where chave = 'escala_fechamento_fisico_modo';
insert into escala_parametros(chave, valor, grupo) values ('escala_liberacao_desde', '{"data":"2026-12-01","periodo":"t1"}'::jsonb, 'operacional')
  on conflict (chave) do update set valor = excluded.valor;
commit;
