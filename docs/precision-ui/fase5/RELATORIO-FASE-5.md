# Fase 5 — Previsão e Capacidade (DEV) + publicação da V15 (03/12/2026)

## 1. Segurança financeira (V15 + Início) — em PRODUÇÃO
| Etapa | Situação |
|---|---|
| 1. Banco V15-1 (views e funções protegidas, compatível) | **Aplicada** 03/12 ~18:40, com a operação encerrada (último lançamento 16:55; 0 sessões). Backup `C:\dev\backups-prod\antes-v15-1-preco-20261203-*`. Impressão: 1327 itens, 0 diferenças. Smoke: admin 20 preços; operador 0 linhas nas views, `pode_ver_preco_venda()=false` |
| 2. App adaptado + proteção do Início | **No ar**: PR #36 → main `f10e322`, Vercel success; o código da V15 está confirmado no pacote servido |
| 3. Turno de validação | **04/12**, nos horários de sempre (checklist no runbook §3) |
| 4. Revogação da leitura direta (V15-4) | Pronta e testada em `supabase/pendentes/`. **Aguarda autorização** |
| R2 (custos via histórico sem Financeiro) | Migration independente em `sec/r2-custos-historico` (30/30). Hoje afeta 0 contas. Decisão de negócio pendente |

**Validação antes de publicar** (detalhes em `seguranca/v15-publicacao-resultados.md`):
- SQL V15 33/33.
- Regressão das etapas 1–3 OK.
- Compatibilidade, com fluxos 16/16 em todas as combinações: app atual × V15-1, app novo × V15-1 e app novo × V15-1+V15-4.
- Admin e Financeiro com números idênticos.
- 0 respostas de rede com preço para os perfis sem Financeiro.
- Preço congelado preservado.
- tsc, eslint e build OK.

**Risco aceito e registrado:** é possível inferir qual produto "vale mais" pela ordem e pelas quantidades da Escala. O motor não foi alterado.

**Reversões independentes:** app pelo Instant Rollback da Vercel; banco com `supabase/rollbacks/20261203120000_*`.

## 2. Previsão semanal (DEV, `feat/precision-ui-previsao`)
Detalhes em `fase5/previsao.md`.
- **Domínios:** a tela está organizada em três: 1 · Programação, 2 · Capacidade e 3 · Andamento. Os componentes filhos não foram alterados.
- **Indisponível nunca vira zero:** aparece "—" com "estimativa indisponível".
- **Modal de foto ampliada:** modernizado, com o comportamento preservado.
- **Testes:**
  - Playwright 20/20, com 11 cenários idênticos ao antes;
  - gravações conferidas no banco; a simulação não grava;
  - PDF ok;
  - vitest 922;
  - tsc, eslint e build ok;
  - 3 de 769 arquivos protegidos tocados, todos de apresentação.

## 3. Capacidade semanal (DEV, `feat/precision-ui-capacidade`)
Detalhes em `fase5/capacidade.md`.
- **Régua de 100%:** acima de 100% é sobrecarga, com hachura e selo.
- **Configuração da semana × cadastro permanente:** separados com clareza.
- **Testes:**
  - Playwright 10/10, idêntico ao antes;
  - vitest 405;
  - golden 74/74;
  - tsc e build ok;
  - 1 arquivo protegido tocado (só JSX).

## 4. Defeitos preexistentes encontrados (correções futuras, em tarefas separadas)
1. **"Analisar cobertura" derruba a Previsão em semanas a partir de 09/11** (`CargaAdicionalEtapas.tsx:56` não trata a resposta "indisponível"). Provável em PROD.
2. **Histórico semanal intermitente** (lotes de 6 semanas).
3. **Gateway de testes:** a origem fica em variável global (só no harness).

## 5. Integração futura
As branches de redesign partem de uma base anterior ao arredondamento (#34) e à V15 (#36). Antes de integrar:
- rebasear sobre a main;
- regravar as referências ANTES, com aprovação;
- tratar os conflitos previstos em `CapacidadeSemanalPage.tsx` e `PrevisaoSemanalPage.tsx`.

## Evidências
- Imagens: `C:\dev\Sittech-Fase5\` (previsao/, capacidade/).
- ZIP: `C:\dev\Sittech-Fase5-Previsao-Capacidade.zip`.
