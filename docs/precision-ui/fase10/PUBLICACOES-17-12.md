# Fase 10: publicações de 17/12/2026

O usuário informou às ~09:00 que **a fábrica encerrou as atividades do ano em 17/12** (não há funcionários na produção) e autorizou antecipar as publicações técnicas e a consolidação da rc3, mantendo todos os critérios de segurança, backup, homologação, integridade e reversão. As conferências agendadas da sessão (14:27 e 17:13) foram canceladas a pedido.

Evidências: `C:\dev\backups-prod\publicacoes-20261217\` (verificações antes e depois de cada etapa, versões, testes) e `C:\dev\backups-prod\pos-d3-20261217\` (conferência pós-D3 e investigação de 16/12).

## 1. Conferência pós-D3 (manhã, só leitura em PROD)

| Hora (real) | Lançamentos de 17/12 | Alertas | Desde a D3 (16/12 18:35:32) |
|---|---|---|---|
| 07:35 | 0 | 0 | 0 criados, 0 alterados, 0 versões, 0 auditoria, 0 histórico/ocorrências/ausências |
| 09:04 | 0 | 0 | idem |
| 09:05 (antes da 1ª publicação) | 0 | 0 | idem |
| 09:23 (antes do #47) | 0 | 0 | idem |

- Preços e custos congelados: 0 alertas (nulo, zero, diferente sem alteração do produto).
- Sessões: admin Windows 08:48 e 09:11, TV 08:51. O celular Android que faz os lançamentos não renovou o acesso desde 16/12 14:18.
- **Auditoria das gravações do dia:** não houve nenhuma gravação legítima em 17/12. Não havia registro para conferir em `auditoria_apontamentos`, e não foi criado nenhum registro fictício. A trilha foi provada na D3 (ver PUBLICACOES-16-12.md e o SQL 01 abaixo).
- **Impressão de segurança de PROD:** 1.352 linhas, **0 diferenças** contra a de 16/12 depois da D3 (`C:\dev\Sittech-Fase10\rc3-final-1712\unit\prod-impressao-1712.txt`).

## 2. Lançamentos ausentes de 16/12 (investigação, nada alterado)

Detalhe em `C:\dev\backups-prod\pos-d3-20261217\0800-INVESTIGACAO-1612.md`.
- **Lançamentos de 16/12:** M1, M2 e M3 tiveram 22 cada. O T1 teve 19 (14:18–14:20); faltaram Rosqueadeira 4, Parafusadeira Pino 2 e Embalagem 17. O T2 e o T3 tiveram 0.
- **Uma só conta lança tudo**, num Android, em lote no fim de cada período. Essa sessão renovou o token pela última vez às 14:18. Em 15/12 ela renovou também às 15h e às 16h.
- **Logs da API (Supabase, 14:00–18:40):** nenhum erro de gravação ou de permissão. Só 3× 400 em `escala_relatorio_fontes`, esperado porque não há Previsão para a semana de 14/12. No horário do T2 só aparece o tráfego da TV.
- **Conclusão:** não há evidência técnica de falha do software. A causa provável é o aparelho ter ficado sem uso depois das 14:20. **A fábrica precisa confirmar.** Nenhum apontamento foi criado, corrigido ou completado.

## 3. Publicações (uma por vez, cada uma verificada antes da seguinte)

Backup de PROD antes da sequência: `publicacoes-20261217\backup-pre` (09:05: public.dump 5.546 KB, migrations-e-cron.dump 149 KB). Nenhuma publicação mexeu no banco.

| Ordem | PR | Conteúdo | Merge (main) | Deploy Vercel | `/api/versao` antes → depois |
|---|---|---|---|---|---|
| 1 | #45 | correção dos 14 testes preexistentes + 11 erros de lint seguros (sem impacto funcional) | `3b8aae2` | success 09:06:16 | dpl_9ph8ut6r… → dpl_EcY7v9Tx… |
| 2 | #46 | mensagem única "Acesso indisponível. Entre em contato com o administrador do sistema." | `4888dc1` | success 09:07:49 | dpl_EcY7v9Tx… → dpl_Aen946CP… |
| 3 | #47 | Next.js 16.3.4 → 16.4.6 (+ eslint-config-next) | `7bbb1f9` | success 09:24:48 | dpl_Aen946CP… → dpl_C7jgbHEv… |

**Depois de cada publicação** (arquivos `smoke-pos45/46/47*.txt`):
- as 15 telas principais e `/api/versao` respondem 200;
- todos os ALERTAS da validação de turno estão em 0;
- 0 gravações desde a D3;
- integridade inalterada.

**#46:** o pacote JS de produção contém a frase nova. A frase antiga ("Esse usuário está inativo") não aparece mais.

**#47:** as rotas de API recusam quem não está autenticado (403/401, como antes). O log de produção da Vercel não mostrou nenhum erro depois do deploy.

### Testes de cada versão

| Versão | vitest | tsc | Outros |
|---|---|---|---|
| main `4888dc1` (após #45 e #46) | 186 arquivos, **2.364/2.364** | 0 | — |
| `sec/next-atualizacao` `87ca6b2` (main + Next 16.4.6) | **2.364/2.364** | 0 | `next build` ok |

Os 2.364 são os 2.361 do #45 mais os 3 do #46. Nenhum teste removido ou pulado. Arquivos: `main-4888dc1-*.txt` e `next-87ca6b2-*.txt`.

### Homologação do Next 16.4.6

**Preview** (banco DEV, chaves só da branch, sem credencial de produção):
- o usuário entrou com o administrador de teste;
- Início, Previsão, Apontamentos realizados, Paradas, Escala, Produtos, Indicadores e TV abriram sem erro de console;
- **Relatórios** mostrou "Não foi possível consultar os relatórios".
  - O log da Vercel mostra a causa: `SUPABASE_SERVICE_ROLE_KEY` não está definida para os Previews dessa branch. O mesmo acontece em `/api/escala/fechamento/selo` e `/api/escala/wip`.
  - **Não é defeito do Next.** A chave não foi cadastrada, por ser segredo e pela regra de não ampliar chaves aos Previews (backlog T-13).

**Local isolado** (o que o Preview não alcançava):
- Ambiente: banco `sittech_f10_aud_e2e`, cópia anonimizada com V15-4 + R2 + B3 + D3 (= PROD), gateway 54323, `next start` 3101, chaves locais de teste.
- Mesmo roteiro na versão A (main, Next 16.3.4) e na versão B (Next 16.4.6):

| Bloco | Next 16.3.4 | Next 16.4.6 |
|---|---|---|
| login (5 perfis) | 5/5 | 4/5 na 1ª rodada (admin: tempo esgotado logo após recriar o banco; nenhum erro no servidor nem no gateway); **5/5 em 2 repetições** |
| estado (telas, grades 22 máquinas, perfis) | 10/10 | 10/10 |
| gravações (fluxos que gravam, com D3) | 9/9 | 9/9 |
| comparar A × B (retratos idênticos) | — | **40/40 iguais** |
| sonda de 43 rotas de API (5 perfis × 7 GET + 8 POST sem token; status + hash do corpo) | 43 | **43, 0 diferenças** |

Arquivos: `e2e-A-*.txt`, `e2e-B-*.txt`, `e2e-comparar.txt`, `sonda-api-A-1634.json`, `sonda-api-B-1646.json`. Os `.env.production.local` temporários foram apagados e os servidores parados.

**Segurança (npm audit, main):** saem o aviso crítico do Next (16.0.0–16.4.4) e o alto do sharp. Restam os transitivos: cross-spawn, vite, brace-expansion, source-map-js, undici e zod (backlog T-6). Não foi feita atualização geral.

### Reversão (para cada publicação)

**Só app.** Nenhuma das três publicações tocou no banco.

Para voltar, publicar de novo o deployment anterior na Vercel ("Promote", usando o id da tabela) ou fazer `git revert -m 1 <merge>` na main.

| Para desfazer | Voltar para o deployment |
|---|---|
| #47 | `dpl_Aen946CP…` |
| #46 | `dpl_EcY7v9Tx…` |
| #45 | `dpl_9ph8ut6r…` (= estado após a D3) |

## 4. rc3

Merge da main nas duas etapas:

| Etapa | Commit | Conflito |
|---|---|---|
| #45 e #46 | `4610d37` | 1, em `RecursosEEvidencias.tsx`: ficou o lado da rc3 (redesign). A única mudança da main naquele trecho era `&quot;`, que já entrou pelo merge automático. |
| #47 | `ed160b1` | nenhum |

Depois do merge, `node_modules` da rc3 deixou de ser um link para a rc2 e foi reinstalado com `npm ci` (Next 16.4.6, React 19.2.8).

A bateria final sobre `ed160b1` está em `RC3-FINAL-17-12.md`.
