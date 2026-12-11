# Fase 10: homologação e prontidão do tablet (D7 e itens 6 e 7)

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
