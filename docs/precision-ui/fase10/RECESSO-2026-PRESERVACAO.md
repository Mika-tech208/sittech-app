# Sittech Gestão: preservação para o recesso e retomada em janeiro de 2027

Atualizado em 17/12/2026. Este documento permite retomar o trabalho **sem a conversa que o produziu**. Nada foi apagado: nenhuma branch, backup ou evidência.

## 1. Onde está cada coisa

| O quê | Onde |
|---|---|
| Repositório | GitHub `Mika-tech208/sittech-app`; clone local `C:\dev\sittech-app` |
| Produção (app) | Vercel, time `sittech`, projeto `sittech-app`; https://sittech-app.vercel.app; `/api/versao` mostra o deployment atual |
| Produção (banco) | Supabase `qcmottqryawyrghdepel` (PROD) |
| Banco de testes do Preview e da homologação | Supabase `zjwcomwjmhsloyxfypax` (DEV). **Pode pausar sozinho:** reativar pelo painel do Supabase. |
| Homologação privada (Preview) | https://sittech-app-git-homolog-precision-ui-sittech.vercel.app (branch `homolog/precision-ui`, banco DEV, valores sintéticos) |
| Credenciais de homologação | `C:\dev\Sittech-Homologacao\ACESSO-HOMOLOGACAO.txt`. Nunca copiar para documentos ou mensagens. O arquivo tem quebras de linha mistas: editar só acrescentando ao final. |
| Documentação do programa | branch `chore/precision-ui-fase0` (worktree `.worktrees/precision-ui-fase0`), pasta `docs/precision-ui/` (fases 0–10) |
| Ferramentas de PROD | `C:\dev\ferramentas\prod-leitura.ps1` (só leitura, trava read-only; usar SQL só com ASCII) e `prod-executar.ps1` (backup ou execução de arquivo, só com autorização) |
| Testes de interface locais | Postgres 16 no WSL (`/tmp:55432`): bancos `sittech_isolado` (cópia de PROD de 01/12) e `sittech_e2e_integ_modelo` (anonimizado); harness em `.worktrees/f10-mat/e2e-f10` (matriz), `e2e-d3-apontamento` (na main) e `precision-ui-fase0/e2e` (gateway e senhas de teste) |

## 2. Versões

| | Commit | Observação |
|---|---|---|
| **Produção (main)** | `7bbb1f9` | deployment `dpl_C7jgbHEvu94thELTduu63acRmvJ7` (17/12 09:24): Next 16.4.6, D3, R2, V15, PV1, B3, aviso de nova versão, mensagem de acesso, testes e lint |
| **Candidata definitiva (rc3)** | `release/precision-ui-rc3`, ver `RC3-FINAL-17-12.md` | redesign Precision UI + tudo da produção. **Não publicada:** depende do tablet físico e da autorização final |
| rc2 / rc1 | `7126828` / `c44e6da` | candidatas anteriores (referência) |

## 3. Banco de produção: migrations aplicadas (todas registradas em `supabase/migrations`)

| Migration | Aplicada em PROD | Reversão |
|---|---|---|
| etapa 1, privilégios | 02/12 14:34 | `supabase/rollbacks/20261202140000_*` |
| etapas 2 e 3, RPCs com auditoria e RLS por módulo | 02/12 ~18:50 | `rollbacks/20261202185000_*`, `…185100_*` |
| V15-1, preço protegido | 03/12 ~18:40 | `rollbacks/20261203120000_*` |
| V15-4, revogação da coluna de preço | 04/12 19:36 | `rollbacks/20261203120100_*` |
| B3, `escala_wip_modo` → service_role | 14/12 17:35 | `rollbacks/20261204200000_*` |
| R2, custos só com Financeiro | 15/12 19:08 | `rollbacks/20261203120200_*` |
| D3, auditoria imutável dos apontamentos | 16/12 18:35 | `rollbacks/20261211100000_*` |

`supabase/pendentes/` está vazio: só o LEIA-ME.

**Impressão de segurança atual:** 1.352 itens, idêntica à de 16/12 depois da D3. Referência em `C:\dev\backups-prod\d3-auditoria-20261216\impressao-depois.txt`.

## 4. Backups

| Pasta | Conteúdo |
|---|---|
| `C:\dev\backups-prod\` (16 pastas) | um backup antes de cada mudança em PROD (`antes-etapa1…`, `antes-etapas2-3…`, `antes-v15-1…`, `antes-v15-4…`, `grant-wip-20261214`, `r2-20261215`, `d3-auditoria-20261216`, `publicacoes-20261217\backup-pre`), com impressões, integridade e verificações |
| `C:\dev\backups-dev\` | backups do DEV antes de cada mudança + scripts de migração do DEV |
| `C:\Users\mikal\Documents\sittech-rollbacks` | reversões duráveis antigas (contagem física de 03/11) |
| **`C:\dev\backups-recesso-2026\`** | `sittech-app-todas-as-branches-20261217.bundle` (todas as 88 branches locais, 56 delas sem cópia no GitHub; verificado com `git bundle verify`), `branches-locais.txt`, `arquivos-nao-versionados\` (arquivos não commitados de cada worktree, `.tar.gz` + status + diff) |
| `C:\dev\Sittech-Fase10\` | evidências da Fase 10 (rc3, D4, D5, bateria final `rc3-final-1712`) |
| `C:\dev\Sittech-Fase7/Fase8-evidencias.zip` | capturas das fases 7 e 8 |

**Risco:** os backups e 56 branches existem **só neste PC**. Para o recesso, recomenda-se copiar `C:\dev\backups-recesso-2026`, `C:\dev\backups-prod` e `C:\dev\Sittech-Fase10` para um disco externo ou nuvem privada. É uma ação do usuário e não exige conhecimento técnico: copiar e colar as pastas.

## 5. Branches (88 locais) e o que cada grupo é

- **Produção:** `main`.
- **Candidatas:** `release/precision-ui-rc1`, `-rc2`, `-rc3`.
- **Homologação:** `homolog/precision-ui`.
- **Redesign por fase:**
  - `feat/precision-ui-*` (visão geral, navegação, produtos, previsão, capacidade, escala, apontamento, integração, refinos);
  - `feat/precision-ui-fase7-*`, `feat/fase8-*`, `feat/fase9-refinos`.
- **Aprovadas só para a rc3:** `feat/receita-por-peca-ponderada-rc` (D4), `fix/capacidade-limite-100-rc` (D5), `fix/margem-por-produto-rc`, `feat/capacidade-a3-rc` (A3), `perf/rc2-seguro`, `fix/modo-privado-eixos`, `fix/economia-tabela-tablet`. As variantes sem `-rc` são as versões sobre a main.
- **Segurança, já publicadas:** `sec/*` (etapas, V15, PV1/telas, R2, D3, Next, grant WIP).
- **Experimentos e análises, não publicar:** `exp/*`, `audit/*`, `analise/*`, `sim/main-16-12`, `tmp/rc3-ensaio-seguranca`, `release/cadeia-camada1`, `recuperado/trabalho-solto-2026-11-30`.
- **PRs abertos antigos:** `feat/tv-layout-referencia` (#23) e `teste-t-periodos` (#11), sem decisão. Não mesclar sem revisão.
- **Worktree com alteração não commitada:** `.worktrees/pico-postos`. O conteúdo está salvo no backup do recesso.

## 6. Como retomar

1. Ler, nesta ordem:
   - este documento;
   - `RELATORIO-ENCERRAMENTO-2026.md`;
   - `RC3-FINAL-17-12.md`;
   - `BACKLOG-2027.md`.
2. Conferir a produção:
   - abrir `/api/versao`;
   - rodar `prod-leitura.ps1` com `supabase/tests/seguranca/v15/runbook/04-turno-validacao.sql` (alertas devem ser 0);
   - rodar `supabase/tests/seguranca/impressao-seguranca.sql` (deve dar 1.352 itens e 0 diferenças contra a referência).
3. Se o DEV estiver pausado, reativá-lo no painel do Supabase antes de usar a homologação.
4. Próximo marco: o **teste físico no tablet** com o roteiro `fase9/ROTEIRO-FABRICA.md` e `fase10/HOMOLOGACAO-TABLET-PRONTIDAO.md`. Depois, a autorização final para publicar a rc3.

## 7. Como desfazer, se necessário

- **App:**
  - na Vercel, "Promote" do deployment anterior; os ids estão em `PUBLICACOES-*.md` e `C:\dev\backups-prod\publicacoes-20261217\versoes.txt`;
  - ou `git revert -m 1 <merge>` na main.
- **Banco:**
  - executar a reversão da migration com `prod-executar.ps1 -Acao arquivo`, na ordem inversa da aplicação, só com autorização;
  - cada reversão foi testada no banco isolado (ciclo aplicar → reverter → reaplicar).
- **Dados:** restaurar o dump de `backups-prod` correspondente. É o último recurso e exige autorização.

## 8. Pendências que dependem do usuário

- Teste físico no tablet: E15, D34, L08 e as telas da Escala e do Apontamento.
- Autorização final para publicar a rc3 (redesign).
- Confirmar com a fábrica os lançamentos ausentes de 16/12: T2, T3 e 3 do T1.
- Decisões do backlog 2027 (§1 estratégico) e T-13: chave de serviço do DEV nas branches de homologação.
- Copiar os backups para fora do PC (§4).
