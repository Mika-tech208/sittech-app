select p.semana_inicio, count(*) itens, count(distinct i.registrado_em) reg_distintos, count(*) filter (where i.registrado_em is null) reg_nulos,
  count(distinct i.created_at) criado_distintos
from previsoes p join previsao_itens i on i.previsao_id=p.id and i.tipo='previsto' group by 1 order by 1;
select column_name from information_schema.columns where table_name='previsao_itens' order by ordinal_position;
