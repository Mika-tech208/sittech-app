# Publicação de 15/12/2026: R2 (custos operacionais só para admin, Financeiro e Custo por hora)

Autorização do usuário: 14/12 (noite) e 15/12 (manhã), condicionada à validação dos 13 fluxos do operador e ao fim da operação.

## Verificações realizadas de fato

- **07h40**
  - Investigação das recusas.
  - Correção do cenário de teste (28e90a4).
  - Testes no banco isolado: 41/41, 60/60, 66/66.
  - Impressão de PROD = `apos-v15-1-v15-4.txt` (0 diferenças).
  - Ensaio de aplicação e reversão no DEV, com a transação desfeita.
- **Não realizadas:**
  - conferências de turno das 9h, 13h30 e 16h30;
  - rodada das 10h.

  A sessão ficou parada entre ~07h40 e 19h05, sem disparar a espera. Compensação:
  - conferência do dia inteiro às 19h05;
  - testes com o relógio de teste do sistema fixado em 15/12 10:30.

  Detalhes em `R2-FLUXOS-OPERADOR-15-12.md`.

## Condições antes de publicar (19h05–19h08)

| Condição | Resultado |
|---|---|
| 41 verificações de custos | 41/41 (`r2/01`) |
| 13 fluxos do operador | GO nos 13; recusas legítimas comprovadas (ver `R2-FLUXOS-OPERADOR-15-12.md`); 02 = 60/60, 03 = 66/66 |
| Estabilidade do dia | 132 lançamentos (média 130,6), último 16:57, todos os ALERTA = 0, 0 eventos pendentes, 0 paradas abertas |
| Fábrica parada | 0 lançamentos e 0 alterações nos últimos 30 min; única sessão = painel da TV |
| Impressão de segurança antes | = `apos-v15-1-v15-4.txt` (1.327, 0 diferenças) |
| Backup | `C:\dev\backups-prod\r2-20261215\backup-1915` (public 5.501 KB + migrations/cron 149 KB) |
| Reversão | ensaiada no banco isolado (catálogo idêntico) e no DEV (igual, salvo a ordem das entradas na ACL de `obter_paradas_producao`) |
| Arquivos | aplicar = md5 e541922b, reverter = md5 9216b54a (= pacote aprovado) |

## Aplicação

- **Quando:** 15/12/2026 19:08:28.
- **Como:** `prod-executar.ps1 -Acao arquivo`, transação única. Saída sem erro (DO, CREATE/ALTER FUNCTION, REVOKE/GRANT, COMMENT).

## Depois da publicação

- **Impressão de segurança:** igual a `esperado-prod/apos-v15-1-v15-4-r2.txt`, com 1.333 itens e 0 diferenças.
- **Integridade:** fotografia antes, depois e às 19h14, **idêntica** (contagem + md5) em:
  - preços e custos congelados dos 8.053 apontamentos;
  - colunas de trabalho;
  - preços de produtos e da previsão;
  - histórico, regularizações, paradas, ocorrências, ausências;
  - custos de funcionários;
  - versões do plano da Escala.

  Nenhum registro foi alterado.
- **Smoke por papel simulado** (só leitura; mesmo mecanismo da API do navegador: papel `authenticated` + JWT real):
  - **os 2 operadores:**
    - `pode_ver_custo_operacional` = false;
    - leitura direta das 3 colunas de custo → 42501;
    - `calcular_custo_hora_operacao_vigente` → 42501;
    - indicadores e paradas recusados por falta da chave de histórico (como antes);
    - colunas de trabalho legíveis (829 apontamentos em 7 dias);
  - **admin:**
    - `pode_ver_custo_operacional` = true;
    - indicadores 30 dias: 2.767 linhas, 1.522 com custo; paradas: 2 com custo;
    - **resultado da RPC = núcleo sem filtro**, para indicadores e paradas em 60 dias: os valores continuam corretos;
    - a leitura direta das colunas de custo também passa a dar 42501 para o admin. É o esperado: o app lê pelas RPCs.
  - **Financeiro:** não há conta Financeiro em PROD; coberto pelo perfil sintético `so_financeiro` no `r2/01`.
- **Telas** (Chrome, admin, PROD; 0 erros no console):
  - Produtividade/Economia mostra os custos (custo total R$ 17.793,21; custo médio por peça);
  - Paradas, Desvios, Funcionários, Visão geral, Validação, Faltas e Ausências, Apontamentos realizados, Relatórios (PDFs semanais), Previsão semanal e Capacidade abrem normalmente;
  - Apontamento: período T3 de hoje com 22 de 22 máquinas apontadas.
- **Observações** (já existiam; sem relação com a R2):
  - fora do horário de trabalho, a tela de Apontamento fica em "Carregando os postos programados…", porque não há período atual;
  - a Capacidade e a Validação mostram "nenhum item previsto" para a semana de 14/12.
- **Alertas às 19h14:** todos 0; R2 aplicada = true.
- **Repositório:**
  - PR #42 (5bdcf7f): migration movida sem alteração para `supabase/migrations` + LEIA-ME;
  - deploy Vercel: success;
  - rc3: 08a8024.

## Limitações

- Não houve teste na tela com uma conta de operador em PROD: não há usuário de teste em PROD, e não se usam contas reais.
  - A prova para o operador é o smoke por papel simulado, que é o mesmo caminho da API.
  - Há também os testes isolados com os perfis idênticos aos de PROD.
- O B26 (reteste pós-R2 da auditoria) fica para a D3 de 16/12.

## Reversão

- **Script:** `C:\dev\backups-prod\r2-20261215\reverter.sql` (= `supabase/rollbacks/20261203120200_…`), via `prod-executar.ps1 -Acao arquivo`.
- **Depois de reverter:** a impressão deve voltar a `apos-v15-1-v15-4.txt`.
- **Ordem:** reverter antes de qualquer reversão da V15-4.
