# Motores com flags ligadas — só no banco local anonimizado (02/12/2026)

Script: `e2e/motores/validar-motores.mjs`, com `flags-ligar.sql` e `flags-restaurar.sql` (trava `current_database() = 'sittech_e2e'`). Resultados brutos ficam em `e2e/.local/motores-resultado*.json`, fora do git.

**Isolamento comprovado antes de ligar:**
- banco `sittech_e2e`, Postgres sem TCP (só socket);
- o app aponta para o gateway local `127.0.0.1:54321`.

**Flags ligadas**, com os valores originais registrados antes e restaurados depois (conferido 4 de 4):
- `producao_real_modo=ativo`;
- `producao_real_semanas_ativas` e `producao_real_planejador_semanas`, ambas com a semana de 30/11;
- `escala_fechamento_fisico_modo=ativo`.

Depois de restaurar, a geração voltou a ser recusada com 409 (modo manual), como em PROD.

| Verificação | Resultado |
|---|---|
| Gerar escala (admin) | ✅ 200: 208 alocações em 5 dias da semana 30/11 |
| Gerar sem permissão | ✅ 403 |
| Regerar com fechamento físico ativo | Recusado (409): "a programação dos próximos períodos é gerada pelo fechamento do período". **Regra do produto, não defeito** |
| Períodos já iniciados (congelados) | ✅ alocações do passado idênticas antes e depois (mesmo hash) |
| Fechamento da semana 30/11 | Recusado (422 `PERIODO_EM_PLANEJAMENTO`): a semana está em planejamento do produto único, antes da virada. **Regra** |
| Fechamento de 06/11 T2 (semana pós-virada) | Abre ✅ (5 estoques intermediários, 9 postos). Sem apontamentos, recusa (`POSTOS_PENDENTES`) ✅. Com os 9 "sem produção" lançados pela RPC da tela, **grava a contagem** ✅ e o recálculo termina em `ERRO_RECALCULO` |
| Causa do `ERRO_RECALCULO` | O planejador não achou plano executável com as pessoas disponíveis (revezamento) para 06/11 com os dados de hoje. O sistema **não grava plano inválido** e oferece o reenvio. Não é defeito comprovado: é o resultado do motor sobre um estado de um mês atrás |
| Fechamento sem permissão | ✅ 403 |
| Reabrir: sem permissão / supervisão sem `escala_fechamento` | ✅ 403 / 403 |
| Reabrir: com `escala_fechamento` | 422 coerente: "não está CONFIRMADO, use o reenvio". **Não foi possível testar a reabertura de um período CONFIRMADO**, porque nenhum fechamento chegou a CONFIRMADO com os dados atuais |

**Pendência:** validar a reabertura de um período CONFIRMADO e a tela com fechamento físico ligado. Exige um período cujo recálculo seja aprovado, por exemplo um cenário montado para isso na cópia local. Pode ser feito quando a operação decidir religar o fechamento físico.
