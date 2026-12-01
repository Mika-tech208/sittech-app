# Sittech Gestão → Precision Intelligence — Relatório executivo da Fase 0

Data: 01/12/2026 · Versão de referência: `a414a62` (em produção desde 30/11 20:35Z; árvore idêntica a `614de16`) · Branch local `chore/precision-ui-fase0`, commit local `ff98f3e`. **Sem push, sem merge, sem deploy, nenhuma gravação em PROD.**

Legenda de status: **V** = Verificado · **TA** = Testado e aprovado · **TR** = Testado e reprovado · **DNT** = Documentado, mas não testado · **NV** = Não verificável no ambiente disponível.

## 1. Estado atual do software

| Item | Status |
|---|---|
| PROD roda `a414a62`; `origin/main` = `a414a62`; checkout principal limpo | V |
| Build de produção local (25 s, 42 páginas) | TA |
| Tipos (`tsc`) — 0 erros depois do build; o erro `LayoutProps` antes do build é só ambiente | TA |
| Lint — 46 erros e 42 avisos preexistentes (linha de base, não pode aumentar) | TR (preexistente) |
| Registro de migrations de PROD incompleto (79 de ~110); DEV diverge de PROD em ~20 objetos | V |

## 2. Inventário de módulos e funcionalidades — DNT (documentado pelo código, não clicado)

Cerca de **245 funcionalidades** em 3 documentos (`inventario/01..03`), cada item com arquivo:linha e marcado como verificado no código ou inferido:
- Gestão, Financeiro, Administração, Intelligence e transversais: ~95.
- Planejamento, Escala, TV e Relatórios: ~80, mais 13 APIs e 8 agendadores.
- Produção Real: ~70.

Módulos fora da lista: verificação pública por QR, telas `/dev/*` (bloqueadas em PROD), 6 telas legadas de espera por `?aba=`, TV de escala por período (código morto).

## 3. Arquitetura identificada — V

Next 16 + React 19 + Supabase (RLS + ~150 funções SQL). Sem Tailwind e sem biblioteca de componentes. O tema é central (`THEMES` + `GlobalStyles`, ~2.670 linhas de CSS). O monólito legado `SittechApp.tsx` (`@ts-nocheck`) ainda serve 6 telas. Detalhes em `plano-arquitetura-precision-ui.md`.

## 4. Arquivos e motores protegidos — V

**755 arquivos** com SHA-256 (`motores-protegidos.sha256.json`, conferido: 0 divergências). 71 arquivos MISTOS (lógica + tela), 41 deles fortes, que exigem extrair a lógica antes da troca visual. A regra de CI que bloqueia alteração está proposta e **ainda não implementada** (DNT).

## 5. Resultado real dos testes existentes

| | Testes | Aprovados | Reprovados |
|---|---|---|---|
| Suíte vitest existente | 2.292 | 2.278 (TA) | 14 (TR, todos preexistentes) |

As 14 falhas são preexistentes:
- 4 de ambiente Windows: leitura de arquivo por URL.
- 10 defeitos dos próprios testes: fixtures e helpers errados, e textos que citam "faturamento"/"ROI" justamente para negá-los.

Nenhuma depende de data, e as 8 de Produção Real já falhavam no dia em que foram escritas. **Não são regressões e não indicam erro de cálculo em produção.** Qualquer falha além dessas 14 será regressão.

## 6. Novos testes preparados e executados (arquivos novos; nenhum existente alterado)

| Conjunto | Resultado |
|---|---|
| Golden master dos cálculos (`src/__golden__`): 72 testes e snapshots, estável em 3 execuções e em UTC | TA |
| Permissões, congelamento estático (`src/__linha_de_base__`): 28 testes | TA |
| Banco isolado (`supabase/tests/linha-de-base`): 11 fluxos com 179 asserts, golden de 5 funções SQL e matriz RLS de 234 linhas; executado 2 vezes, banco igual antes e depois | TA (13/13) |
| Suíte completa com os novos: 2.392 testes | 2.378 TA / 14 TR (as mesmas) |

## 7. Linha de base numérica — TA

Congelados:
- **Motores puros:** previsão, capacidade, atingibilidade, gargalos, andamento por apontado real, encerrado, excedente, N/A, custos/margem/lucro-hora por produto e rota, produto canônico, `gerarEscala` (hash oficial), P/D/Q/OEE, paradas multiperíodo, desvios, validação, visão geral.
- **Funções SQL de PROD restauradas:** paradas, indicadores, realizado e apontado real por semana, trechos de ocorrência.

Exceção: o "Ajustar para capacidade" vive dentro da tela, e o golden testa uma **cópia** da regra, não o componente.

## 8. Cobertura dos fluxos críticos

| Fluxo | Status |
|---|---|
| Produto/roteiro, apontamento (retroativo, tempo real, sem produção, editar, excluir), previsão (criar, encerrar, reabrir), ocorrência, regularização, reabrir período, ausência, bloqueio/liberação de recurso, desativar funcionário — no nível do banco | TA |
| Confirmar fechamento físico, gerar escala, PDF, push, criação de usuário, jobs do pg_cron | NV (dependem do servidor Node, pg_net e pg_cron) |
| Fluxos pela interface (cliques, telas, mensagens) e Modo TV | NV (Playwright não instalado; exige sua autorização) |
| Exportações (PDF da escala com SHA/QR, "Exportar PDF" da Previsão, que na verdade gera .html) | DNT |

## 9. Cobertura das permissões

| Item | Status |
|---|---|
| 20 chaves, 2 papéis (admin; usuário com chaves) e o atalho "Supervisão" | V |
| 22 APIs, todas com autenticação no servidor | V |
| Matriz RLS real por perfil (anon, inativo, sem permissão, 2 usuários reais, admin, service_role) | TA |
| Congelamento das guardas e políticas (snapshot) | TA |
| Guardas das telas no navegador por perfil | NV (sem E2E) |

## 10. Defeitos preexistentes (nenhum corrigido)

1. **Custos mensais deve quebrar ao abrir.** O código usa `f.nome`, que não existe no custo fixo, e PROD tem 14 custos fixos. V no código e no dado; **NV na tela**.
2. `/?aba=previsao` usa variáveis inexistentes (V no código).
3. Botões oferecidos a quem o banco recusa:
   - Excluir apontamento para a Supervisão;
   - REABRIR PERÍODO para qualquer pessoa.
4. Vários lançamentos por máquina e período no painel, mas o fechamento e a regularização aceitam só um. Uma parada pode ser contada em dobro nesse caso.
5. "Exportar PDF" da Previsão baixa .html. O nome do PDF da escala sai diferente em 3 lugares.
6. Exclusões sem confirmação: custos, receitas, produtos, máquinas, itens da previsão e "Regerar".
7. Três regras diferentes de "última etapa" quando há empate (Previsão, Indicadores e Escala). Indisponibilidade de máquina tratada de forma diferente entre Capacidade e Escala.
8. `Math.floor` sem tolerância: o "Possível" pode mostrar 1 peça a menos.
9. Gatilho de `jornada_oficial_ausencias` usa uma coluna inexistente: qualquer alteração falha, até para admin; a tela hoje só lê.
10. Menores: formulários limpam mesmo quando a gravação falha; o separador de milhar é rejeitado; a margem da meta diverge entre telas; a senha mínima é 4 numa tela e 6 nas outras; não há "Esqueci minha senha".

## 11. Riscos identificados

- **Autorização só na tela (TA no banco isolado):** qualquer usuário ativo grava direto no banco, sem a chave do módulo, em:
  - previsões (`upsert_previsao_semana`), roteiro, metas, ocorrências, períodos e configuração;
  - apontamentos: altera e exclui sem histórico;
  - a tabela `auditoria`, onde pode inserir linhas.

  Valores financeiros (preço, custo/hora) chegam a quem não tem `financeiro`, e o "Ocultar valores" é só visual. Duas views ignoram a RLS.
- **Risco para a troca visual:** 71 arquivos MISTOS. As telas legadas não têm guarda própria. Os 6 achados da revisão de código dos testes novos (ex.: o golden altera o fuso do processo; a referência é recriada automaticamente se apagada) não foram corrigidos.
- **Ambiente:** o banco isolado é Postgres 16 (PROD é 17), sem Auth, Storage e cron reais, e guarda uma cópia local de dados de PROD sem senha (só 127.0.0.1; o cluster está parado agora).

## 12. Plano de implementação por fase — DNT

A ordem 1→10 proposta é tecnicamente adequada. Ajustes recomendados:
- **Fase 1b — decisões sobre defeitos preexistentes e lacunas de permissão**, antes do piloto. Pela regra "nada muda", a nova tela reproduziria esses defeitos.
- Extrair a lógica dos arquivos MISTOS em PRs próprios, cobertos pelo golden, antes das Fases 5, 7 e 8.
- Tratar a navegação legada `?aba=` como subprojeto na Fase 3.

Detalhes em `plano-arquitetura-precision-ui.md`.

## 13. Estratégia de recuperação

| Item | Status |
|---|---|
| Backup novo de PROD 01/12 09:43 (`fase0-precision-ui-20261201-0943`, SHA-256 registrado) | V |
| Restauração do backup testada no banco isolado: esquema idêntico (1.452 objetos) e contagens idênticas a PROD | TA |
| Tag local `precision-ui/linha-de-base-20261201` | V |
| Rollback instantâneo da Vercel e `git revert` | DNT |
| Restauração sobre PROD | não executada (proibido) |

## 14. Dependências técnicas

- Fonte **Archivo**: não existe na máquina. Requer download (licença SIL OFL) com sua autorização.
- **Playwright**: dependência de desenvolvimento, para testes de interface e Modo TV. Requer autorização.
- **Ambiente com Auth/PostgREST real** (Supabase local ou um projeto de teste novo) para testar a aplicação ponta a ponta. Requer decisão sua.
- Regra de CI dos arquivos protegidos: depende de o GitHub Actions ter permissão de workflow, que hoje o `gh` não tem.

## 15. Bloqueios

- Não há como testar as telas ponta a ponta sem Playwright e sem um ambiente com Auth e API reais.
- A Fase 1 completa (com a fonte) depende do download da Archivo.
- O piloto (Fase 2) depende das decisões sobre os defeitos 1 a 3 e as lacunas de permissão.

## 16. Recomendação

**GO condicionado, somente para a Fase 1 (design system isolado).** Isso significa tokens e componentes novos em arquivos próprios, sem ligá-los a nenhuma tela real.

Critérios atendidos:
- linha de base confiável;
- ambiente isolado confirmado;
- recuperação testada;
- motores com hash e golden master;
- fluxos principais de banco cobertos;
- permissões verificadas;
- riscos identificados.

A Fase 1 não toca motor, banco nem tela, e o golden e o hash detectam qualquer desvio.

**NO-GO para a Fase 2 em diante** até:
1. você decidir o que fazer com os defeitos preexistentes e as lacunas de permissão;
2. autorizar Playwright e o ambiente ponta a ponta, ou aceitar validar as telas manualmente;
3. a regra de CI de proteção estar ativa;
4. a Archivo estar disponível.

Os testes reprovados (14) são preexistentes e explicados acima. Nenhum foi ocultado nem teve a expectativa alterada.
