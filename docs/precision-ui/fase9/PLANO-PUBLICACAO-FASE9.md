# Plano de publicação: Fase 9 (substitui `fase8/PLANO-PUBLICACAO.md`)

> **17/12/2026: substituído por `fase10/PLANO-PUBLICACAO-RC4.md`.** Os passos 1–10 deste plano já estão em produção; a candidata agora é a rc4 `536a212`, que exige a migration F1. Mantido como histórico.

**Nenhum passo 🔒 foi executado.** Cada um exige autorização expressa do usuário, dada no chat para aquele passo ou grupo. Os procedimentos comuns valem para todos, sem repetição por passo: backup, validação, reversão, smoke e critérios de interrupção (§3–§6).

## 1. Sequência
| # | Publicação | Branch / commit | Tipo | Depende de | Situação |
|---|---|---|---|---|---|
| 1 | **V15-4**: preço fora da API | `supabase/pendentes` de f10e322 | banco | V15-1 + app V15 | ✅ **PUBLICADA em 04/12 às 19:36**; turno de 07/12 sem alertas (`seguranca/TURNO-V15-4-07-12.md`) |
| 1b | Registro da V15-4 no git (mover de `pendentes/` para `migrations/`) | `chore/v15-4-registrada` 55a7440 | git, sem mudança de app | 1 | 🔒 PR simples |
| 2 | Telas sem "R$ 0,00" nem margem falsa (B2) | `sec/v15-ajustes` bf65f6a | app (tela) | — | 🔒 pronto |
| 3 | Telas legadas protegidas por URL (B4/PV1) | `sec/pv1-telas-legadas` 47f18ed | app (tela) | — | 🔒 pronto; pode ir junto com o 2 (grupo "segurança de tela") |
| 4 | **R2**: custo/hora fora da API para quem não tem Financeiro | `sec/r2-custos-historico` 7c83c9c | banco | 1 estável (turno de 07/12 ok) | 🔒 pronto; decisão D1 do relatório |
| 5 | Grant `escala_wip_modo` → service_role | `sec/wip-modo-service-role` 7195bbd | banco, 1 linha | — | 🔒 pronto; decisão D2 |
| 6 | Previsão: "Analisar cobertura" não derruba a tela | `fix/previsao-analisar-cobertura` a1f82ad | app (correção) | — | 🔒 pronto; **defeito ativo em PROD** |
| 7 | Previsão: histórico sem zero falso | `fix/previsao-historico-semanal` c772a01 | app (correção) | — | 🔒 pronto; outro dia ou junto com o 6 (são independentes) |
| 8 | Previsão: aviso `<p>` aninhado | `fix/previsao-p-aninhado` bc0d019 | app (técnico) | — | 🔒 pronto; pode ir com o 6 |
| 9 | Next 16.3.4 → 16.4.6 (avisos críticos) | `sec/next-atualizacao` 420303e | dependência | Preview antes | 🔒 pronto; sem exposição efetiva hoje, prioridade alta sem emergência |
| 10 | Testes: zera as 14 falhas; lint seguro | `chore/testes-14-falhas` 700e6d2, `chore/lint-seguro` ecdab58 | só testes / sintaxe | — | 🔒 pronto; não muda o app |
| 11 | Auditoria das alterações históricas | `analise/fase9-auditoria-historica` 817f6e5 (proposta) | banco | decisão D3 | ⏸ aguarda decisão |
| 12 | Homologação física no tablet | `homolog/precision-ui` = rc2 7126828 | — | — | ⏸ depende do usuário (`fase9/ROTEIRO-FABRICA.md`) |
| 13 | **Redesign (rc2)** | `release/precision-ui-rc2` 7126828, rebaseada na main depois de 2–10 | app (visual) | 2–10 publicados, 12 aprovado, decisões | 🔒 último passo |

**Ajuste de ordem, em relação à sugestão do usuário.** As correções da Previsão (6–8) podem ir **antes** do R2 (4), porque não dependem de banco e corrigem um defeito ativo. O R2 depende da V15-4 estável; isso agora está provado pelo turno de 07/12. O 9 (Next) é independente e deve passar por um Preview antes de ir a produção.

**Regra:** nunca duas mudanças de banco no mesmo dia; publicações de app fora do turno (depois das 17:00). Quando 2–10 estiverem na main, o diff rc2 × main é só o redesign. Antes do 13, rebasear a rc2 e repetir a homologação automática (Frente L).

## 2. Ambiente de homologação
- **Endereço:** `https://sittech-app-git-homolog-precision-ui-sittech.vercel.app`.
- **Acesso:** protegido pelo login da Vercel do usuário, depois pelo login do app de teste. As credenciais ficam só em `C:\dev\Sittech-Homologacao\ACESSO-HOMOLOGACAO.txt`.
- **Banco:** DEV `zjwcomwjmhsloyxfypax`, com dados anonimizados e valores em R$ sintéticos.
- **Prova de isolamento:** 0 chamadas a PROD; faixa "AMBIENTE DE TESTE" visível.
- **Encerramento:** `fase9/FRENTE-I-HOMOLOGACAO.md` §11.

## 3. Backup (antes de cada passo)
- **App:** anotar o deploy de produção atual da Vercel, que é o ponto de Instant Rollback.
- **Banco:** `prod-executar.ps1 -Acao backup` em `C:\dev\backups-prod\antes-<passo>-<data>`, mais a impressão de segurança.

## 4. Validação imediata
- `04-turno-validacao.sql`: todos os alertas = 0.
- Impressão de segurança com só a diferença esperada.
- Telas abertas como admin sem resposta ≠ 200, como em 04/12.

## 5. Reversão
- **App:** Instant Rollback da Vercel (~1 min).
- **Banco:** o arquivo de `supabase/rollbacks/` correspondente, em transação única (~1 min).
  - Ordem para desfazer o R2 e a V15-4: R2 primeiro.

## 6. Interromper e reverter se
- Qualquer alerta diferente de 0.
- Erro de permissão novo nos logs.
- Um operador não consegue lançar.
- Um número diferente do registrado antes.
- Um valor em R$ aparece para um perfil sem Financeiro.

## 7. Turno seguinte
- Verificações às 09:00, 13:30 e 16:30 (turno: manhã 07:12–12:00, tarde 13:00–17:00).
- Comparar o volume de lançamentos com a média dos 5 dias úteis.
- **Não há agendamento automático configurado.** Cada verificação é feita na sessão do Claude Code, quando ela está aberta.

## 8. Critérios de GO para o redesign (13)
1. Nenhuma regressão funcional conhecida causada pela candidata.
2. Nenhuma vulnerabilidade crítica explorável sem mitigação.
3. Proteção financeira efetiva (V15-4 ✅; R2 ⏳; B2/B4 ⏳).
4. Riscos de edição histórica resolvidos ou formalmente aceitos.
5. Motores sem alteração não autorizada.
6. Golden preservado.
7. Perfis de acesso validados.
8. Ambiente de homologação isolado ✅.
9. Teste físico no tablet aprovado ⏳.
10. Backup confirmado.
11. Reversão testada.
12. Candidata identificada.
13. Autorização final expressa.
