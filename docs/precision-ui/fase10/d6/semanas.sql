select p.semana_inicio, (select count(*) from previsao_itens i where i.previsao_id=p.id and tipo='previsto') itens,
 (select count(distinct produto_id) from previsao_itens i where i.previsao_id=p.id and tipo='previsto') produtos,
 (select count(*) from escala_producao_dias d where d.previsao_id=p.id) dias_escala,
 (select count(*) from previsao_equipe_semana e where e.previsao_id=p.id) equipe
from previsoes p order by 1 desc limit 20;
select max(data), count(*) from apontamentos_producao;
