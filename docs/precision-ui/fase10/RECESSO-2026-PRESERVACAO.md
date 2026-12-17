# Sittech Gestão: preservação para o recesso e retomada em janeiro de 2027

Atualizado em 17/12/2026 (fim do dia, com a rc4 e a correção F1). Este documento permite retomar o trabalho **sem a conversa que o produziu**. Nada foi apagado: nenhuma branch, backup ou evidência.

## 1. Onde está cada coisa

| O quê | Onde |
|---|---|
| Repositório | GitHub `Mika-tech208/sittech-app`; clone local `C:\dev\sittech-app` |
| Produção (app) | Vercel, time `sittech`, projeto `sittech-app`; https://sittech-app.vercel.app; `/api/versao` mostra o deployment atual |
| Produção (banco) | Supabase `qcmottqryawyrghdepel` (PROD) |
| Banco de testes do Preview e da homologação | Supabase `zjwcomwjmhsloyxfypax` (DEV). **Pode pausar sozinho:** reativar pelo painel do Supabase. |
| Homologação privada (Preview) | https://sittech-app-git-homolog-precision-ui-sittech.vercel.app (branch `homolog/precision-ui` = **rc4 `536a212`**, banco DEV com V15/R2/B3/D3 **+ F1**, valores sintéticos; protegida pelo login da Vercel) |
| Credenciais de homologação | `C:\dev\Sittech-Homologacao\ACESSO-HOMOLOGACAO.txt`. Nunca copiar para documentos ou mensagens. O arquivo tem quebras de linha mistas: editar só acrescentando ao final. |
| Documentação do programa | branch `chore/precision-ui-fase0` (worktree `.worktrees/precision-ui-fase0`), pasta `docs/precision-ui/` (fases 0–10) |
| Ferramentas de PROD | `C:\dev\ferramentas\prod-leitura.ps1` (só leitura, trava read-only; usar SQL só com ASCII) e `prod-executar.ps1` (backup ou execução de arquivo, só com autorização) |
| Testes de interface locais | Postgres 16 no WSL (`/tmp:55432`): bancos `sittech_isolado` (cópia de PROD de 01/12) e `sittech_e2e_integ_modelo` (anonimizado); harness em `.worktrees/f10-mat/e2e-f10` (matriz), `e2e-d3-apontamento` (na main) e `precision-ui-fase0/e2e` (gateway e senhas de teste) |

## 2. Versões

| | Commit | Observação |
|---|---|---|
| **Produção (main)** | `7bbb1f9` | deployment `dpl_C7jgbHEvu94thELTduu63acRmvJ7` (17/12 09:24): Next 16.4.6, D3, R2, V15, PV1, B3, aviso de nova versão, mensagem de acesso, testes e lint |
| **Candidata definitiva (rc4)** | `release/precision-ui-rc4` = tag `precision-ui-rc4` = **`536a212`**; ver `RC4-FINAL-17-12.md` | rc3 + correção do F1 (Capacidade para não administradores) + teste da D3 com data fixa. **Não publicada:** depende do tablet físico e da autorização final. **Exige a migration F1 no banco de PROD junto com a publicação** (§3) |
| rc3 (referência histórica) | `release/precision-ui-rc3` = tag `precision-ui-rc3` = `ed160b1`; ver `RC3-FINAL-17-12.md` | preservada sem alteração; tem o defeito F1 |
| rc2 / rc1 | `7126828` / `c44e6da` | candidatas anteriores (referência) |
| Correção F1 (branch de trabalho) | `fix/f1-capacidade-servidor` = `536a212` | mesma coisa que a rc4 |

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

**Pendente (não aplicada em PROD):** `supabase/pendentes/20261217100000_seguranca_f1_capacidade_service_role.sql` (na rc4, não na main).
- O que faz: leitura **por coluna**, só para o `service_role` (chave do servidor), de `categorias (id, nome)`, `configuracoes_empresa (id, dias_uteis, dias_uteis_semana)`, `fixed_costs (id, descricao, categoria_id, valor, ativo, created_at)` e `funcionario_custos (id, funcionario_id, descricao, valor)`.
- Por quê: sem ela, a Capacidade da rc4 dá erro para perfis com Capacidade (no Supabase real, até para o admin quando a rota é usada). A main atual não precisa dela.
- Quando: **na mesma janela da publicação da rc4**, antes do merge (a main ignora essas permissões), só com autorização específica. Ver `PLANO-PUBLICACAO-RC4.md`.
- Reversão: `supabase/rollbacks/` (mesmo nome); testada no banco local e no Supabase hospedado de homologação (17/12).
- Já aplicada no DEV (homologação) em 17/12, depois do backup `C:\dev\backups-dev\dev-antes-f1-homologacao-20261217`.

**Impressão de segurança atual:** 1.352 itens, idêntica à de 16/12 depois da D3. Referência em `C:\dev\backups-prod\d3-auditoria-20261216\impressao-depois.txt`.

## 4. Backups

| Pasta | Conteúdo |
|---|---|
| `C:\dev\backups-prod\` (16 pastas) | um backup antes de cada mudança em PROD (`antes-etapa1…`, `antes-etapas2-3…`, `antes-v15-1…`, `antes-v15-4…`, `grant-wip-20261214`, `r2-20261215`, `d3-auditoria-20261216`, `publicacoes-20261217\backup-pre`), com impressões, integridade e verificações |
| `C:\dev\backups-dev\` | backups do DEV antes de cada mudança + scripts de migração do DEV |
| (`~/Documents/sittech-rollbacks`, citado em notas antigas) | ficou no Mac antigo; **não existe neste PC**. Só tinha a reversão da contagem física de 03/11, já sem uso |
| **`C:\dev\backups-recesso-2026\`** | **`sittech-app-todas-as-branches-20261217-final.bundle`** (41 MB: as 90 branches locais, 56 delas sem cópia no GitHub, + tags rc3/rc4 + referências do GitHub; verificado e **recuperação testada** em 17/12: clone a partir do arquivo com rc3 `ed160b1`, rc4 `536a212`, main `7bbb1f9` e a migration F1), o bundle anterior da manhã, `branches-locais-final.txt`, `arquivos-nao-versionados\` (11 `.tar.gz`, todos abertos sem erro, incluindo o harness `f10-mat-e2e-f10`) |
| `C:\dev\Sittech-Fase10\` | evidências da Fase 10 (rc3, D4, D5, bateria final `rc3-final-1712`, **rc4 e F1 em `rc4-1712`**) |
| `C:\dev\Sittech-Fase7/Fase8-evidencias.zip` | capturas das fases 7 e 8 |

**Integridade (17/12):** os 41 arquivos de dump de PROD e DEV abrem sem erro (`pg_restore -l`); os 11 pacotes de arquivos não versionados abrem sem erro; o bundle final foi verificado e restaurado num clone de teste.

**Risco:** os backups e 56 branches existem **só neste PC**. Ver §4.1.

### 4.1 O que copiar para um disco externo ou nuvem privada **criptografada** (ação sua: copiar e colar as pastas)

| Prioridade | Pasta | Tamanho | Por quê |
|---|---|---|---|
| 1 (essencial) | `C:\dev\backups-recesso-2026` | 43 MB | todas as branches e versões (inclusive rc3/rc4) e os arquivos não salvos no Git |
| 1 (essencial) | `C:\dev\backups-prod` | 68 MB | backups da produção antes de cada mudança (**dados reais e financeiros**: só em local criptografado) |
| 1 (essencial) | `C:\dev\backups-dev` | 75 MB | backups da homologação e os scripts que a reconstroem (necessário para restaurar a homologação inteira) |
| 2 | `C:\dev\Sittech-Fase10` | 28 MB | evidências da Fase 10, da rc3 e da rc4 |
| 2 | `C:\dev\ferramentas` | 16 KB | scripts de leitura/execução em PROD (não contêm senhas: leem de arquivo local) |
| 3 (opcional) | `C:\dev\Sittech-Fase5b`…`Sittech-Fase9` e os `.zip` de fases | ~500 MB | capturas das fases anteriores |

**Não copiar para lugar público nem para o GitHub:** nenhuma dessas pastas (têm dados de PROD) e nunca os arquivos `.env*` de `C:\dev\sittech-app` nem `C:\dev\Sittech-Homologacao` (senhas). As chaves podem ser obtidas de novo nos painéis da Vercel e do Supabase; se quiser guardá-las, só num cofre de senhas.

## 5. Branches (90 locais) e o que cada grupo é

- **Produção:** `main`.
- **Candidatas:** `release/precision-ui-rc1`, `-rc2`, `-rc3` (referência histórica), **`-rc4` (definitiva)**; tags `precision-ui-rc3` e `precision-ui-rc4`.
- **Correção F1:** `fix/f1-capacidade-servidor` (= rc4).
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
   - `RC4-FINAL-17-12.md` (e, como histórico, `RC3-FINAL-17-12.md`);
   - `PLANO-PUBLICACAO-RC4.md`;
   - `BACKLOG-2027.md`.
2. Conferir a produção:
   - abrir `/api/versao`;
   - rodar `prod-leitura.ps1` com `supabase/tests/seguranca/v15/runbook/04-turno-validacao.sql` (alertas devem ser 0);
   - rodar `supabase/tests/seguranca/impressao-seguranca.sql` (deve dar 1.352 itens e 0 diferenças contra a referência).
3. Se o DEV estiver pausado, reativá-lo no painel do Supabase antes de usar a homologação.
4. Próximo marco: o **teste físico no tablet** com o roteiro `fase9/ROTEIRO-FABRICA.md` e `fase10/HOMOLOGACAO-TABLET-PRONTIDAO.md` (na homologação, que já está na rc4). Depois, a autorização final para publicar a rc4 **com a migration F1** (`PLANO-PUBLICACAO-RC4.md`).
5. Os testes da D3 não dependem mais da data do computador (T-12 resolvido): `bash supabase/tests/seguranca/d3/executar.sh` deve dar 197/197 nas duas bases.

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
- Autorização final para publicar a rc4 (redesign) e, na mesma janela, a migration F1 no banco de PROD.
- Confirmar com a fábrica os lançamentos ausentes de 16/12: T2, T3 e 3 do T1.
- Decisões do backlog 2027 (§1 estratégico) e T-13: chave de serviço do DEV nas branches de homologação.
- Copiar os backups para fora do PC (§4).
