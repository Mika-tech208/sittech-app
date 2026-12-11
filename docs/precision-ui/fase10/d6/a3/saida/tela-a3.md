## main + A3 (tela atual)

perfil | abre | semanas iguais ao admin (quantidades/situação) | ordem = do admin | respostas com chave financeira | chamadas à rota A3 (Cache-Control) | R$/"lucro" na tabela
---|---|---|---|---|---|---
d6-admin | sim | 4/4 | 3/3 | 3 (/rest/v1/funcionarios, /rest/v1/produtos_preco_venda, /rest/v1/previsao_itens_preco_venda) | 0 (—) | 18 células de lucro/hora
d6-so-capacidade | sim | 4/4 | 0/3 | 0 (nenhuma) | 28 (private, no-store, max-age=0) | 0 células de lucro/hora
d6-capac-financeiro | sim | 4/4 | 0/3 | 2 (/rest/v1/produtos_preco_venda, /rest/v1/previsao_itens_preco_venda) | 28 (private, no-store, max-age=0) | 18 células de lucro/hora
d6-capac-previsao | sim | 4/4 | 0/3 | 2 (/rest/v1/produtos_preco_venda, /rest/v1/previsao_itens_preco_venda) | 28 (private, no-store, max-age=0) | 18 células de lucro/hora
d6-operador | não (acesso restrito) | — | — | 0 | 0 | —
d6-so-financeiro | não (acesso restrito) | — | — | 2 | 0 | —

## rc2 + A3 (tela redesenhada)

perfil | abre | semanas iguais ao admin (quantidades/situação) | ordem = do admin | respostas com chave financeira | chamadas à rota A3 (Cache-Control) | R$/"lucro" na tabela
---|---|---|---|---|---|---
d6-admin | sim | 4/4 | 3/3 | 3 (/rest/v1/funcionarios, /rest/v1/produtos_preco_venda, /rest/v1/previsao_itens_preco_venda) | 0 (—) | 18 células de lucro/hora
d6-so-capacidade | sim | 4/4 | 0/3 | 0 (nenhuma) | 28 (private, no-store, max-age=0) | 0 células de lucro/hora
d6-capac-financeiro | sim | 4/4 | 0/3 | 2 (/rest/v1/produtos_preco_venda, /rest/v1/previsao_itens_preco_venda) | 28 (private, no-store, max-age=0) | 0 células de lucro/hora
d6-capac-previsao | sim | 4/4 | 0/3 | 2 (/rest/v1/produtos_preco_venda, /rest/v1/previsao_itens_preco_venda) | 28 (private, no-store, max-age=0) | 0 células de lucro/hora
d6-operador | não (acesso restrito) | — | — | 0 | 0 | —
d6-so-financeiro | não (acesso restrito) | — | — | 2 | 0 | —

Semanas: 02/11, 26/10, 31/08 (com alocação) e 30/11 (rotas alternativas: indicador indisponível para todos). As respostas com chave financeira são leituras REST que o próprio perfil já tinha antes da A3 (Financeiro/Previsão autorizados); a rota A3 não devolve nenhuma.