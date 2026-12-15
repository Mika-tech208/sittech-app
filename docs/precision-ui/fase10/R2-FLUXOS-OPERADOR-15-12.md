# R2: os 13 fluxos do operador (15/12/2026)

Validação exigida antes de publicar a R2. Tudo foi rodado em banco isolado local, cópia de PROD com as camadas que PROD tem hoje (etapas 1–3, V15-1, V15-4, B3). Nada foi rodado em produção.

## Limitação do dia (registro fiel)

- A rodada das **10h não aconteceu**. A sessão ficou parada entre ~07h40 e 19h05; a espera em segundo plano não disparou.
- Também **não foram feitas** as conferências de turno das 9h, 13h30 e 16h30.
- Para compensar sem depender do horário:
  - os testes foram repetidos às 19h05 com o **relógio de teste do próprio sistema** (`app.agora_teste`, lido por `public._agora()`) fixado em **15/12 10:30**;
  - a conferência do dia inteiro foi feita às 19h05 (`04-turno-validacao.sql`; números abaixo).

## Causa das recusas de 14/12, comprovada

| Fluxo | Mensagem | Causa | Prova |
|---|---|---|---|
| A3 abrir atraso | "A jornada de hoje já terminou." | Regra existente: atraso só até o fim da tarde (17:00, `jornada_oficial_ausencias.tarde_fim`). O teste rodou depois das 17h. | Teste **original, sem mudança**, rodado com o relógio de teste em 10:30: A3 e A4 **ok**. Às 19h06 com o relógio real: A3 recusa de novo. Só o relógio mudou. |
| A4 encerrar atraso | "Ausência <NULL> não encontrada" | Cascata: a A3 não criou o atraso. | Passa sempre que a A3 passa. |
| S8 abrir parada de máquina | "Nenhuma etapa do roteiro do produto … é elegível para a máquina …" | Regra existente do roteiro. O cenário escolhia a máquina (Rosqueadeira 6) sem olhar o produto. O produto vem de uma janela de 21 dias a partir da **data real**: até ~13/12 era um produto com etapa na Rosqueadeira 6; desde ~14/12 é Luva 1.1/2", que tem **0** etapas nessa máquina. | Escolha reproduzida (só leitura) para 04/12 → 1 etapa elegível; para 14/12 e 15/12 → 0. Teste original com relógio em 10:30: S8 **continua recusada**. Logo, não é horário. |
| S9 encerrar parada | "Ocorrência <NULL> não encontrada" | Cascata: a S8 não abriu a parada. | Passa sempre que a S8 passa. |

**Correção do teste** (commit 28e90a4, branch chore/precision-ui-fase0):
- A S8 usa uma máquina onde o produto tem exatamente 1 etapa elegível.
- A3 usa a data de `public._agora()`, e os executores fixam o relógio de teste em hoje 10:30.
- Nenhuma regra, permissão, validação ou expectativa foi alterada.

## Resultado por fluxo

- **Operador B** (perfil `comum`): chaves Apontamento, Realizados, Ocorrências e Ausências, iguais às de PROD.
- **Operador A** (perfil `comum2`): chaves Apontamento, Realizados, Ocorrências e Fechamento.
- **Antes** = PROD de hoje (V15-1 + V15-4 + B3). **Depois** = antes + R2.

| Fluxo | Esperado | Antes (B / A) | Depois (B / A) | Recusa | GO |
|---|---|---|---|---|---|
| S1 retroativo com refugo e parada | aceito | ok / ok | ok / ok | — | GO |
| S2 retroativo sem produção | aceito | ok / ok | ok / ok | — | GO |
| S3 lançar em tempo real | aceito | ok / ok | ok / ok | — | GO |
| S4 sem produção em tempo real | aceito | ok / ok | ok / ok | — | GO |
| S5 editar produção (troca de produto) | aceito, preço e custo recongelados | ok / ok | ok / ok | — | GO |
| S6 converter sem produção → produção | aceito | ok / ok | ok / ok | — | GO |
| S7 editar sem produção | aceito | ok / ok | ok / ok | — | GO |
| S8 abrir parada de máquina | aceito | ok / ok | ok / ok | — | GO |
| S9 encerrar parada | aceito | ok / ok | ok / ok | — | GO |
| A1 registrar ausência | B aceito; A recusado (sem chave) | ok / recusa | ok / recusa | A: "Usuário não tem permissão para registrar ausências" (legítima, igual) | GO |
| A2 editar ausência | B aceito; A recusado | ok / recusa | ok / recusa | A: "…editar ausências" (legítima, igual) | GO |
| A3 abrir atraso | B aceito; A recusado | ok / recusa | ok / recusa | A: sem a chave (legítima, igual) | GO |
| A4 encerrar atraso | B aceito; A recusado | ok / recusa | ok / recusa | A: sem a chave (legítima, igual) | GO |

**Evidência técnica** (logs em `scratchpad/r2-15-12/1905-*`):
- `r2/02_r2_operadores.test.sql`: **60/60**.
- `r2/03_r2_sobre_v15_4.test.sql`: **66/66**, incluindo:
  - "os 13 fluxos aceitos com V15-1 + V15-4 + R2" (B);
  - "os 9 fluxos de apontamento/ocorrência aceitos; ausência recusada (sem a chave) — igual a hoje" (A);
  - gravações e leituras **idênticas** antes × depois:
    - B: md5 3f970d7a… = 3f970d7a…;
    - A: md5 ee60e959… = ee60e959…;
    - essas comparações incluem os retornos de cada fluxo e todas as colunas gravadas;
  - custo/hora e preço **congelados** em todo apontamento de produção gravado (3 = 3, antes e depois);
  - reversão da R2 → catálogo idêntico ao de PROD hoje.
- `r2/01_r2_custos.test.sql`: **41/41**.
- **Leituras das telas do operador** (Realizados, painel, ausências, ocorrências, paradas do apontamento, período, cadastros): nenhuma recusa.
- **Leitura L3**, trechos de ocorrência: é da tela Paradas do Histórico, que nenhum dos dois tem. É recusada antes e depois, igual. É o controle negativo.

**Decisão: GO para os 13 fluxos.** Nenhuma funcionalidade autorizada dos operadores muda com a R2.

## Outras condições verificadas antes da publicação (15/12, 19h05, só leitura em PROD)

- **Dia operacional:**
  - 132 lançamentos (média de 5 dias: 130,6); último às 16:57; 0 nos últimos 30 min;
  - 0 paradas abertas; 0 eventos da Escala pendentes;
  - todos os ALERTA = 0;
  - única sessão ativa: painel da TV.
- **Impressão de segurança de PROD** (07h40) = `esperado-prod/apos-v15-1-v15-4.txt`: 1.327 itens, 0 diferenças.
- **Ensaio no DEV** (transação desfeita de propósito; DEV conferido sem R2 depois):
  - R2 aplicada: `pode_ver_custo_operacional` criada; operador sem EXECUTE em `calcular_custo_hora_operacao_vigente` e sem SELECT nas colunas de custo; colunas de trabalho continuam legíveis.
  - Reversão: catálogo igual ao de antes, a não ser pela ordem das entradas na ACL de `obter_paradas_producao` (mesmos 3 privilégios).
- **Telas:** todas as que leem custo (Indicadores, Paradas, Desvios, Funcionários, Validação, Intelligence) usam só as duas RPCs e tratam custo nulo como "não disponível". Nenhuma tela chama `calcular_custo_hora_operacao_vigente` nem lê as colunas de custo direto.
