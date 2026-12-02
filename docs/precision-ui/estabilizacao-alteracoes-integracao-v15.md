# Estabilização — alterações autorizadas, integração seletiva e V15 (02/12/2026)

## 1. Arquivos protegidos alterados por correção autorizada

O manifesto original (`motores-protegidos.sha256.json`) **não foi alterado**. Situação dos hashes:
- **745 de 755** estão idênticos;
- os **14 do adendo** estão idênticos;
- **10 mudaram**, todos por correção autorizada (tabela abaixo).

| Arquivo | Motivo | Diff autorizado | SHA-256 antes | SHA-256 depois |
|---|---|---|---|---|
| `src/features/intelligence/evals/__tests__/evals.test.ts` | Correção autorizada de TESTE defeituoso (Frente 6); nenhuma regra de produção alterada | commit de testes da Frente 6 | `75369c506b4b610d…` | `800811fd1c2d354a…` |
| `src/features/legacy/SittechApp.tsx` | Correção autorizada: Custos mensais (remove 3 linhas que chamavam f.nome.trim() em custo fixo) | fix/custos-mensais b787347 | `8d583724b099afd3…` | `b20155496d04d091…` |
| `src/features/producao-real/ApontamentosRealizadosPage.tsx` | Correção autorizada: passa podeExcluir (producao_real_historico) e podeReabrirPeriodo (escala_fechamento) ao resumo | fix/permissoes-ui-apontamento 774b60c + d90b722 | `17e23f767a108073…` | `e58e3394c4359340…` |
| `src/features/producao-real/ProducaoRealPainelPage.tsx` | Idem (Painel de apontamento) | fix/permissoes-ui-apontamento 774b60c + d90b722 | `d10f212c76c4d43f…` | `5057d32a16230858…` |
| `src/features/producao-real/ResumoApontamentoModal.tsx` | Correção autorizada: botão Excluir e formulário Reabrir só com a permissão que o servidor exige | fix/permissoes-ui-apontamento 774b60c + d90b722 | `5d05ff4f14d8a5de…` | `ee448fc950e67e68…` |
| `src/features/producao-real/desvios/__tests__/desvios.test.ts` | Correção autorizada de TESTE defeituoso (Frente 6); nenhuma regra de produção alterada | commit de testes da Frente 6 | `ac28ceefdb99af4d…` | `206cd428e9554e2a…` |
| `src/features/producao-real/funcionarios/__tests__/funcionarios.test.ts` | Correção autorizada de TESTE defeituoso (Frente 6); nenhuma regra de produção alterada | commit de testes da Frente 6 | `d8ca6235b2e03aed…` | `a5e8ec56c1cc0701…` |
| `src/features/producao-real/validacao-previsao/__tests__/validacaoPrevisao.test.ts` | Correção autorizada de TESTE defeituoso (Frente 6); nenhuma regra de produção alterada | commit de testes da Frente 6 | `7a1860e81ffcb50e…` | `f33d59f052545075…` |
| `src/features/producao-real/visao-geral/__tests__/visaoGeral.test.ts` | Correção autorizada de TESTE defeituoso (Frente 6); nenhuma regra de produção alterada | commit de testes da Frente 6 | `f73ed0ea0677d1b5…` | `dbecee5032a59e2a…` |
| `src/features/relatorios/__tests__/arquivo.test.ts` | Correção autorizada de TESTE defeituoso (Frente 6); nenhuma regra de produção alterada | commit de testes da Frente 6 | `1928347500bb155b…` | `a88f6fa6e663111a…` |
O que comprova que o comportamento foi preservado:
- **Golden master:** 72 testes, idênticos.
- **Linha de base de permissões:** muda só nas 2 chaves esperadas, em cada uma das 2 telas.
- **Testes de interface:** Custos mensais e Excluir apontamento foram reescritos para o comportamento corrigido; os demais seguem iguais.
- **Motores e regras de cálculo:** nenhum alterado.

## 2. Integração seletiva (publicação futura)

Cada correção nasce numa branch própria a partir de `a414a62`, que é a versão em produção. As branches **não** contêm design system, auditorias, ferramentas de teste nem propostas de segurança.

| Branch (local) | Commits | Arquivos |
|---|---|---|
| `fix/custos-mensais` | `b787347` | `SittechApp.tsx` (−3 linhas) |
| `fix/permissoes-ui-apontamento` | `774b60c` (excluir), `d90b722` (reabrir) | `ResumoApontamentoModal.tsx`, `ApontamentosRealizadosPage.tsx`, `ProducaoRealPainelPage.tsx` |

A branch de trabalho `chore/precision-ui-fase0` recebeu cópias desses commits por cherry-pick, só para testar. **Nunca publicar a partir dela.**

Procedimento para publicar, quando autorizado:
1. Atualizar `main` e conferir que `a414a62` continua sendo a produção.
2. Fazer rebase de cada branch de correção sobre a `main` atual.
3. Conferir `git diff main...fix/<x> --stat`: só os arquivos da tabela.
4. Abrir 1 PR por branch e acompanhar o Preview.
5. Fazer o merge, que é o deploy, com sua autorização.
6. Usar o rollback instantâneo da Vercel se necessário.

## 3. V15 — preço de venda visível a usuários operacionais

| Critério | A1: preço congelado dentro de função protegida (DEFINER) | A2: view sem preço + troca de leituras | A3: aceitar o risco |
|---|---|---|---|
| Segurança / menor privilégio | **Alta**: operador nunca lê o preço | Média: depende de cobrir todas as leituras | Nenhuma |
| Preservação funcional | Alta: o apontamento grava o mesmo valor congelado | Média: várias telas mudam a origem | Total |
| Integridade dos cálculos | **Alta**: o preço vem do banco, não do navegador | Alta | — |
| Compatibilidade com o apontamento | Alta: troca interna das 2 funções de lançamento | Baixa: o lançamento hoje lê o preço como o usuário | — |
| Desempenho | Igual ou melhor: uma ida a menos | Igual | — |
| Manutenção / escalabilidade | Boa: regra num só lugar | Pior: duas fontes de produto | — |

**Recomendação: A1**, em PR próprio de segurança, depois da etapa 3.

Como fazer:
- As funções de lançamento (`registrar_apontamento_producao[_retroativo]`, `registrar_sem_producao[_retroativo]`) passam a ser `SECURITY DEFINER`, com checagem da permissão de apontamento e leitura interna de `produtos.valor_unitario`.
- Depois, a leitura direta de `valor_unitario` é revogada para quem não tem `financeiro`, por meio de uma política de coluna, view ou função para a tela de Produtos.

Antes de revogar, validar no banco local que o apontamento, a Previsão, o Apontado real e os relatórios mostram os mesmos valores (golden e Playwright).

Nada foi aplicado.
