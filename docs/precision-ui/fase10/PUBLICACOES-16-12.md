# Publicação de 16/12/2026 — D3 (trilha de auditoria imutável dos apontamentos)

Autorização: mensagens do Mikael de 16/12 (manhã e "Aprovo os resultados apresentados nesta manhã"). Uma única alteração de banco na noite. Todos os horários abaixo são reais (relógio do PC, America/Sao_Paulo). Pasta de trabalho: `C:\dev\backups-prod\d3-auditoria-20261216`.

## 1. Conferências do turno (R2 em produção, só leitura)

| Horário real | Lançamentos no dia | Alertas (preço/custo congelado, autor, permissão, Escala) | Observação |
|---|---|---|---|
| 08:39 | 0 | 0 | antes do 1º lançamento (normal: 08:44–08:48) |
| 08:59 | 22 | 0 | M1 completo |
| 11:41 | 44 | 0 | M1 + M2 |
| 13:33 | 66 | 0 | manhã completa (22 por período) |
| 16:33 | 85 | 0 | T1 com 19 (faltaram Rosqueadeira 4, Parafusadeira Pino 2, Embalagem 17); **T2 sem lançamento** (dias anteriores: 22 às 15:38–15:45) |
| 17:37 | 85 | 0 | T2 e T3 sem lançamento; sessão admin Windows renovada às 16:44 → **publicação adiada** |
| 18:33 | 85 | 0 | critérios cumpridos → publicação |

- Sem deploy nem mudança em PROD até 18:34. Nenhuma ocorrência, ausência, regularização, edição ou exclusão no dia. Nenhum erro da Escala nem de permissão (42501) registrado no banco.
- A ausência de lançamentos no T2/T3 não mostrou sinal de erro no banco (lançamentos funcionaram normalmente até 14:20, depois da R2). Erros de requisição que não chegam a gravar só aparecem no painel de logs do Supabase, não consultado.
- Limite: a tela dos operadores reais não foi testada em PROD (não há usuário de teste em PROD; nenhuma gravação de teste). Usadas evidências operacionais.
- Arquivos: `turno/0900-turno.txt`, `1141-turno.txt`, `1330-turno.txt`, `1630-turno.txt`, `1640-periodos.txt`, `1737-*.txt`, `1740-sessoes.txt`, `1833-*.txt`. As conferências de 13:33, 16:33, 17:37 e 18:33 rodaram por agendamento da sessão, no horário registrado.

## 2. Testes antes da publicação (base = PROD de 16/12, ambiente isolado)

- SQL D3 01: **197/197** em base sem R2 e com R2; 03 ordem com a R2: 5/5; 04 ciclo aplicar/reverter/reaplicar: 21/21. Impressão da base com R2 = PROD (0 dif/1.333).
- HTTP (PostgREST): igual ao esperado (só um id de etapa truncado no corpo de H11, dependente de dado).
- E2E Playwright (login 5, estado 10, gravações 9):
  - app novo × banco sem D3: 24/24; app novo × banco com D3: 24/24; telas e banco idênticos, exceto a exclusão, que grava o motivo (esperado);
  - **aba antiga** (app em PROD) × banco com D3: login e gravações OK (lançar, refugo/parada, sem produção, retroativo, editar, ocorrência, reabrir, duplo clique); exclusão sem motivo **recusada sem apagar** (apontamento continua, 0 exclusões no histórico).
- `tsc` 0; eslint sem erro novo frente à main; vitest com as mesmas 14 falhas pré-existentes da main (data/fuso), nenhuma nova.
- **B26** concluído (ver MATRIZ-167 §1.3): só Histórico = N/A no custo do tempo ocioso; admin = R$ 19,03.

## 3. Sequência executada (18:33–18:38)

| Horário | Passo | Resultado |
|---|---|---|
| 18:33:05 | conferência completa (turno, fábrica parada, sessões, períodos) | alertas 0; 0 gravações desde 14:20; nenhuma sessão de operador em 3 h; só admin (Windows 17:43, TV 17:51) |
| 18:33:23 | backup `backup-1835` (public.dump 5.524 KB + migrations-e-cron.dump 149 KB) | OK |
| 18:33:47 | impressão antes | = `apos-v15-1-v15-4-r2.txt` (1.333, 0 dif) |
| 18:33:50 | retrato dos dados e integridade (preços/custos congelados) antes | gravados |
| 18:34:06 | merge PR #43 (app compatível) → main 33c9420 | deploy Vercel success 18:34:29 |
| 18:34:54 | `/api/versao` mudou (dpl_4PvtG69R… → dpl_AfZKP7Ur…) | aviso de atualização disparado nas abas abertas; nenhum recarregamento automático |
| 18:35:20 | migration/rollback copiados da main; SHA-256 54774b9f… / 7c44bdb6…; reconferência de silêncio | OK |
| 18:35:28–32 | `aplicar-d3.sql` (transação única, lock_timeout 10 s) | rc=0, sem erro |
| 18:35:41 | impressão depois | = `apos-v15-1-v15-4-r2-d3.txt` (**1.352, 0 dif**) |
| 18:35:41 | retrato e integridade depois | **idênticos** ao antes |
| ~18:36 | smoke depois, provas de catálogo, UI admin só leitura | ver §4 |
| 18:37:36 | PR #44 de registro (migration movida sem alteração) → main 1398857, deploy success | `/api/versao` dpl_9ph8ut6r… |
| 18:37:46 | retrato e integridade finais | **idênticos** ao antes |
| ~18:40 | main → rc3 (0708164; conflito só no `exclude` do tsconfig, resolvido pela união) | tsc 0; vitest produção real 310/310 |

## 4. Auditoria e permissões depois da D3 (PROD, só leitura)

- `smoke-depois`: D3 aplicada; `excluir_apontamento_producao(uuid,text)` existe e a versão de 1 argumento não; escrita direta do `authenticated` fechada em apontamentos, paradas, ocorrências e histórico; leitura das telas mantida; RPCs das telas (editar, encerrar ocorrência, excluir com motivo) executáveis; **0 históricos antigos com vínculo inventado** (nada retroativo completado); trilha com origem OK.
- Trilhas `registro_versoes`, `apontamento_producao_historico`, `apontamento_regularizacao_historica`: `anon` e `authenticated` **sem INSERT/UPDATE/DELETE/TRUNCATE**. Administradores da aplicação usam o papel `authenticated`, portanto também não alteram a trilha (provado em teste: "admin não altera nem apaga trilha").
- `apontamentos_producao`: `authenticated` sem INSERT/UPDATE/DELETE direto; toda gravação passa pelas RPCs com as regras (testes D1–D17: o que hoje o usuário comum conseguia pela API direta passa a ser recusado com 42501/AUTZ).
- View `auditoria_apontamentos`: `anon` sem acesso; colunas `quando, usuario_id, papel, chaves, tabela, registro, apontamento_id, data_apontamento, periodo_id, tipo, campos_alterados, antes, depois, motivo, origem, autorizacao, idade_dias, txid` = autor autenticado, data/hora, origem, motivo, registro, período, valores anteriores e novos e tipo de operação. Só admin ou chave `auditoria` lê; preço/custo congelados só com Financeiro (teste).
- Autor: gravado pelo banco a partir da sessão autenticada (`auth.uid()`), não pelo cliente (testes: "edição aparece com autor, papel, chaves…").
- UI admin (Chrome, só leitura, 18:36): Apontamentos realizados carrega; o resumo abre; "Excluir apontamento" mostra **"Motivo da exclusão (obrigatório)"** com "Sim, excluir" desabilitado; cancelado sem excluir. Paradas carrega. Retrato final igual confirma que nada foi gravado.
- Motores de cálculo, fórmulas, flags, regras de fechamento físico, reabertura e regularização histórica: **não alterados** (a migration só mexe em permissões, gatilhos de trilha, view e na assinatura da exclusão). Preços e custos congelados idênticos antes × depois.

## 5. Reversão (disponível, não usada)

- Banco: `reverter-d3.sql` (inclui `d3-rollback.sql`, SHA 7c44bdb6…), transação única; preserva a trilha gravada. Ordem se precisar desfazer mais: D3 → R2 → V15-4.
- App: o app novo tolera o banco antigo; se for preciso, revert do merge do PR #43 ou volta para o deployment `4PvtG69R28iLRHY2rRdd3feRVx2v` (main 5bdcf7f).

## 6. Pendências

- Lançamentos de T2/T3 de 16/12 não feitos até 18:33 (assunto operacional; se forem lançados depois, passam a ser auditados pela D3).
- Abas abertas (inclusive a TV) mostram o aviso "O Sittech foi atualizado" até serem recarregadas por alguém (sem recarregamento automático, decisão de 14/12).
- 17/12: Next.js, testes pré-existentes, lint seguro, mensagem de autenticação. 18/12: homologação definitiva da rc3.
