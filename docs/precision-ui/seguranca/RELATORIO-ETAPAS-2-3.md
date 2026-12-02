# Segurança — etapas 2 e 3 em produção (02/12/2026, ~18:50)

## Condições atendidas
1. **Operação encerrada:** último lançamento às 16:55; às 18:49, nenhuma gravação nem sessão ativa nos 30 min anteriores e nenhum evento pendente na Escala.
2. **Produção:** em `6075079`. Desde `a414a62` entraram só as correções autorizadas e a migration da etapa 1; nenhum arquivo visual ou de design system.
3. **Backup:** `C:\dev\backups-prod\antes-etapas2-3-seguranca-20261202-1849`. Reversões testadas: `etapa3-reversao.sql` e depois `etapa2-reversao.sql` (também em `supabase/rollbacks/`).
4. **Etapa 2** aplicada sozinha. PROD ficou idêntico ao estado testado (1.237 itens, 0 diferenças). Smoke OK.
5. **Etapa 3** aplicada só depois disso. PROD ficou idêntico ao estado testado (1.285 itens, 0 diferenças).
6. **Acessos legítimos:** comprovados pelo estado idêntico ao testado. No isolado, a matriz de segurança passou em 15/15 e os fluxos 01–11 da Fase 0 passaram. Na aplicação real com a proposta completa, 36/36: admin, supervisões, sem permissão, apontamento, previsão, produtos, escala, fechamento e reabertura.
7. **Nenhuma gravação de teste em produção:** 0 gravações desde 18:49; 6.829 apontamentos intactos.
8. **Nenhum comportamento inesperado**, então nenhuma reversão foi necessária.
9. **V15 não publicada.**
10. **Nenhuma mudança visual ou de motor.**

## Vulnerabilidades resolvidas em produção (etapas 1 a 3)

| Vulnerabilidade | Antes | Agora |
|---|---|---|
| V01 roteiro, V02 previsão, V03 turnos e dias úteis (P0) | qualquer ativo gravava | só quem tem o módulo |
| V04 apontamento apagado sem a chave (P0) | DELETE direto liberado | só quem tem o módulo |
| V05 editar apontamento, V06 abrir ocorrência | RPC sem checagem | invólucro com checagem |
| V07 ocorrências e paradas, V08 inserir apontamento, V09 ausência | gravação direta liberada | por módulo |
| V10 autor dos históricos, V11 "quem" na auditoria | falsificáveis | carimbados pelo servidor |
| V12 custo/hora | qualquer ativo, inativo ou conta sem cadastro | checagem; continua liberado para Produção Real, que precisa dele para lançar |
| V13 views de fechamento/WIP | qualquer login | respeitam a RLS |
| V14 catálogos | qualquer ativo gravava | por módulo |
| Risco: `anon` com TRUNCATE e EXECUTE | sim | não |
| Cadastro público | aberto | desligado |

**Riscos remanescentes:**
- **V15**, preço de venda legível: solução pronta na branch `feat/v15-preco-protegido`. Ordem de publicação: views no banco, depois deploy da tela, depois revogação da coluna.
- Quem tem o módulo de Apontamento ainda pode fazer UPDATE direto sem histórico detalhado.
- `obter_indicadores_producao` mostra o custo a quem tem a permissão de histórico sem Financeiro.
- A proteção do último administrador existe só na tela.
- Mensagens novas de recusa (`AUTZ_*`) podem aparecer sem tradução se alguma tela oferecer uma ação que o banco agora recusa. As telas conhecidas já foram corrigidas: Excluir e Reabrir.

**Monitorar** nos próximos dias as queixas de "permissão negada". Se surgirem, aplicar a reversão da etapa 3 (segundos), sem mexer nos dados.
