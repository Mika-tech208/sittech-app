# Fase 10: homologação e prontidão do tablet (D7 e itens 6 e 7)

> **Atualização de 17/12/2026:** a homologação agora está na **rc4 `536a212`** (não mais na rc2 citada abaixo), com o banco DEV no mesmo nível de segurança de PROD (V15, R2, B3, D3) + a F1. Conferido no Preview: 0 erros de console e 0 chamadas a PROD (`C:\dev\Sittech-Fase10\rc4-1712\homolog\HOMOLOGACAO-HOSPEDADA-F1.md`). O restante deste documento (prontidão, cuidados, itens O1–O3) continua válido.

Data: 11/12/2026, das 07:50 às 08:20 (horário de Brasília).

- Ambiente: Preview `https://sittech-app-git-homolog-precision-ui-sittech.vercel.app`, branch `homolog/precision-ui` = rc2 `7126828`, deploy `dpl_6CkUrmhwr95ZPrARCb5MgKVTtGTd` (Ready).
- Banco: Supabase **DEV** `zjwcomwjmhsloyxfypax`.
- **PROD (`qcmottqryawyrghdepel`) não foi tocado.** Houve só 2 leituras, com `prod-leitura.ps1`:
  - os parâmetros de revezamento e do planejador;
  - os conjuntos de permissões, sem nomes.

## 1. Resumo para o Mikael

- **As escalas de teste estão prontas e completas no link de teste:**
  - 16 pessoas na semana **28/12**;
  - 25 pessoas na semana **14/12**;
  - 50 pessoas na semana **21/12**.
- A cópia de teste **continua em modo manual**, igual à fábrica. A geração foi ligada só no DEV, só durante a geração, e desligada logo em seguida.
- **Tudo o que o tablet vai testar foi conferido no link de teste:** contas, apontamento, parada, apontamentos realizados, regularização, ausências, Escala, PDF e "Verificar".
- O roteiro da fábrica foi atualizado: `docs/precision-ui/fase9/ROTEIRO-FABRICA.md`. Ele traz o link, onde estão as senhas, as semanas e o usuário de cada parte.
- **Falta só o teste real no tablet físico.** A simulação no computador não substitui esse teste.

## 2. Prova de isolamento (antes de ligar qualquer coisa)

| Verificação | Resultado |
|---|---|
| Variáveis da Vercel do branch `homolog/precision-ui` (lidas por `vercel env pull` em pasta temporária, apagada em seguida; só a referência foi conferida, sem exibir valores) | URL = `zjwcomwjmhsloyxfypax`; chave anon com `ref=zjwcomwjmhsloyxfypax`, `role=anon`; o ref de PROD aparece **0** vezes no arquivo |
| Chave de serviço (tipo Secret, a Vercel não devolve o valor) | O servidor usa a **mesma** `NEXT_PUBLIC_SUPABASE_URL` (DEV) em `criarClienteAdmin`. As rotas do servidor responderam com dados do DEV (gerar, PDF, verificação) |
| Navegador no Preview (Performance API) | Requisições ao Preview, a `zjwcomwjmhsloyxfypax.supabase.co` e a `vercel.live`. **Requisições a PROD: 0** |
| Bundles JS (32) | 1 contém o ref do DEV; **0 contêm o ref de PROD** |
| Token de sessão | Emissor `https://zjwcomwjmhsloyxfypax.supabase.co/auth/v1` |
| Código-fonte (rc2) | Nenhuma URL de PROD fixa. O ref de PROD só aparece em `lib/ambiente.ts`, para **mostrar** a faixa fora de PROD |
| QR e link de verificação do PDF | Sem `RELATORIO_BASE_URL`, usam a origem da requisição, ou seja, o próprio Preview |

## 3. D7: flags do DEV (antes, durante e depois)

Backup antes de qualquer escrita: `C:\dev\backups-dev\dev-antes-escala-fase10-20261211-0753\`. Contém:
- `public.dump` (4,6 MB, saída 0);
- `auth-dados.dump` (saída 0);
- `escala_parametros-antes.csv` e `escala_parametros-depois.csv` (21 chaves cada).

| Chave | Antes | Durante a geração | Depois (estado final) |
|---|---|---|---|
| `producao_real_modo` | `desligado` | `ativo` | **`desligado`** |
| `producao_real_semanas_ativas` | `["2026-11-09"]` | + 07/12, 14/12 e 21/12 (1ª rodada); + 28/12 (2ª rodada) | **`["2026-11-09"]`** |
| `producao_real_planejador_semanas` | `["2026-11-09"]` | idem | **`["2026-11-09"]`** |
| `replanejamento_modo` | `desligado` | `desligado` | `desligado` |
| `escala_fechamento_fisico_modo` | `desligado` | `desligado` | `desligado` |
| `wip_modo` | `desligado` | `desligado` | `desligado` |
| `revezamento_escopo` | `consecutivo` | `bloco` | **`bloco`** (igual a PROD) |
| `revezamento_ponte_m3_t1` | `false` | `true` | **`true`** (igual a PROD) |
| `producao_real_planejador_config` | `{}` | configuração de PROD **sem** `margemPorPeca` | idem (ver abaixo) |

Resultado: `escala_operacao_manual()` = **true** antes e depois, ou seja, modo manual. O cron do DEV tem **0 de 33** jobs ativos. Não ficaram eventos pendentes na fila.

**Por que voltar ao modo manual:** com `producao_real_modo = ativo`, o gatilho do banco `produto_unico_trg_bloqueia_planejamento` **recusa apontamentos** nas semanas a partir de 09/11, que estão em PLANEJAMENTO do produto único. Isso impediria os testes B e C no tablet. Os planos gerados continuam gravados, e a Escala os mostra como "plano futuro" também no modo manual.

**Os 3 ajustes de configuração do DEV, todos de configuração e nenhum de motor:**
1. **Revezamento igual a PROD** (`15-fase10-revezamento-como-prod.sql`).
   - Com `consecutivo`, o planejador montava as pessoas pelo bloco e a checagem independente reprovava 18 alocações de "revezamento" (M3→T1).
   - Diagnóstico local, só de leitura: teste temporário de vitest, apagado depois.
   - PROD usa `bloco` + ponte M3→T1 desde 28/10 e 30/10.
2. **Configuração do planejador igual a PROD, sem as margens** (`16-fase10-planejador-config-dev.sql`).
   - Com `{}`, a busca padrão estourava o orçamento de 20 s.
   - Com os parâmetros de busca de PROD, o planejamento levou de 1,5 a 9,4 s locais.
   - As margens por peça (`margemPorPeca`) **não foram copiadas**, porque são dado financeiro real.
3. **Semana de 16 pessoas em 28/12** (`17-fase10-semana-2812-16-pessoas.sql`).
   - A semana de 07/12 já estava quase toda no passado; o motor só programa do "agora" em diante, então só a sexta 11/12 foi programada.
   - Foi criada a semana 28/12 como cópia da 07/12: 6 itens, 22 máquinas, 16 pessoas e 5 dias produtivos.

**Geração (sem alterar motor), pela API do próprio Preview (`POST /api/escala/gerar`), com o administrador de teste:**

| Semana | Resposta | Tempo | Dias | Alocações | Pessoas | Com posto | Períodos |
|---|---|---|---|---|---|---|---|
| 07/12 | 200 processado | 10,2 s | 1 (só 11/12) | 80 | 16 | 67 | 5 |
| 14/12 | 200 processado | 16,7 s | 5 | 750 | 25 | 382 | 30 |
| 21/12 | 200 processado | 17,2 s | 5 | 1.500 | 50 | 382 | 30 |
| 28/12 | 200 processado | 18,3 s | 5 (inclui 01/01, copiado da origem) | 480 | 16 | 379 | 30 |

- A 1ª tentativa na 14/12, antes dos ajustes, respondeu 500 e não gravou nada.
- Os eventos de fila criados durante o processo (1 erro superado e 3 "previsao" do gatilho) foram concluídos como `ignorado` (`18-fase10-concluir-eventos-pendentes.sql`).

**Como desligar ou religar (somente DEV):**
- **Desligar** (estado atual): `C:\dev\backups-dev\14-fase10-desligar-escala-dev.sql`.
- **Religar** para gerar de novo:
  - `13-fase10-habilitar-escala-dev.sql` (semanas 07/12, 14/12 e 21/12) ou `13b-…-2812.sql` (semana 28/12);
  - depois "Gerar" pela API ou pela tela;
  - depois o `14-…` outra vez.
  - Enquanto estiver ligado, o apontamento fica bloqueado no DEV.
- **Reverter os ajustes 1 a 3:** os SQL de cada um trazem o valor anterior. Para apagar a semana 28/12: `delete from previsoes where semana_inicio = '2026-12-28'` (apaga em cascata).
- **Reverter tudo:** restaurar `dev-antes-escala-fase10-20261211-0753\public.dump`.

Todos os scripts estão em `C:\dev\backups-dev\` e conferem, antes de rodar, que a conexão é a do DEV.

## 4. Checklist de prontidão do tablet

Telas testadas no Preview, no Chrome. Os tamanhos de tablet e celular foram simulados com um quadro de tamanho fixo dentro da página, porque a janela estava maximizada e não pôde ser redimensionada. Não houve toque real.

| # | Item | Como foi conferido | Resultado |
|---|---|---|---|
| 1 | Conta **Operador** | Entrou e o menu mostra Apontamento, Apontamentos realizados e Faltas e Ausências. Escala responde "Acesso restrito" (igual a PROD) | **OK** |
| 2 | Conta **Supervisão** | Entrou e as 3 telas da Operação abriram. Vê o apontamento e a ausência de teste | **OK** |
| 3 | Permissões frente a PROD | Em PROD, só administradores têm Escala, Relatórios e Regularização (2 usuários não-admin, com as chaves iguais às de operador1 e operador2). Nenhuma permissão foi alterada; o roteiro passou a usar o "Administrador" em C4, E e F | **OK** (roteiro corrigido) |
| 4 | Cenários **16/25/50** | Escala mostra 16, 25 e 50 linhas de funcionário nas semanas 28/12, 14/12 e 21/12. O cabeçalho e a 1ª coluna ficam fixos ao rolar (posição medida antes e depois). Sem rolagem lateral da página em 768 e 1024 | **OK** |
| 5 | Produtos de teste | Lista de Produtos abre (16 cadastrados). O apontamento oferece "Conector 1"" e "Conector 3/4"" (Produto Único) | **OK** |
| 6 | Registro em Apontamentos realizados | Lançado como Operador: Rosqueadeira 6, M1 de 11/12, 10 un. Apareceu "Apontamento salvo" e o registro aparece na lista (Operador, Supervisão e Admin). O campo quantidade tem `inputmode=numeric` (teclado numérico) | **OK** |
| 7 | PDF da Escala | "GERAR PDF" na semana 14/12 → `ESC-PLAN-2026-51-0001` v1 PARCIAL. Download: HTTP 200, `application/pdf`, 133.189 bytes, começa com `%PDF-` | **OK** |
| 8 | Relatórios e "Verificar" | A lista abre. "Verificar" mostra "Relatório válido" e "ÍNTEGRO", inclusive nos antigos | **OK** |
| 8b | "Baixar PDF" dos **6 relatórios antigos** | Respondem 500 "Falha ao baixar o relatório.". Na anonimização, o PDF guardado virou um arquivo de 20 bytes (não confere com o hash, de propósito, porque o original tinha nomes reais). A tela mostra o erro | **Limitação de dados** (não é defeito de código). No roteiro: usar o relatório gerado no teste |
| 9 | Registrar parada | Como Operador: "Informar máquina parada" (Rosqueadeira 7, Manutenção) → "Máquina parada". Depois "Encerrar parada" → 0 paradas agora. No banco: 1 ocorrência criada e encerrada | **OK** |
| 10 | Regularizar apontamento | Datas já liberadas no DEV: **05/11 e 06/11**; não foi preciso liberar outra. Como Admin: 06/11, T2, Embalagem 17, "Sem produção — Sem programação" → gravado como REGULARIZADO (T2 0 → 1) | **OK** |
| 11 | Ausências de teste | A lista tem histórico anonimizado. Lançada como Operador: falta em 11/12, "Funcionário 05" → "Ausência registrada" e aparece na lista | **OK** |
| 12 | Tablet retrato 768×1024 | Apontamento, Apontamentos realizados, Ausências e Escala: sem rolagem lateral, nenhum controle fora da tela, nenhum botão com menos de 32 px | **OK** (simulado) |
| 13 | Tablet paisagem 1024×768 | As mesmas telas e a Escala de 50 pessoas: idem | **OK** (simulado) |
| 14 | Celular 375×812 | Apontamento, Apontamentos realizados e Ausências: idem | **OK** (simulado) |
| 15 | Isolamento total | §2: 0 requisições a PROD, 0 bundles com PROD, emissor do token = DEV | **OK** |

**Defeitos de código encontrados:** nenhum.
**Observações (só registradas, nada alterado):**
- **O1.** A Escala mostra "Uma atualização automática da escala não pôde ser processada" por causa de 1 evento antigo, `fechamento_fisico` de 06/11, que veio da cópia. Ele existe igual em PROD (memória do projeto). Foi mantido para preservar a paridade, e o roteiro avisa que é esperado.
- **O2.** O botão "Regerar a partir do próximo período" aparece no modo manual e responde 409 com mensagem clara (comportamento da rc2). O roteiro pede para não tocar.
- **O3.** A janela de PDF diz "Fechamento automático: ligado". No DEV, porém, o cron está todo desligado e o Preview não tem `CRON_SECRET` (as rotas de cron respondem 503), então nada roda sozinho. O texto vem da configuração copiada.
- **O4.** Existem na Vercel 2 variáveis **de Preview geral** (todas as branches), criadas há 4 dias e **não** por esta frente:
  - `NEXT_PUBLIC_SUPABASE_URL`, que aponta para o **DEV**;
  - `TESTE_X`.
  Nenhuma chave foi ampliada. Sugestão: o agente principal confirmar quem as criou e se devem continuar.
- **O5.** Durante o trabalho, outra branch (`fix/previsao-fase9`) disparou um deploy de Preview. Não tem relação com esta frente.

## 5. Ambiente: confirmação final

| Requisito | Situação |
|---|---|
| Privado (Vercel Authentication) | Sem login: `HTTP 302 → vercel.com/sso-api` (testado em 11/12) |
| Autenticação de teste | 11 contas `@homologacao.sittech.test`. As senhas estão só em `C:\dev\Sittech-Homologacao\ACESSO-HOMOLOGACAO.txt`. Nesse arquivo foi **acrescentado** só um bloco "Semanas de teste da Escala"; senhas não foram alteradas |
| Dados sintéticos | Os mesmos da Fase 9 (anonimizados, com R$ sintéticos). As margens reais de PROD **não** foram copiadas |
| Faixa "AMBIENTE DE TESTE · dados fictícios" | Presente em todas as telas abertas (Início, Escala, Operação, Produtos e Relatórios), nos 3 tamanhos |
| Sem tarefas automáticas de produção | Cron do DEV 0/33 ativos. Preview sem `CRON_SECRET`, OPENAI, VAPID e `RELATORIO_BASE_URL`. Os workflows do GitHub só rodam a partir da branch padrão |
| Sem credenciais produtivas | Só as 3 variáveis do branch (DEV). Nenhuma variável de Production foi lida ou alterada |
| Modo manual | `escala_operacao_manual()` = true; WIP e fechamento físico desligados |

## 6. O que não foi validado

- O tablet físico (toque real, teclado na tela, modo avião B8/B9 e luz da fábrica). Fica com o usuário.
- O duplo toque rápido (B6) e o PDF abrindo no navegador do tablet.
- A espera real de 1 h até o token expirar (já tratada na Fase 9).

## 7. Arquivos, branches e commits

- Este documento e `docs/precision-ui/fase9/ROTEIRO-FABRICA.md` (atualizado): commit local em `chore/precision-ui-fase0`.
- Fora do repositório, em `C:\dev\backups-dev\`:
  - scripts 13, 13b, 14, 15, 16, 17 e 18;
  - o backup `dev-antes-escala-fase10-20261211-0753\`.
- `C:\dev\Sittech-Homologacao\ACESSO-HOMOLOGACAO.txt`: bloco de semanas acrescentado.
- Nenhum push, PR, deploy ou migration. Nenhum arquivo de código alterado. O teste temporário de diagnóstico no worktree rc2 foi apagado, e o `git status` do rc2 está limpo.

## 8. GO/NO-GO

**GO** para o teste no tablet físico com o roteiro atualizado. A publicação dos módulos 11, 13, 14, 15 e 22 continua **NO-GO até o resultado do tablet**.

---

# Etapa 2 (11/12/2026, 10:14–10:30): ajustes aprovados pelo usuário

Backup antes das gravações desta etapa: `C:\dev\backups-dev\dev-antes-fase10-etapa2-20261211-1014\public.dump` (4,8 MB, saída 0). Mesmas exceções e proibições de antes. Nada foi feito em PROD.

## E1. Cenários
As semanas **28/12 (16)**, **14/12 (25)** e **21/12 (50)** continuam geradas e disponíveis. O DEV segue em modo manual.

## E2. Perfis no roteiro
O `ROTEIRO-FABRICA.md` agora tem a coluna **"Entrar como"** em cada teste, mais uma tabela "Qual usuário usar, e por quê". Base: as permissões reais de PROD, lidas em 11/12 sem nomes. Em PROD:
- há 3 administradores;
- há 2 usuários não-admin, com as mesmas chaves de `operador1` e `operador2`;
- **ninguém além do admin** tem Escala, Relatórios ou Regularização.

| Parte | Perfil | Motivo |
|---|---|---|
| A, B, C1–C3, C5, D1–D2 | Operador | uso diário do tablet |
| C6, D3 | Supervisão | confere que a supervisora vê os registros |
| C4, E, F | Administrador | só o admin tem essas telas em produção |
| G | Administrador recebe; Operador dispara | Paradas exige `producao_real_historico` (só o admin tem); disparar a notificação exige `producao_real_ocorrencias` (o Operador tem) |

Nenhuma permissão foi alterada.

## E3. Relatórios de teste válidos
Foram gerados pelo fluxo normal do app (`POST /api/escala/relatorios` do Preview, com o admin de teste), sem mexer no motor:

| Código | Tipo | Semana | PDF (download) | Verificar |
|---|---|---|---|---|
| `ESC-PLAN-2026-51-0001` | planejada | 14/12 | 200, 133.189 bytes, SHA-256 confere | válido, ÍNTEGRO |
| `ESC-PLAN-2026-52-0003` | planejada | 21/12 | 200, 233.525 bytes, confere | válido, ÍNTEGRO |
| `ESC-PLAN-2026-53-0002` | planejada | 28/12 | 200, 96.297 bytes, confere | válido, ÍNTEGRO |
| `ESC-EXEC-2026-50-0006` | executado | 07/12 | 200, 57.877 bytes, confere | válido, ÍNTEGRO |

O "executado" saiu **PARCIAL**, porque a semana 07/12 só fecha na sexta, **11/12 às 18:00**. Um executado **FINAL** só pode ser gerado depois desse horário: em Relatórios → "Gerar nova versão" na linha `ESC-EXEC-2026-50`. O fechamento automático não roda no DEV, que está sem cron e sem `CRON_SECRET`. O roteiro (parte F) lista os 4 códigos.

## E4. Aviso vermelho "atualização automática não pôde ser processada" (investigação, nada executado)

**O que é:**
- Evento `37d19647…` de **06/11/2026 14:26 (BRT)**, tipo `fechamento_fisico`, semana 02/11, **período T1**, fechamento `7f0ebbf0…`.
- Situação: `status = erro`, `tentativas = 3` (esgotado).
- A tela soma os eventos com `erro` e `tentativas ≥ 3`, de **qualquer semana**, e mostra o aviso enquanto houver ao menos um.

**Por que falhou:** o fechamento físico de 06/11 T1 gravou a contagem e pediu um novo plano. O planejador de corte reprovou todas as tentativas com "sem plano executável com as pessoas disponíveis (revezamento)". Pela regra do motor, nesse caso **o plano vigente é mantido**. O fechamento ficou como `ERRO_RECALCULO` em `escala_fechamento_estado`. Foi o mesmo dia em que o usuário decidiu ir para o modo manual, aplicado em 08/11.

**Existe igual em PROD?** **Sim.** Leitura em PROD, só de leitura, em 11/12:
- mesmo id, mesmo payload, `tentativas = 3`;
- md5 do texto de erro `a0fcf840…`;
- é o **único** evento com erro em PROD (contagem: erro 1, ignorado 6, processado 333);
- os fechamentos de 05/11 M1/M2 e 06/11 M3 foram processados normalmente; só o T1 de 06/11 falhou.
O DEV tem a mesma linha porque veio da cópia.

**Impacto real:** **nenhum impacto operacional hoje.**
- A semana 02/11 já passou.
- O plano daquela tarde foi mantido na época.
- Desde 08/11, PROD está em modo manual, e o motor não publica nada.
- O impacto é só visual e de monitoramento:
  - o aviso vermelho fica fixo na tela Escala;
  - o workflow `escala-drenar` do GitHub aparece vermelho (já registrado na memória do projeto).
- Risco de deixar como está: o aviso "fixo" acostuma as pessoas a ignorar avisos vermelhos de verdade.

**O que o botão "Tentar novamente" faria hoje (análise do código, sem executar):**
- Ele chama `escala_reativar_eventos_esgotados()`, que devolve à fila **todos** os eventos esgotados (hoje, só este), e depois drena a fila.
- Para `fechamento_fisico`, com o modo de fechamento **desligado**, o código conclui o evento como `processado` e **apaga o texto do erro** (`erro = null`). Nada é recalculado.
- Resultado: o aviso some, mas a auditoria fica enganosa ("processado" sem ter processado) e o motivo original se perde no evento. Ele só continua em `escala_fechamento_estado`.

**Opções:**

| Opção | O que faz | Avaliação |
|---|---|---|
| A. Reprocessar ("Tentar novamente") | Fluxo normal do app; zera o aviso | Não recomendada: grava "processado" e apaga o erro original |
| **B. Encerrar com auditoria (recomendada)** | Um comando marca **só este evento** como `ignorado`, com um texto que diz quem decidiu, quando e por quê, **e copia o erro original**. Não mexe no fechamento, no plano nem nos apontamentos | Correta e mínima; o histórico fica completo |
| C. Corrigir código | Por exemplo, o aviso só considerar eventos de semanas não encerradas, ou "Tentar novamente" preservar o erro anterior | É melhoria de produto e não é necessária para resolver este caso. Avaliar depois, em branch própria |

- Script pronto: `C:\dev\backups-dev\19-proposta-encerrar-evento-0611.sql`.
- Foi **ensaiado no DEV com ROLLBACK**: o evento virou `ignorado` com o texto de auditoria, e o número de esgotados ficou em 0. Depois do ROLLBACK, o evento voltou a `erro|3`.
- **O aviso não foi ocultado**: ele continua no DEV e em PROD.
- **Decisão pendente do usuário:** aplicar a opção B em PROD (e, depois, no DEV para manter a paridade), ou manter como está.

## E5. Notificação push real (D34)

**Situação atual:**
- O Preview (`homolog/precision-ui`) **não tem** `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` nem `PUSH_VAPID_SUBJECT`. Hoje a rota responde "Push não configurado." e não envia nada.
- `PUSH_WEBHOOK_SECRET` (a "assinatura") **não é usado** pelo código da rc2: a v1 é chamada pelo navegador, com o login do usuário, sem webhook do banco.
- O DEV tem **0** inscrições (`push_subscriptions`) e 0 envios, então nenhum aparelho real recebe nada.

**O que foi preparado (sem alterar a Vercel):**
- Um **par de chaves VAPID só de teste**, gerado localmente com a biblioteca `web-push` já instalada. Está em `C:\dev\Sittech-Homologacao\VAPID-HOMOLOGACAO.txt`, fora do repositório, e os valores não foram exibidos. **Não são as chaves de produção**, e as de produção não foram lidas.
- O roteiro ganhou a parte **G** (G1–G5), que só deve ser usada depois de ligar a notificação.

**Para ligar** (precisa do OK do agente principal ou do usuário; **não foi feito**):
1. Adicionar as 3 variáveis **só no Preview do branch `homolog/precision-ui`**, passando os valores por stdin, com os nomes `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` e `PUSH_VAPID_SUBJECT`.
2. Fazer um **novo deploy do Preview desse branch**, porque a chave pública entra no build. Production e os outros Previews não mudam.
3. Testar no tablet com o G1–G5.

**Para desligar depois:** `vercel env rm` das 3 variáveis do branch, um novo deploy do Preview e, opcionalmente, apagar as inscrições de teste em `push_subscriptions` do DEV.

**Limitações:**
- Toda inscrição recebe todas as paradas (regra atual do app).
- No iPhone e no iPad, só funciona com o site instalado na Tela de Início.

## Arquivos desta etapa
- Atualizados: `docs/precision-ui/fase9/ROTEIRO-FABRICA.md` e este documento (commit local em `chore/precision-ui-fase0`).
- Fora do repositório:
  - `C:\dev\backups-dev\dev-antes-fase10-etapa2-20261211-1014\`;
  - `C:\dev\backups-dev\19-proposta-encerrar-evento-0611.sql` (proposta, não aplicada);
  - `C:\dev\Sittech-Homologacao\VAPID-HOMOLOGACAO.txt` (chaves de teste).
- Gravações no DEV nesta etapa: 3 relatórios novos (com PDF). Nada mais. Os relatórios novos podem ser mantidos (são imutáveis por desenho do app).

## E5b. Push LIGADO no Preview de homologação (11/12/2026, ~10:40, autorizado pelo usuário via agente principal)

**O que foi feito:**
- 3 variáveis adicionadas **só no Preview do branch `homolog/precision-ui`**, com os valores passados por stdin, sem eco. Os valores vêm de `C:\dev\Sittech-Homologacao\VAPID-HOMOLOGACAO.txt`, chaves **de teste**:
  - `NEXT_PUBLIC_VAPID_PUBLIC_KEY` (Config);
  - `VAPID_PRIVATE_KEY` (**Secret**);
  - `PUSH_VAPID_SUBJECT` (Config).
- Nada mudou em Production nem nos outros Previews. A listagem mostra as variáveis de Production com as datas antigas (92 dias).
- **Redeploy** do Preview desse branch: `dpl_5uhVhwjTbEjrr6exW8rSGzPrc7Q7`, Ready em 2 min, refeito a partir do deploy anterior (`dpl_6CkUrmhwr95ZPrARCb5MgKVTtGTd`, rc2 `7126828`). O alias `sittech-app-git-homolog-precision-ui-sittech.vercel.app` aponta para ele. O último deploy de Production continua o de 8 dias atrás.

**Conferência:**

| Verificação | Resultado |
|---|---|
| Valor das variáveis Config contra o arquivo de teste (comparação local, sem exibir) | iguais |
| `POST /api/push/notify-ocorrencia` (admin de teste, ocorrência de teste de 11/12) | **200** `{"enviados":0,"ja_processados":0,"falhas":0}`: **não** responde mais "Push não configurado". Enviou 0 porque o DEV ainda não tem nenhum aparelho inscrito |
| Chave pública no bundle | SHA-256 (16 primeiros) `b3dc8109ab9f6e89`, igual à chave de **teste** do arquivo |
| Isolamento depois do redeploy | Requisições: Preview 61, DEV 21, vercel.live 3, **PROD 0**. Bundles: 21, dos quais 1 com o ref do DEV e **0 com o ref de PROD**. Faixa presente |
| Vercel Authentication | Sem login: `302 → vercel.com/sso-api`, inclusive em `/api/push/notify-ocorrencia` |

**Como desfazer (só homologação):**
1. Remover as variáveis:
   `npx vercel env rm NEXT_PUBLIC_VAPID_PUBLIC_KEY preview homolog/precision-ui --scope sittech --project sittech-app --yes`
   Repetir para `VAPID_PRIVATE_KEY` e `PUSH_VAPID_SUBJECT`.
2. Redeploy do Preview do branch: `npx vercel redeploy <url do deploy atual do branch> --target preview --scope sittech`.
3. Opcional: apagar as inscrições de teste em `push_subscriptions` do DEV, depois de um backup, e apagar `C:\dev\Sittech-Homologacao\VAPID-HOMOLOGACAO.txt`.

**Evento de 06/11:** conforme a instrução, **nada foi aplicado** em PROD nem no DEV. A decisão (opção B ou manter) está com o usuário.

> **Atualização (11/12/2026, tarde):** o usuário autorizou a opção B. O encerramento foi **aplicado no DEV** e o pacote de PROD está pronto, sem execução. Detalhes, evidências e arquivos: `docs/precision-ui/fase10/EVENTO-0611.md`.
