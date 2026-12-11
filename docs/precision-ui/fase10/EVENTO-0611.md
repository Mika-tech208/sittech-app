# Evento de 06/11 — encerramento administrativo auditado

**Decisão:** Mikael, decisão por escrito em 11/12/2026, executado pelo Claude Code.
**Escopo:** só o evento `37d19647-f947-4cb7-a3f3-513e8a7cc777`. A ordem é: primeiro o DEV (feito), depois PROD (feito pelo coordenador, fora do turno, num dia sem outra alteração de banco).

## 1. O que é o evento

| Campo | Valor |
|---|---|
| id | `37d19647-f947-4cb7-a3f3-513e8a7cc777` |
| tipo | `fechamento_fisico` |
| criado em | 06/11/2026 14:26 (BRT) |
| semana | 02/11/2026 (já encerrada) |
| fechamento | `7f0ebbf0-e4be-4617-9626-cb0ee309ede6`: dia 06/11, período T1, revisão 1 |
| estado antes | `status=erro`, `tentativas=3`, `processado_em=2026-11-06 17:34:13.911871+00` |
| erro original | "o planejador não aprovou o plano: … sem plano executável com as pessoas disponíveis (revezamento) …" (md5 `a0fcf840c3f5850dbdb955f639647018`, igual no DEV e em PROD) |

**Por que não tem impacto hoje:**
- A operação está em **modo manual** desde 08/11 (`escala_operacao_manual() = true`).
- A semana 02/11 já terminou.
- No log do fechamento, o plano depois da falha tem o **mesmo hash** do plano anterior (`d6237eb0…`). Isso confirma que o sistema preservou o plano vigente.

## 2. O que muda (e o que não muda)

**Muda, numa única linha de `escala_producao_eventos`:**
- `status`: `erro` → `ignorado`;
- `processado_em`: passa a ser o instante do encerramento;
- `erro`: recebe o texto de auditoria abaixo. **O erro original fica preservado na íntegra no fim.**

`tentativas` continua 3.

**Texto gravado (DEV, 11/12/2026 16:07):**

> ENCERRADO ADMINISTRATIVAMENTE em 11/12/2026 16:07 (horário de Brasília). Decisão: Mikael, decisão por escrito em 11/12/2026, executado pelo Claude Code. Data da análise: 11/12/2026. Motivo: Evento histórico analisado, referente a uma semana encerrada, sem impacto operacional atual, cujo plano anterior foi preservado pelo sistema. Evento original: id=…; tipo=fechamento_fisico; criado_em=2026-11-06 17:26:36.046872+00; semana=2026-11-02; payload={…}. Estado antes: status=erro; tentativas=3; iniciado_em=…; processado_em_original=2026-11-06 17:34:13.911871+00. Estado depois: status=ignorado; tentativas=3 (inalterado). ERRO ORIGINAL (preservado na integra): o planejador não aprovou o plano: …

O texto completo está em `evento-0611/dev-verificar.txt`.

**Não muda:**
- a Escala não é gerada de novo;
- fechamentos, log do fechamento (ele continua `ERRO_RECALCULO`, como histórico), períodos, apontamentos, estoques/WIP e planos ficam como estão;
- nenhuma regra automática é criada para ignorar outros erros;
- o código não muda.

## 3. DEV — aplicado e validado (11/12/2026)

1. **Backup:** `C:\dev\backups-dev\dev-antes-evento-0611-20261211-1605\public.dump`.
2. **Pré-checagem:** tudo OK; 1 linha a afetar; 1 aviso vermelho (este evento).
3. **Aplicação:** `psql -1 -f 22-aplicar.sql` retornou "OK: 1 evento encerrado".
4. **Verificação:**
   - evento `ignorado`, tentativas 3;
   - autor, motivo e erro original presentes, com md5 do erro original idêntico ao de antes;
   - **0 eventos esgotados**;
   - contagem `ignorado=11, processado=341` (antes: `erro=1, ignorado=10, processado=341`).
5. **Retrato antes/depois:** 23 tabelas, com contagem e md5 do conteúdo. **Só `eventos_alvo` mudou.** As outras 22 ficaram idênticas: os outros 351 eventos, fechamentos e tabelas ligadas, períodos, apontamentos (6.589), regularizações, buffers, WIP, dias/alocações/versões de plano, replanejamentos e parâmetros. Os arquivos são `evento-0611/dev-retrato-antes.txt` e `evento-0611/dev-retrato-depois.txt`.
6. **Guarda testada:** rodar `22-aplicar.sql` uma segunda vez falha com "GUARDA: estado inesperado" e não grava nada.
7. **Reversão testada:** `24-reverter.sql` rodou dentro de uma transação desfeita. Voltou a `erro`, 3, `processado_em` original e md5 do erro original. Com isso, os esgotados voltaram a 1. A transação foi desfeita, e o DEV ficou **aplicado**.
8. **Tela (Preview, Administrador, `/escala-producao`):** o aviso vermelho e o botão "Tentar novamente" **não aparecem mais**. Só aparece o aviso laranja normal de "plano futuro".

**Histórico na tela:** **nenhuma tela mostra eventos `ignorado`.** A Escala só conta os eventos esgotados, os pendentes e os com erro abaixo de 3 tentativas. A auditoria fica **no próprio registro do banco** (campo `erro`, consultável pelo `23-verificar.sql`). A tela de Auditoria do sistema (tabela `auditoria`) registra só ações de usuários e **não** foi usada, para manter "1 linha afetada".

## 4. Pacote de PROD (preparado, NÃO executado)

Os arquivos ficam em `C:\dev\backups-dev\evento-0611\`, com cópia idêntica em `docs/precision-ui/fase10/evento-0611/`.

| Passo | Arquivo | Como rodar |
|---|---|---|
| 0. Backup | — | `prod-executar.ps1 -Acao backup -Pasta C:\dev\backups-prod\antes-evento-0611-<data>` |
| 1. Pré-checagem | `21-prechecagem.sql` | `prod-leitura.ps1 -Arquivo C:\dev\backups-dev\evento-0611\21-prechecagem.sql -SoValores` → todas as linhas "OK" |
| 2. Retrato antes | `20-retrato-tabelas.sql` | `prod-leitura.ps1 -Arquivo …\20-retrato-tabelas.sql -SoValores > prod-retrato-antes.txt` |
| 3. Aplicar | `22-aplicar.sql` | `prod-executar.ps1 -Acao arquivo -Arquivo C:\dev\backups-dev\evento-0611\22-aplicar.sql` |
| 4. Verificar | `23-verificar.sql` | `prod-leitura.ps1 -Arquivo …\23-verificar.sql -SoValores` → "OK" e 0 esgotados |
| 5. Retrato depois | `20-retrato-tabelas.sql` | igual ao passo 2, salvando em `prod-retrato-depois.txt`; comparar: só `eventos_alvo` pode mudar |
| Reverter (se precisar) | `24-reverter.sql` | `prod-executar.ps1 -Acao arquivo -Arquivo …\24-reverter.sql` |

**Como o `prod-executar.ps1` funciona** (conferido no arquivo):
- parâmetros `-Acao backup -Pasta <pasta>` (gera `public.dump` e `migrations-e-cron.dump`) ou `-Acao arquivo -Arquivo <.sql>`;
- na ação `arquivo`, roda `psql -1 -v ON_ERROR_STOP=1`, ou seja, **uma única transação**: qualquer erro desfaz tudo. Por isso `22` e `24` **não têm BEGIN/COMMIT**;
- a senha vem do `.env.prod-ops.local` e não é exibida.

**Guardas do `22-aplicar.sql`.** Ele aborta e não grava nada se:
- o evento não existir, ou não estiver `erro` com tentativas ≥ 3, tipo `fechamento_fisico`, md5 do erro `a0fcf840…` e payload do fechamento `7f0ebbf0…`/06/11;
- a operação não estiver em modo manual;
- o fechamento não for da semana 02/11 ou a semana não tiver terminado;
- o UPDATE afetar um número de linhas diferente de 1.

**`24-reverter.sql`:** só age se o evento estiver `ignorado` com o texto deste procedimento. Ele restaura o `erro` original (confere o md5) e o `processado_em` original, lidos do próprio texto de auditoria. Se for usado, o aviso vermelho volta.

## 5. Arquivos

- `C:\dev\backups-dev\evento-0611\20-retrato-tabelas.sql`, `21-prechecagem.sql`, `22-aplicar.sql`, `23-verificar.sql`, `24-reverter.sql`
- Evidências do DEV: `dev-prechecagem.txt`, `dev-aplicar.txt`, `dev-verificar.txt`, `dev-retrato-antes.txt`, `dev-retrato-depois.txt` (mesma pasta, com cópia em `docs/precision-ui/fase10/evento-0611/`)
- Backup do DEV: `C:\dev\backups-dev\dev-antes-evento-0611-20261211-1605\public.dump`
- `C:\dev\backups-dev\19-proposta-encerrar-evento-0611.sql` foi **substituído** pelo `22-aplicar.sql`. Não use o 19.
