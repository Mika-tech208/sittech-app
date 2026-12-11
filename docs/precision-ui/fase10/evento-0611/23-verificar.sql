-- Evento 06/11 — VERIFICAR depois de aplicar (somente leitura). PROD: prod-leitura.ps1 -Arquivo <este arquivo> -SoValores
select case when status = 'ignorado' and tentativas >= 3 then 'OK' else 'FALHA' end
       || ' evento: status=' || status || ' tentativas=' || tentativas || ' processado_em=' || processado_em
  from escala_producao_eventos where id = '37d19647-f947-4cb7-a3f3-513e8a7cc777';
-- Só ASCII nos literais: o prod-leitura.ps1 reconverte acentos do arquivo (literal 'decisão' chega com 10 bytes) e dava FALHA falso em 11/12.
select case when position('por escrito em 11/12/2026, executado pelo Claude Code' in erro) > 0
             and position('referente a uma semana encerrada, sem impacto operacional atual, cujo plano anterior foi preservado pelo sistema.' in erro) > 0
             and md5(substring(erro from position('ERRO ORIGINAL (preservado na integra): ' in erro) + length('ERRO ORIGINAL (preservado na integra): '))) = 'a0fcf840c3f5850dbdb955f639647018'
        then 'OK' else 'FALHA' end || ' auditoria no registro (autor, motivo e erro original idêntico ao de antes)'
  from escala_producao_eventos where id = '37d19647-f947-4cb7-a3f3-513e8a7cc777';
select case when count(*) = 0 then 'OK' else 'FALHA' end || ' avisos vermelhos (esgotados) restantes: ' || count(*)
  from escala_producao_eventos where status = 'erro' and tentativas >= 3 and tipo <> 'apontamento_periodo';
select 'contagem por status: ' || string_agg(status || '=' || n, ', ' order by status)
  from (select status, count(*) n from escala_producao_eventos group by status) s;
select 'texto gravado: ' || erro from escala_producao_eventos where id = '37d19647-f947-4cb7-a3f3-513e8a7cc777';
