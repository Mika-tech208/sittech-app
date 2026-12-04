# Fase 7 — Frente D: Cadastros (Precision UI)

Data: 04/12/2026 · Branch: `feat/precision-ui-fase7-cadastros` (a partir de `feat/precision-ui-integracao`, 988cc99) · Worktree `.worktrees/fase7-cadastros`
Escopo: SÓ DEV/local. Nada de push, PR, merge, deploy, flag ou PROD. Sem integração com a Plataforma Ninja.

## Commits (um por módulo)

| Commit | Módulo |
|---|---|
| `f6ab5ca` | harness e2e (`e2e-fase7/`, fora do `tsconfig`) |
| `98fd9e0` | Máquinas (`/maquinas`) + `src/features/cadastros/cadastros.css` |
| `056a3d2` | Funcionários — cadastro (`/?aba=funcionarios`) |
| `f24a5b7` | Usuários (`/?aba=usuarios`) |
| `de278b3` | Importar dados (`/?aba=importar`) |
| `0cee4a4` | Dados importados (`/?aba=prDadosImportados`) |
| `b5b8c69` | Minha conta (modal global) |
| `6a8d097` | harness: normalizações do comparador (ver "Comparador") |
| `796051a` | CSS: respiro do conteúdo alinhado aos breakpoints reais do shell |

## O que mudou (só apresentação)

Padrão da Fase 6: o conteúdo de cada tela entra num `PrecisionRoot` (tema claro/escuro do app, fonte Archivo, classe `pxcad`)
e `cadastros.css` repinta as classes `stx-*` que já existiam. DOM, textos, rótulos, campos, opções, ordem e ações são os mesmos
(provado pelo e2e de conteúdo). Variáveis antigas (`--text`, `--accent`, `--danger`…) apontam para os tokens `--px-*` dentro do escopo,
então os estilos inline antigos também seguem o design system. Marca Sittech: grafite + neutros, verde #30B09B só no CTA principal
e no item ativo, texto preto sobre o verde.

- **Máquinas**: cabeçalho com contagem e "+ Nova máquina" (verde); lista em placa, linhas de 56 px, badge neutro de produtos, pausada
  com filete âmbar; ações Pausar/Editar/Excluir como botões de ícone (36 px; 44 px em ponteiro grosso); expansão "produtos que usam"
  em subplaca. Removido um `margin-top: 28px` inline (o espaçamento passou para o CSS).
- **Funcionários**: total "Custo funcionários / mês" em caixa neutra; formulário em subplaca; filtros Ativos/Inativos/Todos viram
  controle segmentado (`div.pxcad-filtros role="group" aria-label="Situação"`, ativo em grafite) — mesmos botões e textos;
  cards em placa. Modais Desativar e Unificar entram numa camada Precision (`pxcad-camada`). Desativar continua sendo desativar.
- **Usuários**: formulário com permissões em grade; atalho de preset, proteção do último admin, reset de senha e Registro de atividade
  intactos.
- **Importar dados**: seções em placa; formatos em monoespaçada; botões primários em verde.
- **Dados importados**: placeholder em placa tracejada, alinhado à esquerda. Continua só placeholder (sem Plataforma Ninja).
- **Minha conta**: o modal (componente global, aparece em toda rota que já o montava; o Modo TV não o usa) ganha o envoltório
  Precision com o tema lido de `useTema()`.

Nada de bloqueio novo de página (PV1 segue pendente do usuário). Nenhum indicador novo. Nenhuma mudança de permissão.

## Arquivos protegidos tocados (todos MISTOS; só JSX/estilo)

| Arquivo | Mudança |
|---|---|
| `src/features/maquinas/MaquinasPage.tsx` | 3 imports, envoltório `PrecisionRoot`, remoção de `style={{ marginTop: 28 }}` |
| `src/features/legacy/SittechApp.tsx` | 3 imports, `EscopoPrecisionD` (envoltório que só age nas abas `funcionarios`, `usuarios`, `importar`, `prDadosImportados`), classe/aria no grupo de filtros (sem estilo inline) |
| `src/components/shell/AccountModal.tsx` | 4 imports, `const [tema] = useTema()` (só para o tema do envoltório), envoltório `PrecisionRoot` |

Hashes dos 769 protegidos (manifesto 755 + adendo 14): 766 iguais à base 988cc99; os 3 acima diferem. Iguais ao manifesto:
728 na base e 726 no HEAD (as 41 diferenças da base vêm de fases anteriores, não desta).

## Validação (números reais)

Ambiente isolado: Postgres WSL (`sittech_e2e_fase7cad`, cópia do modelo), PostgREST 54332, gateway 54322, Next 3103.
Relógio do navegador fixo em 01/12/2026 10:30 (SP); servidor no relógio real (04/12/2026).

- **Conteúdo antes × depois (4 perfis: admin, operador A, operador B, sem permissão)**: 5 testes, 43 retratos (5 telas × 4 perfis,
  Minha conta × 4 perfis e 19 estados do admin: formulários, edição, filtros, modais desativar/unificar, reset de senha, backup,
  senha errada). **43/43 idênticos.**
- **Gravações**: 20 fluxos (criar/editar/pausar/excluir máquina, exclusão em uso → 409, criar/editar/duplicar/unificar/simular
  funcionário, desativar e reativar, editar/ativar/desativar usuário, criar usuário e reset de senha → 400 da API local,
  último admin, 3 importações + linha inválida, Minha conta com 4 mensagens e troca de senha). Diff do banco inteiro + chamadas
  de escrita + retrato da tela: **23/23 retratos idênticos** antes × depois.
- **Determinismo do harness**: duas rodadas ANTES (antes × antes2): 23/23 idênticos.
- **vitest** (suíte completa): 2508 passaram, 14 falharam — as mesmas 14 da linha de base documentada
  (`falhas-preexistentes.md`: 8 de Produção Real, 4 de `relatorios/arquivo.test.ts`, 2 de evals do Intelligence).
- **tsc --noEmit**: 0 erros. **eslint** dos 3 arquivos tocados: 1 erro + 4 avisos, idênticos aos da base (nenhum novo).
- **next build** (com `.next` limpo): sucesso.
- **Toque**: as telas da Frente D não são operacionais (a regra de 56/64 px vale para as telas da Frente E); aqui os botões de
  ícone ficam em 36 px no mouse e 44 px em ponteiro grosso.
- **Capturas** (5): `C:\dev\Sittech-Fase7\cadastros\` — 01 Máquinas 1920 claro (linha expandida), 04 Funcionários tablet 768
  escuro (formulário), 05 Usuários 1366 escuro, 09 modal Desativar 1366 escuro, 10 Máquinas 390 escuro.

## Comparador (normalizações, todas de valores gerados pelo servidor)

1. data/hora do relógio real no Registro de atividade → `<data-hora real>`;
2. carimbos ISO com fração de segundo dentro de JSON gravado (snapshot do log de unificação) → `<instante>`;
3. `assinatura` do plano de unificação (hash que inclui esses carimbos) → `<assinatura>`;
4. uuids que não existem no banco-semente (criados pelo próprio fluxo) → `<novo>`;
5. RPCs só de leitura (`…_listar`, `…_resumo`, `…_simular`) comparadas como multiconjunto (chegam em ordem variável);
   a sequência das demais chamadas é comparada na ordem exata.
Nenhum retrato de referência foi regravado para "passar".

## Divergências e limites (registrados, não corrigidos)

- D14 do inventário: a tela `AcessoNegado` não monta o `AccountModal`; Minha conta foi testada a partir de `/?aba=prDadosImportados`.
- A API `/api/admin/usuarios` (criar usuário, reset de senha) depende do Auth admin, que o gateway local não emula (responde 400
  igual antes e depois). A gravação real dessas duas ações não foi exercida aqui.
- `font-variant-emoji: text` nos botões de ícone: o lápis (✏) ainda pode aparecer como emoji colorido em alguns navegadores.

## Riscos

- **Conflito de merge** em `SittechApp.tsx` com as Frentes A/B/C (branches irmãs a partir de 988cc99 também mexem nesse arquivo).
  As mudanças daqui são pequenas e localizadas (imports, `EscopoPrecisionD`, envoltório, div de filtros).
- `AccountModal` muda de aparência em todas as rotas (é global); conteúdo e fluxo iguais.

## GO/NO-GO

**GO** para revisão (DEV). Publicação depende de autorização do usuário.
