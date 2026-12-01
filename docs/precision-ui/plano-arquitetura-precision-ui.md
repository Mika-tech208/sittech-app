# Plano técnico — Precision UI sobre o Sittech Gestão (sem implementação)

Fonte da verdade funcional: o software em `a414a62`. Fonte da referência visual: V5 (`C:\dev\Sittech-Industrial-UI-V5`). Este documento só planeja; nada foi implementado.

## 1. Arquitetura atual de apresentação (verificada no código)

| Peça | Como funciona hoje | Arquivo |
|---|---|---|
| Framework | Next.js 16.3.4 (App Router, Turbopack), React 19.2.8, TypeScript; **sem Tailwind, shadcn ou biblioteca de componentes** | `package.json` |
| Fonte | Schibsted Grotesk via `next/font/google` (auto-hospedada no build), exposta em `--font-schibsted-grotesk` | `src/app/layout.tsx:12` |
| Cores/tema | Objeto `THEMES.dark/light` (≈25 tokens) → injetado como variáveis CSS (`--bg`, `--surface`, `--accent`…) em `:root` e `.stx-root` | `src/lib/constants.ts:101`, `src/components/shell/GlobalStyles.tsx` |
| CSS | Um único bloco `<style>` de ≈2.670 linhas em `GlobalStyles.tsx` (classes `stx-*`), mais `globals.css` (37 linhas) | idem |
| Tema inicial | Script antes da hidratação lê `sittech-theme` do `localStorage` | `src/lib/tema.ts` |
| Estilo em linha | ~90 arquivos `.tsx` com `style={{…}}`; 33 cores hex soltas em `.tsx` | levantamento por grep |
| Shell | `Sidebar.tsx`, `TopBarActions.tsx`, `TRILHA_POR_ABA` (trilha da TopBar) | `src/components/shell/*`, `constants.ts:129` |
| Legado | `SittechApp.tsx` (2.310 linhas, `@ts-nocheck`) ainda renderiza Início, Custos, Funcionários, Faturamento, Análise e Importar | `src/features/legacy/SittechApp.tsx` |
| Lógica misturada à tela | 71 arquivos MISTOS (41 fortes) — ver `motores-protegidos.md` | — |

Implicação: há **um ponto central de tokens** (THEMES + GlobalStyles). Trocar valores ali muda o app inteiro de uma vez. Isso é bom para a Fase 1, mas é também o maior risco de regressão visual em massa.

## 2. Arquitetura proposta (usa só o que já existe)

1. **Tokens Precision em camada nova, sem apagar os antigos**
   - Criar `src/styles/precision/tokens.css` com os tokens da V5 (`--canvas #ECECE8`, `--plate`, `--rule`, `--ink #1D1D1B`, `--green #30B09B`, `--gink #1A6B5E`, `--amber #8F5200`, `--red #B42318`, versões escuras).
   - Esses tokens ficam escopados em `[data-ui="precision"]`, para que só as telas migradas os recebam.
   - Os tokens antigos (`--bg`, `--accent`…) ficam intactos até a última tela sair do padrão antigo.
   - Cores alinhadas à skill `sittech-marca`: verde institucional `#30B09B` só como acento; texto sobre verde em `#1D1D1B`; verde-texto acessível derivado.
2. **Fonte Archivo local**
   - Carregar com `next/font/local` a partir de `src/app/fonts/archivo/*.woff2` (licença SIL OFL), com fallback `"Helvetica Neue", Arial`.
   - Os arquivos **não existem na máquina**. Obtê-los é um download que depende da sua autorização (fonte oficial Google Fonts/GitHub do projeto Archivo, com conferência de hash).
   - A identidade oficial da marca (Helvetica Neue Extended / Acumin) não tem licença web; a Archivo é o substituto aprovado na V5.
3. **Componentes de apresentação puros** em `src/components/precision/` (Painel, Cabeçalho de página, Tabela densa, Indicador, Selo de estado, Botão, Campo, Abas, Modal, Barra de filtros).
   - Recebem dados e callbacks por props.
   - Não importam hooks de dados, Supabase, motores nem `permissoes.ts`.
   - Uma regra de lint/CI garante essa separação.
4. **Migração tela a tela por "casca"**: cada página troca só o JSX/CSS e mantém os mesmos hooks, motores, chamadas e guardas.
   - Nos arquivos MISTOS, primeiro extrair a lógica para um arquivo próprio, sem mudar comportamento e coberto pelo golden master, num PR separado e anterior ao PR visual.
5. **Chave de convivência**: `data-ui="precision"` por página permite comparar antes/depois e reverter uma tela sem reverter as outras. Não usar flag no banco.
6. **Sem novas dependências**: CSS puro com variáveis e os ícones `lucide-react` já instalados. Playwright para testes visuais/E2E seria a **única** dependência nova recomendada (de desenvolvimento) e precisa de autorização.

## 3. Proteções obrigatórias em cada PR visual

| Proteção | Como |
|---|---|
| Motores intocados | Comparar `motores-protegidos.sha256.json`: PR visual que altere arquivo protegido não-MISTO é recusado |
| Resultados idênticos | `src/__golden__` (golden master) + suíte existente (2.278 aprovados; os 14 reprovados preexistentes não podem aumentar) |
| Permissões idênticas | `src/__linha_de_base__/permissoes.baseline.test.ts` (snapshots de chaves, guardas e políticas) |
| Banco idêntico | testes SQL de `supabase/tests/linha-de-base/` no banco isolado |
| Funcionalidade não some | checklist do inventário (`inventario/*.md`) por tela: cada campo, botão, filtro, mensagem e exportação conferido |
| Visual | comparação com a V5 no navegador (desktop, tablet, celular; claro/escuro) |
| Build/tipos/lint | `npm run build` (gera tipos; `tsc` só passa depois dele), `eslint` sem novos erros além dos 46 da linha de base |

## 4. Avaliação da ordem das fases propostas

| Fase | Avaliação | Ajuste recomendado |
|---|---|---|
| 1 Design system isolado | Correta como primeira | Incluir a fonte Archivo (precisa de autorização de download) e a regra de CI de arquivos protegidos |
| 2 Visão geral (piloto) | Boa escolha: analítica, só leitura | Antes, registrar golden master da composição da Visão geral. O teste atual `visaoGeral` caso 11/12 já falha (ver `falhas-preexistentes.md`) |
| 3 Navegação global | **Dependência:** a navegação toca `Sidebar`, `TRILHA_POR_ABA`, guardas e as abas legadas `?aba=`, que hoje não têm guarda própria | Manter depois do piloto, mas tratar as rotas legadas (`SittechApp.tsx`) como subprojeto: migrá-las para rotas próprias **sem** mudar permissões, o que exige decisão sua, porque hoje elas dependem só do menu |
| 4 Produtos | Ok, mas o formulário de produto não é atômico (produto sem roteiro) e há foto/Storage | Só apresentação; não mexer no fluxo de gravação |
| 5 Previsão | Crítica; arquivos MISTOS fortes | Extrair lógica dos MISTOS antes (PR de refatoração com golden master) |
| 6 Demais módulos | Ok | Incluir Custos mensais **depois** de decidir o defeito preexistente (a tela provavelmente quebra hoje) |
| 7 Apontamento | Ok em tablet | Depende do banco isolado + teste em tablet; há defeitos de permissão (excluir/reabrir) que a nova tela não pode "consertar" sem autorização |
| 8 Escala | Correta como último módulo crítico | Mantida |
| 9 Validação global | Ok | Incluir E2E (Playwright, se autorizado) e conferência por perfil |
| 10 Publicação | Só com sua autorização | Publicar por tela/grupo com rollback instantâneo da Vercel |

Ajuste principal sugerido: inserir uma **Fase 1b — Decisões sobre defeitos preexistentes**, antes da Fase 2. Hoje há defeitos que a troca visual tornaria visíveis ou ambíguos: Custos mensais, lacunas de permissão no servidor e botões oferecidos a quem o banco recusa. Pela regra "nenhum resultado pode mudar", a nova interface reproduziria esses defeitos fielmente, a menos que você autorize corrigi-los à parte.
