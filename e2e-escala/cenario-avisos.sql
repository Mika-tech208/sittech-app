-- Cenário variante SÓ PARA CAPTURA/ESTADO (banco isolado): fila da Escala com 2 alterações pendentes, 1 com erro (nova tentativa)
-- e 1 esgotada (3 tentativas) — mostra os avisos "aguardando recálculo" e "não pôde ser processada".
do $$ begin if current_database() <> 'sittech_e2e_escala' then raise exception 'TRAVA: só em sittech_e2e_escala'; end if; end $$;
begin;
insert into escala_producao_eventos(tipo, previsao_id, payload, status, tentativas, criado_em, erro)
select v.tipo, pv.id, '{}'::jsonb, v.status, v.tent, '2026-12-01 10:10-03', v.erro
from previsoes pv, (values ('ausencia', 'pendente', 0, null), ('previsao', 'pendente', 0, null), ('recurso_bloqueado', 'erro', 1, 'sintético: tempo esgotado'),
                           ('previsao', 'erro', 3, 'sintético: falha repetida')) v(tipo, status, tent, erro)
where pv.semana_inicio = '2026-11-30';
commit;
