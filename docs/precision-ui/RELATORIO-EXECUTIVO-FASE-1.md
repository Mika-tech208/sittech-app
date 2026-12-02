# Sittech Precision UI — Relatório executivo da Fase 1

Data: 02/12/2026.
- **Branch local:** `chore/precision-ui-fase0`, 10 commits locais sobre `a414a62`, que é a versão em produção.
- **O que não houve:** push, merge, deploy, migration ou alteração em produção.
- **Telas reais:** nenhuma tocada. O único arquivo original alterado é `package.json`/lockfile, para o Playwright de desenvolvimento.

## Verificação final (resultados reais)

| Verificação | Resultado |
|---|---|
| Build de produção | ✅ aprovado (`evidencias/build-fase1.log`) |
| Typecheck (`tsc`) | ✅ 0 erros |
| Lint | Código novo: 0 erros (2 avisos herdados da Fase 0). Projeto: 46 erros preexistentes, sem aumento |
| Testes unitários (vitest) | 2.561 testes: 2.547 ✅ e **14 ❌, as mesmas 14 falhas preexistentes** (4 de configuração, 10 defeitos dos próprios testes), nenhuma nova |
| Design system | 164/164 ✅ |
| Golden master + permissões + defeitos | 105/105 ✅ (inclui 72 golden e 28 de permissões) |
| Playwright (software original) | **29 ✅, 0 ❌, 2 pulados de propósito**, em 3 rodadas consecutivas com o banco recriado a cada uma |
| Motores protegidos | **755/755 hashes idênticos**; nenhum arquivo de `src/`, `supabase/` ou `scripts/` da versão original alterado |
| Catálogo em produção | `/dev/precision-ui` responde **404** em modo produção (testado com `next start`) |
| Revisão de segurança das alterações locais | Nenhuma vulnerabilidade de alta confiança. Dois reforços aplicados: o gateway aceita só a origem do app local, e a anonimização aborta se sobrar nome real |
| Repositório | Limpo; artefatos locais (segredos de teste, referências com valores reais, resultados) ignorados pelo git |

Hash não é prova suficiente de preservação. A preservação é sustentada pelo **golden master** (cálculos), pelos testes de permissões e pelo Playwright (comportamento das telas), todos idênticos antes e depois.

---

## A — Design system

**Resultado:** a fundação visual da V5 está pronta e isolada, sem ligação com nenhuma tela real.
- Tokens nos temas claro e escuro.
- 33 componentes: 16 fundamentais e 17 industriais.
- Fonte Archivo local, com licença OFL e versão fixada.
- Catálogo em `/dev/precision-ui`.

**Validação visual (navegador real):** inspecionei as 48 capturas.
- Identidade Sittech respeitada: verde só como acento e texto preto sobre o verde.
- Foco por teclado visível nos dois temas.
- Estados N/A, encerrado e pausado distintos.
- Máquina parada, pendente, apontada e sem produção diferenciadas por texto e ícone, não só por cor.
- Nenhum erro de página.

Corrigi 1 defeito comprovado: a barra de destaque da tabela cobria o início do texto (especificidade do CSS).

**Evidências:** `docs/precision-ui/imagens-design-system/` (48 PNG) e `C:\dev\Sittech-Precision-UI-Fase1-design-system-imagens.zip` (9,2 MB).

**Pendências e riscos:**
- Na Archivo em largura expandida, o "R$" das métricas grandes parece "Rs". É o desenho da fonte, não erro; é preciso decidir se a moeda usa largura normal.
- No tablet, a barra de abas do catálogo corta o último item (só no catálogo).
- Menu, barra superior e logo ficam para a Fase 3; o símbolo isolado da marca continua pendente.

**Decisões necessárias:** a aprovação visual das imagens e o "R$".

**GO** para usar como base. Ligar a telas reais só com a sua autorização da Fase 2.

## B — Testes automatizados

**Resultado:** o software original agora tem testes de interface reais.
- **Ambiente:** 100% local, com banco anonimizado (0 nomes reais remanescentes entre 34 conferidos), e o navegador bloqueia qualquer acesso externo.
- **Classificação das 17 falhas iniciais:**
  - 9 eram referência inexistente;
  - 6 eram defeito do próprio teste;
  - 1 é defeito preexistente do software: a mensagem para usuário inativo;
  - 1 era de infraestrutura (auxiliar de contagem).
  - Nenhuma é falha funcional nova. Detalhe em `testes-interface.md`.

**Comportamento real registrado:**

| Fluxo | Resultado atual |
|---|---|
| Apontamento + refugo (desktop e tablet) | Grava 123 produzidas e 7 de refugo |
| Excluir apontamento (supervisão) | Botão aparece, mas o banco recusa |
| Gerar escala e regerar | **Recusados**, porque a escala automática está desligada (modo manual, como em PROD) |
| Gerar PDF | Funciona: 2 páginas, PDF válido |
| Fechar período | **Recusado**, porque o fechamento físico está desligado |
| Push | Servidor responde "não configurado"; nada sai da máquina |
| Modo TV | Sem R$, igual em desktop e tablet |
| Permissões de menu e de rota | Conferidas para 4 perfis |

**Pendências e riscos:**
- Gerar escala e fechar período **com o motor ligado** não foram testados, porque PROD está em modo manual.
- Envio real de push, administração de usuários e upload de foto também não foram testados.
- O relógio do servidor é o real.
- As referências ficam só nesta máquina, porque contêm números reais da empresa.

**Decisões necessárias:** se quiser validar a escala e o fechamento ligados, autorizar ligar as flags **só na cópia local**.

**GO** como linha de base para a Fase 2.

## C — Segurança

**Resultado:** 15 vulnerabilidades comprovadas.
- **As 4 graves:** previsão, roteiro e turnos/dias úteis podem ser alterados por qualquer usuário ativo, e apontamentos podem ser apagados sem histórico.
- **Não resolvida pela correção experimental:** V15, o preço de venda continua legível por qualquer ativo, porque o próprio lançamento precisa lê-lo. Há 3 alternativas de correção.
- **Exploração:** não há evidência de uso malicioso. Houve 23 exclusões de apontamento sem histórico em 04 e 05/11, compatíveis com correções da implantação daqueles dias. Parte das tabelas expostas não tem trilha de versões, então não dá para afirmar nada sobre elas.

Respostas completas, riscos de cada etapa e o que foi ou não testado estão em `seguranca/esclarecimentos-e-plano-remediacao.md`.

**Pendências:** a conferência só leitura em PROD (etapa 0) e o teste das telas com a correção aplicada.

**Decisões necessárias:** autorizar a etapa 0 (só leitura) e, depois, as etapas 1 a 3, uma por vez.

**GO para a etapa 0. NO-GO para aplicar qualquer correção** sem nova autorização e sem testar as telas com a proposta.

## D — Defeitos preexistentes

**Resultado:** diagnóstico completo e patches prontos, nenhum aplicado.
- **Custos mensais:** confirmado no navegador com os dados locais; a tela inteira fica inacessível.
- **Excluir apontamento:** a regra correta é admin ou `producao_real_historico`.
- **Reabrir período:** a regra correta é admin ou `escala_fechamento`.
- **Correção proposta:** em ambos, corrigir a tela, sem ampliar o banco.

**Ordem recomendada** (`defeitos/ordem-de-correcao.md`):
1. Custos mensais.
2. Excluir apontamento.
3. Reabrir período.
4. Os 14 testes defeituosos.
5. Os demais.

Os itens 1 a 3 são pré-requisito do piloto visual.

**Decisões necessárias:** autorizar os PRs de correção 1 a 3, cada um separado.

**GO** para corrigir em PRs próprios, com autorização.

## Proteção dos motores

| Item | Valor |
|---|---|
| Manifesto original (755 hashes) | inalterado, confere 100% |
| MISTOS avaliados | **85**: os 71 originais + 14 novos (adendo com hashes em `motores-protegidos-adendo-fase1.json`) |
| MISTOS de produção | **82**: ALTO 33, MÉDIO 38, BAIXO 11 |
| Fora da contagem | 3 páginas de teste `/dev`, que não são produção |

As extrações necessárias antes de cada fase visual estão em `mistos-risco.md`.

## Recomendação de ordem de execução

1. **Correção de Custos mensais.** É um bug ativo em produção, de risco mínimo (3 linhas) e com teste pronto.
2. **Correção das inconsistências de permissão na interface** (excluir e reabrir). Esconde o que o banco já recusa e não amplia permissão nenhuma.
3. **Correções críticas de segurança**, em etapas:
   - etapa 0 já (só leitura);
   - etapas 1 e 2 em seguida;
   - etapa 3 (RLS por módulo) fora do turno, depois dos itens 1 e 2, porque depende das telas não oferecerem ações que passarão a ser recusadas.
4. **Primeira implementação visual em DEV** (Fase 2, Visão geral). Só depois dos itens 1 e 2, com a etapa 3 de segurança implantada ou com data marcada. Assim o piloto já nasce sobre regras corretas e os testes de interface servem de prova.

Cada item vai em PR próprio, sem misturar segurança, correção funcional e redesign.

## Status da Fase 1

Os critérios de conclusão foram atendidos:
- design system;
- fonte;
- catálogo;
- build;
- testes de componentes;
- infraestrutura Playwright;
- primeiros testes do original;
- relatório de segurança;
- plano de correção;
- diagnóstico de defeitos;
- revisão dos testes da Fase 0;
- integridade do software.

Ficam registrados como limites, sem bloquear a fase:
- a escala e o fechamento com o motor ligado não foram testados;
- a decisão sobre o "R$" da fonte;
- a conferência de segurança em PROD (etapa 0).

**Aguardo sua autorização expressa para qualquer próximo passo.**
