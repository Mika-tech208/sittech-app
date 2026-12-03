# Runbook — publicação da V15 (preço de venda protegido) + proteção financeira do Início

Preparado em 03/12/2026. **Nada foi aplicado em PROD.** Branch `feat/v15-preco-protegido` = `origin/main` 66038eb + V15 (front) + `15737f7` (migrations/reversões) + `63aee5f` (Início). R2: `sec/r2-custos-historico` `b901b83`. Resultados dos testes: `v15-publicacao-resultados.md`. Quem executa: o agente principal, uma etapa por vez, com a autorização do usuário para AQUELA etapa.

| Etapa | O que | Onde | Autorização |
|---|---|---|---|
| 1 | Banco **V15-1** (compatível com o app atual) | migration `supabase/migrations/20261203120000_seguranca_v15_1_preco_protegido.sql` | publicação V15 |
| 2 | Deploy do app (PR da branch `feat/v15-preco-protegido` para `main`) | Vercel | publicação V15 |
| 3 | Turno de validação (app novo + V15-1 em uso real) | — | — |
| 4 | Banco **V15-4** (revogação da coluna de preço) | `supabase/pendentes/20261203120100_seguranca_v15_4_revogacao_coluna_preco.sql` | **autorização futura, separada** |
| (R2) | Custos só para Financeiro/Custo por hora | branch `sec/r2-custos-historico` | **decisão de negócio pendente** |

Ordem obrigatória: 1 → 2 → 3 → 4. O app novo também funciona sem a V15-1 (lê a coluna como hoje), mas a V15-4 **quebra o app antigo** (Produtos e Previsão deixam de carregar para todos): nunca aplicar a 4 com o app antigo no ar.

Ferramentas (já existentes, senha nunca exibida):
- leitura: `powershell -File C:\dev\ferramentas\prod-leitura.ps1 -Arquivo <sql> -SoValores`
- escrita: `powershell -File C:\dev\ferramentas\prod-executar.ps1 -Acao backup|arquivo ...` (transação única; qualquer erro desfaz tudo)

Caminhos abaixo: `SEG = C:\dev\sittech-app\.worktrees\precision-ui-fase0\supabase\tests\seguranca`, `BR = C:\dev\sittech-app\.worktrees\feat-v15\supabase`.

---

## 0. Antes de começar (somente leitura)

1. **PROD continua no estado das etapas 1–3** (conferido em 03/12 15:2x: 1285 itens, 0 diferenças):
   ```powershell
   powershell -File C:\dev\ferramentas\prod-leitura.ps1 -Arquivo "$SEG\impressao-seguranca.sql" -SoValores > prod-antes-v15.txt
   # comparar só as linhas pol|grant|exec|fn|view|trg com $SEG\esperado-prod\apos-etapa-1-2-3.txt  → 0 diferenças
   ```
   Se houver diferença: PARAR (alguém mudou o banco; refazer o esperado antes de seguir).
2. **Operação encerrada** (mesmo critério das etapas 2 e 3):
   ```powershell
   powershell -File C:\dev\ferramentas\prod-leitura.ps1 -Arquivo "$SEG\v15\runbook\01-checar-atividade.sql" -SoValores
   ```
   Seguir só com: 0 apontamentos/histórico/ocorrências/ausências/previsões nos últimos 30 min, 0 eventos da Escala pendentes, 0 sessões ativas. Janela: fora do turno (como nas etapas 2 e 3).

## 1. Etapa V15-1 (banco)

1. **Backup** (nome fixo para achar depois):
   ```powershell
   powershell -File C:\dev\ferramentas\prod-executar.ps1 -Acao backup -Pasta C:\dev\backups-prod\antes-v15-1-preco-AAAAMMDD-HHMM
   ```
2. **Aplicar** (transação única; a migration recusa sozinha se faltar a etapa 2 ou se já estiver aplicada):
   ```powershell
   powershell -File C:\dev\ferramentas\prod-executar.ps1 -Acao arquivo -Arquivo "$BR\migrations\20261203120000_seguranca_v15_1_preco_protegido.sql"
   ```
3. **Comparar a impressão** com o esperado (deve dar **0 diferenças em 1327 itens**):
   ```powershell
   powershell -File C:\dev\ferramentas\prod-leitura.ps1 -Arquivo "$SEG\impressao-seguranca.sql" -SoValores > prod-apos-v15-1.txt
   # comparar (linhas pol|grant|exec|fn|view|trg) com $SEG\esperado-prod\apos-v15-1.txt
   powershell -File C:\dev\ferramentas\prod-leitura.ps1 -Arquivo "$SEG\v15\runbook\03-impressao-colunas-v15.sql" -SoValores
   # esperado na V15-1: todas as linhas "true" (a coluna de preço continua legível)
   ```
   Diferença ≠ 0 → aplicar a reversão da V15-1 (seção 6) e investigar.
4. **Smoke de leitura** (transação só leitura, papel do navegador com usuários reais, nada é gravado):
   ```powershell
   powershell -File C:\dev\ferramentas\prod-leitura.ps1 -Arquivo "$SEG\v15\runbook\02-smoke-leitura-v15.sql" -SoValores
   ```
   Esperado: admin → views com linhas (20 produtos), `pode_ver_preco_venda() = true`; operador → views com **0** linhas, `false`; coluna `produtos.valor_unitario` ainda legível para os dois (= app atual funcionando); apontamentos dos últimos 7 dias legíveis para os dois.
   Leitura de referência ANTES (03/12 15:3x): views inexistentes (42P01), coluna legível (20), 784 apontamentos em 7 dias.
5. App atual no ar continua igual (comprovado localmente, compatibilidade (a): fluxos 16/16, 131 de 132 telas idênticas; a única diferença é o valor atribuído em Paradas para perfil sem preço, que vira "N/A"). Conferir no próximo turno o acompanhamento normal (`acompanhar-autorizacao.ps1`).

## 2. Deploy do app (branch de segurança)

1. Abrir PR de `feat/v15-preco-protegido` para `main` (a branch está rebaseada sobre `origin/main` 66038eb e contém só V15 + Início + as 2 migrations e 2 reversões; **nenhum commit do Precision UI**).
2. Merge e deploy normal da Vercel. Reversão do app: *Instant Rollback* da Vercel para o deploy anterior (o app antigo funciona com a V15-1).
3. Smoke visual logado (admin): Início com o painel financeiro igual ao de antes; Produtos com preço; Previsão com R$; Indicadores > Economia com receita/margem.
4. Smoke com um operador (usuario de apontamento): Produção Real abre; lançar fica para o turno (não lançar dado de teste em PROD).

## 3. Turno de validação (dia seguinte ao deploy)

### 3.1 Consultas de leitura em PROD — 04/12/2026, às 09:00, 13:30 e 16:30 (atualizado 03/12 à noite)

Todas somente leitura, pela ferramenta de sempre. Nesta máquina a política do PowerShell bloqueia `-File` sem `-ExecutionPolicy Bypass` (vale só para o processo; não muda configuração):

```powershell
$SEG = "C:\dev\sittech-app\.worktrees\precision-ui-fase0\supabase\tests\seguranca"
# (1) nos 3 horários — checklist do turno (novo): apontamentos/preço congelado, histórico, ocorrências, previsões, produtos, Escala, erros
& powershell -NoProfile -ExecutionPolicy Bypass -File C:\dev\ferramentas\prod-leitura.ps1 -Arquivo "$SEG\v15\runbook\04-turno-validacao.sql" -SoValores
# (2) nos 3 horários — volume de hoje × média dos 5 dias úteis
& powershell -NoProfile -ExecutionPolicy Bypass -File C:\dev\ferramentas\acompanhar-autorizacao.ps1
# (3) só às 09:00 — smoke por perfil (views, coluna, apontamentos 7 dias) e privilégios por coluna (devem continuar "true" na V15-1)
& powershell -NoProfile -ExecutionPolicy Bypass -File C:\dev\ferramentas\prod-leitura.ps1 -Arquivo "$SEG\v15\runbook\02-smoke-leitura-v15.sql" -SoValores
& powershell -NoProfile -ExecutionPolicy Bypass -File C:\dev\ferramentas\prod-leitura.ps1 -Arquivo "$SEG\v15\runbook\03-impressao-colunas-v15.sql" -SoValores
```

Como ler o `04-turno-validacao.sql` (saída `secao|item|valor`, sem preço/custo/R$):
- **Toda linha com `ALERTA` deve ser 0.** Qualquer valor diferente: anotar os ids da linha "ids com ALERTA", não corrigir nada, avisar o usuário e seguir a seção 6 se for preço congelado errado.
- `0 contexto`: V15-1 = `true`; coluna legível = `true` (V15-4 ainda não aplicada); R2 = `false`.
- `1 apontamentos`: "lançados no dia" deve acompanhar a média (09:00 ≈ faixa "até 09h"; 13:30 ≈ 50–60% da média; 16:30 ≈ 80–90%). Queda forte = possível bloqueio de permissão → olhar os logs do Postgres (painel Supabase, `42501`/`AUTZ_`/`permission denied`).
- `preço congelado = preço vigente` deve ser igual ao número de apontamentos com status de produção. "Diferente, produto alterado DEPOIS" é esperado (troca de preço no dia, o congelado fica com o antigo).
- `2 historico`: edições/exclusões na faixa da média; nenhuma edição pode mudar o preço congelado sem trocar o produto.
- `4 previsoes` / `5 produtos`: nenhum item ou produto ativo com preço nulo/zero (a trava `precoOculto` da V15 impede gravar 0).
- `6 escala` / `7 erros`: 0 eventos pendentes antigos, 0 erros (inclusive de permissão).

Referência (03/12, dia da publicação, leitura às 19:04): 131 lançados (média 130,6), 72 com preço congelado = vigente (os outros 59 são "sem produção"), 1 edição, 0 em todos os ALERTA, Escala sem eventos pendentes.
Testado no banco isolado (`sittech_e2e_aud` e `sittech_isolado`, dia 01/12) e com um caso negativo (preço congelado adulterado e evento da Escala com erro AUTZ, dentro de transação desfeita): os 3 ALERTA correspondentes acusaram 1.

### 3.2 Checklist do turno

Nos horários de sempre (≈09:00, 13:30, 16:30):
- [ ] `acompanhar-autorizacao.ps1`: lançamentos ≥ 70% da média e edições/exclusões normais.
- [ ] Logs do Postgres (painel Supabase → Logs → Postgres): 0 `42501`/`AUTZ_`/`permission denied` vindos de perfil legítimo.
- [ ] Supervisão: lançar, editar, sem produção, retroativo e ausência funcionaram? Alguma tela mostrou "permissão negada" ou "—" onde antes havia número?
- [ ] Admin: Início, Previsão, Indicadores, Capacidade e Produtos com os mesmos números do dia anterior (mesmo método da validação local).
- [ ] Preço congelado: os apontamentos do dia têm `valor_unitario_produto_vigente` = preço do produto (`04-turno-validacao.sql`, seção 1, ALERTA = 0).
Qualquer falha → seção 6 (reverter o app pela Vercel e/ou a V15-1); **não ampliar permissão às pressas**.

## 4. Etapa V15-4 (revogação final) — AGUARDA AUTORIZAÇÃO

Pré-condições: etapas 1 e 2 no ar e estáveis por 1 turno (seção 3 sem falhas) **e** autorização explícita do usuário para a etapa 4.
1. Operação encerrada (seção 0.2). Backup: `C:\dev\backups-prod\antes-v15-4-preco-AAAAMMDD-HHMM`.
2. Aplicar: `prod-executar.ps1 -Acao arquivo -Arquivo "$BR\pendentes\20261203120100_seguranca_v15_4_revogacao_coluna_preco.sql"` (recusa sozinha se a V15-1 não estiver aplicada).
3. Impressão: 0 diferenças contra `$SEG\esperado-prod\apos-v15-1-v15-4.txt` (1327 itens; muda só o `S` de 7 tabelas) e `03-impressao-colunas-v15.sql` com `false` nas colunas de preço/jsonb (`valor_unitario`, `valor_unitario_produto_vigente`, `dados_anteriores`, `dados_novos`, `anterior`, `novo`, `entrada`, `entradas`) e `true` nas demais.
4. Smoke de leitura: coluna `produtos.valor_unitario` → `ERRO 42501` para admin e operador; views iguais às da etapa 1.
5. Repetir o checklist da seção 3 no turno seguinte.

## 5. R2 (custos operacionais) — decisão pendente, NÃO faz parte desta publicação
Branch `sec/r2-custos-historico` (04/12: rebaseada sobre `origin/main` f10e322, commit `7c83c9c`), arquivo `supabase/pendentes/20261203120200_seguranca_r2_custos_so_financeiro.sql`; exige V15-1 e V15-4 (aplicar depois da etapa 4; ao aplicar, mover para `supabase/migrations`). Agora também tira do navegador a chamada direta de `calcular_custo_hora_operacao_vigente` (o lançamento continua: os chamadores são SECURITY DEFINER; teste r2/01 41/41). **Correção (auditoria 04/12):** não afeta 0 contas — os **2 operadores** de PROD (chaves de Produção Real, sem Financeiro/Custo por hora) hoje conseguem ler pela API direta as 3 colunas de custo do apontamento e chamar a função de custo/hora; nenhuma tela mostra. Detalhes: `seguranca/AUDITORIA-PERFIS-POS-V15.md` §R2.

## 6. Reversões (cada uma em transação única, segundos, sem mexer em dados)

| Para desfazer | Comando | Estado resultante (impressão esperada) |
|---|---|---|
| R2 | `prod-executar.ps1 -Acao arquivo -Arquivo C:\dev\sittech-app\.worktrees\sec-r2\supabase\rollbacks\20261203120200_seguranca_r2_custos_so_financeiro.sql` | `apos-v15-1-v15-4.txt` |
| V15-4 | `... -Arquivo "$BR\rollbacks\20261203120100_seguranca_v15_4_revogacao_coluna_preco.sql"` | `apos-v15-1.txt` |
| V15-1 | `... -Arquivo "$BR\rollbacks\20261203120000_seguranca_v15_1_preco_protegido.sql"` (recusa se a V15-4 ainda estiver aplicada) | `apos-etapa-1-2-3.txt` |
| App | Vercel → *Instant Rollback* do deploy anterior | — |

Ordem: R2 → V15-4 → V15-1. O app novo continua funcionando depois de qualquer reversão de banco (sem as views ele lê a coluna, como antes). Depois de reverter a V15-4 com o app ANTIGO no ar, tudo volta ao normal; nunca o contrário (app antigo + V15-4).
As três reversões foram testadas no banco isolado: catálogo idêntico (incluindo privilégios por coluna) e impressão idêntica ao estado anterior.
