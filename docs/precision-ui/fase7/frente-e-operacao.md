# Fase 7 — Frente E: Operação (Precision UI)

Data: 04/12/2026 · Branch: `feat/precision-ui-fase7-operacao` (a partir de `feat/precision-ui-apontamento`, 2de3b3a) · Worktree `.worktrees/fase7-operacao`
Escopo: SÓ DEV/local. Nada de push, PR, merge, deploy, flag ou PROD. Modo TV e Sittech Intelligence não alterados.
PDF semanal (hash + QR) e página pública de verificação: código intocado.

## Commits (um por módulo)

| Commit | Módulo |
|---|---|
| `d03718e` | harness e2e (`e2e-fase7/`, fora do `tsconfig`) |
| `46f3c97` | harness: normalização do relatório gerado na hora + capturas |
| `967bd47` | Apontamentos realizados (`/producao-real/apontamentos`) + `src/features/producao-real/operacao.css` |
| `c236cb0` | Faltas e Ausências (`/producao-real/ausencias`) |
| `371df49` | Relatórios (`/relatorios`) |

## O que mudou (só apresentação)

Mesmo padrão da Fase 6: `PrecisionRoot` (tema do app, Archivo) + CSS que repinta as classes `stx-*` existentes. Os controles
`stx-ap-*`/`stx-apr-*` (campos, botões, linhas, modais) reaproveitam `apontamento.css` da Fase 6 (56 px nas ações, 64 px nas críticas);
`operacao.css` (classe `pxop`) traz o que é próprio destas telas.

- **Apontamentos realizados** (já estava no escopo Precision desde a Fase 6): grade de filtros 4 colunas (≥1280 px) / 2 / 1;
  foco visível nas linhas; referência em âmbar. **Teclado**: cada linha ganhou `role="button"`, `tabIndex={0}` e `onKeyDown`
  (Enter/Espaço chamam a mesma `setApontamentoSelecionado` do clique); `aria-expanded` no botão Filtros. Excluir/editar/converter,
  REGULARIZAR e seus gates continuam iguais.
- **Faltas e Ausências**: conteúdo em `PrecisionRoot className="pxap pxop pxop-ausencias"` e camada dos modais em
  `"pxap pxap-camada pxop"`. "+ Registrar ausência" verde de 64 px; atraso EM ABERTO com fundo de alerta (a marca vermelha inline
  continua); resumo do período e tabela por funcionário em placas; prévia do lote. Linhas acessíveis por teclado (a linha EM ABERTO
  só ganha `tabIndex`/`onKeyDown`, sem `role="button"`, porque contém os botões FUNCIONÁRIO CHEGOU / INFORMAR HORÁRIO).
- **Relatórios**: lista em `PrecisionRoot className="pxop pxop-relatorios"`: seção em placa, filtros, tabela com código numa linha
  e coluna **Ações fixa à direita** enquanto a tabela rola; badges (principal grafite, final verde-wash); cards no celular.
  `ListaArquivo.tsx` e `estilos.ts` sem mudança.

Nada de bloqueio novo de página (PV1 segue pendente). Nenhum indicador novo. V15 inalterada (nenhum valor monetário novo).

## Arquivos protegidos tocados (todos MISTOS; só JSX/atributos)

| Arquivo | Mudança |
|---|---|
| `src/features/producao-real/ApontamentosRealizadosPage.tsx` | classe `pxop` no `PrecisionRoot` existente; `aria-expanded`; `role`/`tabIndex`/`onKeyDown` na linha (chama a mesma função do clique) |
| `src/features/ausencias/AusenciasPage.tsx` | 4 imports; 2 envoltórios `PrecisionRoot`; `aria-expanded`; `tabIndex`/`onKeyDown` (+ `role` na linha comum) |
| `src/features/relatorios/RelatoriosPage.tsx` | 3 imports; envoltório `PrecisionRoot` |

Hashes dos 769 protegidos: 766 iguais à base 2de3b3a; só os 3 acima diferem. Iguais ao manifesto: 728 na base, 726 no HEAD.
`git diff 2de3b3a..HEAD -- src` só tem 4 arquivos (os 3 acima + `operacao.css`): nada em `src/features/escala`,
`src/app/relatorios` (página pública de verificação), `src/app/api`, `src/features/intelligence` nem no Modo TV.

## Validação (números reais)

Ambiente isolado: Postgres WSL `sittech_e2e_fase7op` (cópia do modelo + semente da Fase 6), PostgREST 54332, gateway 54322, Next 3103.
Relógio do navegador fixo em 01/12/2026 10:30 (SP); servidor no relógio real (04/12/2026).

- **Conteúdo antes × depois (4 perfis: admin, operador A, operador B, sem permissão)**: 11 testes, **52 retratos — 52/52 idênticos**
  (3 telas × 4 perfis; filtros, lista de 01/12, resumo e edição de produção e de sem produção, confirmação de exclusão, conversão
  para admin/A/B; REGULARIZAR; Ausências de novembro, detalhe, edição, registrar, atraso, atraso em aberto e lote para admin/B;
  Relatórios com versões, filtro Planejado e busca vazia).
- **Gravações**: 12 fluxos, **12/12 idênticos** (chamadas, diff do banco inteiro e tela):
  editar produção, editar sem produção, converter (operador A), excluir (admin, 204), editar em 06/11 M3 por operador B e A
  (aceito, 200), registrar falta (+ processar escala), lote de atestado 02–04/12 (3 registros), atraso em aberto (400: "só pode ser
  registrado para hoje" — relógio do navegador 01/12 × servidor 04/12, igual antes e depois), editar ausência, atraso com chegada,
  Relatórios: baixar PDF (`SITTECH_Revezamento_2026-11-23_a_2026-11-29_v2.pdf`, começa com `%PDF-`) e gerar nova versão.
- **Determinismo do harness** (antes × antes2): 64/64.
- **Toque** (admin, `hasTouch`, Realizados com filtros/resumo/edição e Ausências com filtros/detalhe/edição/registrar em lote):
  768×1024 e 1024×768 — **ANTES 59 de 308 alvos abaixo do mínimo (menor 16 px); DEPOIS 0 de 308 (menor 56 px)**.
  Mínimo 64 px nas linhas e nas ações críticas, 56 px nas demais.
- **Teclado**: ANTES a linha não recebia foco; DEPOIS recebe foco com contorno visível e abre o resumo com Enter e com Espaço.
- **vitest / tsc / eslint / next build**: ver "Verificações estáticas" abaixo.
- **Capturas** (5): `C:\dev\Sittech-Fase7\operacao\` — 01 Realizados 1920 claro, 02 Ausências tablet 1024 escuro,
  03 Registrar ausência em lote 768 claro, 04 Relatórios 1366 escuro, 05 Relatórios 390 claro.

## Verificações estáticas

- **vitest** (suíte completa): 2511 passaram, 14 falharam — as mesmas 14 da linha de base (`falhas-preexistentes.md`):
  8 de Produção Real, as 4 conhecidas de `relatorios/arquivo.test.ts` (não alteradas) e 2 de evals do Intelligence.
- **tsc --noEmit**: 0 erros. **eslint** dos 3 arquivos tocados: 0 problemas.
- **next build** (com `.next` limpo): sucesso; rotas `/relatorios` e `/relatorios/escala/verificar/[id]` geradas.

## Comparador (normalizações, todas de valores gerados pelo servidor)

As da Frente D (data/hora real, carimbos ISO, uuids criados pelo fluxo, RPCs de leitura como multiconjunto) e, para a nova versão
de relatório: "dd/mm/aaaa [às] hh:mm[:ss]" de hoje, `hash_sha256`, `pdf_sha256`, `pdf_bytes` e os bytes do PDF — todos dependem
do instante de geração. O conteúdo do relatório (dias, períodos, ausências, cobertura…) continua comparado campo a campo.
Ajustes de roteiro feitos **antes** de gravar a referência (não são regravação): fluxos 05/06 usam a linha "Montagem 19" (produto
ativo; nas linhas com produto inativo a edição parava em "Este produto está inativo."); o fluxo 11 usa outro funcionário (o do
fluxo 07 já tinha falta em 01/12).

## Divergências e limites (registrados, não corrigidos)

- No banco de teste, editar um apontamento do período 06/11 M3 foi aceito (200) para operador A e B, sem pedir REABRIR PERÍODO.
  O comportamento é o mesmo antes e depois; a regra do período confirmado não foi alterada nem investigada aqui.
- Atraso em aberto depende do relógio do servidor (04/12) × navegador fixo (01/12): a gravação real não foi exercida.
- O Modo TV, o Intelligence, o PDF e a página de verificação não foram reexecutados visualmente (código sem diff).

## Riscos

- `AusenciasPage` e `RelatoriosPage` montam o `AccountModal`; na Frente D ele ganha envoltório Precision — sem conflito de arquivo,
  mas o merge das duas frentes deve ser revisto em conjunto.
- A grade de filtros de Realizados passa a 2 colunas entre 600 e 1279 px (para a data não ser cortada no tablet).

## GO/NO-GO

**GO** para revisão (DEV). Publicação depende de autorização do usuário.
