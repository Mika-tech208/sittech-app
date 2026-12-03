# Sittech Precision UI — design system (Fase 1 / Frente A)

Fundação visual da V5 implementada como biblioteca **isolada**: nenhuma tela real usa estes componentes ainda.
Código: `src/components/precision/` · Catálogo (só DEV): `/dev/precision-ui` · Fonte: `src/app/fonts/archivo/`.

Referências: V5 (`C:\dev\Sittech-Industrial-UI-V5\prototipo\fonte\index.html` e `telas5.js`, relatório `relatorio-v5.md`),
skill `sittech-marca` (manual oficial) e `web-design-guidelines` (acessibilidade).

---

## 1. Princípios

1. **Só apresentação.** Componentes recebem estado, tom e textos prontos por props. Não calculam, não decidem limite, não buscam dados, não conhecem permissões. Garantido por teste (`__tests__/independencia.test.ts`, lista de imports permitidos).
2. **Semântica industrial explícita.** Cada situação (capacidade > 100%, produção acima do previsto, performance acima da referência, N/A, encerrada, pausada, parada, sem produção, apontada, pendente) tem prop própria, glifo e texto. **Nunca só cor.**
3. **N/A nunca é 0.** `null`/`undefined`/`NaN` → "N/A" (com motivo opcional); `0` → "0".
4. **Marca Sittech.** Verde `#30B09B` só como acento (CTA principal, item ativo, progresso, confirmação). Texto sobre verde é `#1D1D1B`. Sem neon, glass, glow ou gradiente decorativo. Logotipo não é usado nesta fase.
5. **Escopo fechado.** Todo CSS vive sob `[data-ui="precision"]` e classes `px-*`; nada altera as telas atuais.
6. **Acessível por padrão.** Foco visível com 3:1, contraste AA medido por teste, alvos ≥ 44 px em toque, `prefers-reduced-motion`, papéis ARIA corretos.

## 2. Tokens

Arquivos: `tokens.css` (o que a tela usa) e `tokens.ts` (espelho para TS e testes). Um teste reprova se os dois divergirem.

### 2.1 Cores (prefixo `--px-`)

| Token | Claro | Escuro | Origem V5 | Uso |
|---|---|---|---|---|
| `canvas` | `#ECECE8` | `#0F0F0E` | `--canvas` | fundo da página |
| `plate` | `#FAFAF8` | `#181817` | `--plate` | placas, campos |
| `plate-2` | `#F1F1ED` | `#20201E` | `--plate2` | hover, faixas, chips neutros |
| `selected` | `#E8E8E3` | `#262624` | `--sel` | pressionado/selecionado |
| `rule` / `rule-2` | `#E2E2DD` / `#C9C9C3` | `#2B2B28` / `#3D3D39` | `--rule`/`--rule2` | filetes |
| `border-control` | `#808079` | `#6E6E68` | **derivado** | borda de input/select/botão (3:1, WCAG 1.4.11) |
| `ink` / `ink-2` / `ink-3` | `#1D1D1B` / `#45453F` / `#62625C` | `#EDEDEA` / `#C2C2BC` / `#9C9C96` | `--ink*` | texto principal / secundário / rótulo |
| `console`, `console-2` | `#1D1D1B`, `#282826` | `#1E1E1C`, `#2A2A27` | `--con`, `--con2` | console grafite |
| `console-ink`, `console-ink-2`, `console-rule` | `#F4F4F1`, `#B4B4AE`, `#3A3A35` | iguais | `--cink*`, `--crule` | texto/filete do console |
| `green` | `#30B09B` | `#30B09B` | `--green` | acento institucional |
| `green-ink` | `#1A6B5E` | `#45C4AF` | `--gink` | texto verde |
| `green-wash` | `#E1F1EE` | `rgba(48,176,155,.14)` | `--gwash` | fundo positivo |
| `on-green` | `#1D1D1B` | `#1D1D1B` | `--on-green` | texto sobre verde |
| `green-hover` / `green-active` | `#3BBBA6` / `#2A9E8B` | iguais | `.bt.pr:hover/active` | CTA |
| `amber` / `amber-wash` | `#8F5200` / `#FAEFDD` | `#F2A93B` / `rgba(242,169,59,.12)` | `--amber`/`--awash` | atenção |
| `red` / `red-wash` | `#B42318` / `#FAE7E4` | `#F47B6F` / `rgba(244,123,111,.13)` | `--red`/`--rwash` | crítico, parada |
| `on-red` | `#FFFFFF` | `#1D1D1B` | `.bt-par` | texto sobre vermelho |
| `focus` | `#1A6B5E` | `#45C4AF` | **derivado** | anel de foco |
| `photo-bg` / `photo-ink` | `#E2E2DD` / `#A3863F` | `#2B2B28` / `#C9AE6E` | `--ft-*` | placeholder de foto |
| `scrim` | `rgba(15,15,14,.55)` | `rgba(0,0,0,.6)` | `.mh` | véu do diálogo |

Dentro do `InstrumentConsole` os tons de texto são redefinidos (V5 `.console`): ink `#F4F4F1`, ink-2 `#D2D2CC`, ink-3 `#B4B4AE`, verde-texto `#45C4AF`, vermelho `#F47B6F`, âmbar `#F2B14F`.

### 2.2 Demais tokens

| Grupo | Tokens |
|---|---|
| Tipografia | família `--px-font` (Archivo local → Helvetica Neue → Arial); tamanhos `display 56` · `hero 44` · `metric 30` · `metric-sm 24` · `h1 26` · `h2 20` · `h3 16` · `body 14` · `sm 13` · `label 12.5` · `xs 12` (mínimo); pesos 400/500/600/700; largura `100% / 110% / 116% / 120%`; entrelinha `1.05 / 1.15 / 1.45`; números sempre `tabular-nums` |
| Espaço | `xxs 2` · `xs 4` · `sm 8` · `md 12` · `gap 14` (vão de grade V5) · `lg 16` · `plate 18` · `xl 24` · `2xl 32` · `3xl 48` |
| Bordas e raios | `hair 1` · `strong 2` · `marker 3`; raios `xs 3` (chips) · `sm 5` · `md 6` (controles) · `lg 8` (placas) · `xl 10` (diálogo) |
| Elevação | `none`; `overlay` (diálogo); `toast`. Superfícies se separam por tom, não por sombra |
| Dimensões | controles `sm 30` · `md 36` · input `38` · `lg 56` (operação) · `xl 64`; botão de ícone `32`; alvo de toque `44`; linha de tabela `40`/`34`; barra superior `52`; ícone `18` |
| Densidade | `comfortable` (padrão) e `compact` via `data-density="compact"`: muda `--px-row-h`, `--px-control-h`, `--px-plate-pad`, `--px-cell-pad-x` |
| Toque | `@media (pointer: coarse)`: todos os controles e botões de ícone ≥ 44 px; checkbox/radio 22 px com rótulo como alvo |
| Breakpoints | `tablet 768` · `laptop 1024` · `desktop 1366` · `wide 1920` (TS em `breakpoints`/`media`; CSS como `@custom-media` em comentário — CSS não aceita variável em media query) |
| Estados | hover = `plate-2` + borda `ink-3`; pressionado = `selected` + desloca 1 px; foco = 2 px `focus` com 2 px de afastamento; desabilitado = opacidade 0,45 |
| Movimento | `fast 120ms`, `base 180ms`; zerados em `prefers-reduced-motion` (o spinner continua girando devagar, por ser feedback essencial) |

### 2.3 Contraste medido (teste `tokens.test.ts`)

21 pares × 2 temas, todos aprovados: texto ≥ 4,5:1, não-texto (foco, borda de controle) ≥ 3:1. Lavagens translúcidas do tema escuro são compostas sobre a placa antes de medir. Valores-chave: rótulo/canvas claro 5,18:1; texto sobre verde 6,28:1; foco claro sobre canvas 5,36:1.

## 3. Componentes

Todos exportados por `@/components/precision` (barril `index.ts`). Ative o escopo com `<PrecisionRoot theme density>`.

### Fundamentais

| Componente | Propósito | Props principais | Estados | NÃO faz |
|---|---|---|---|---|
| `PrecisionRoot` | liga tokens e estilos numa sub-árvore | `theme`, `density`, `fontClassName` | claro/escuro, confortável/compacta | não lê preferência do usuário nem localStorage |
| `Button` | ação | `variant` primary/secondary/ghost/danger/stop, `size` sm/md/lg/xl, `icon`, `loading`, `fullWidth` | hover, pressionado, foco, desabilitado, carregando (`aria-busy`) | não confirma ação destrutiva sozinho |
| `IconButton` | ação só com ícone | `label` (obrigatório), `icon`, `pressed`, `tone`, `onConsole` | idem + alternância (`aria-pressed`) | — |
| `Input` | campo de texto/número | `label`, `hint`, `error`, `size` md/xl, `suffix` | erro (`aria-invalid` + descrição), desabilitado | não valida nem formata número |
| `Select` | `<select>` nativo estilizado | `label`, `options`, `placeholder`, `error` | idem | não busca opções |
| `Checkbox` | marcação | `label`, `description`, `indeterminate` | misto (`aria-checked=mixed`), desabilitado | — |
| `Radio` / `RadioGroup` | escolha única | `legend`, `name`, `options`, `value`, `onChange`, `orientation`, `error` | desabilitado, erro | — |
| `Tooltip` | dica complementar | `content`, `placement`, `open` | abre com foco/hover, fecha com Esc | nunca carrega informação exclusiva |
| `Badge` | etiqueta curta | `tone`, `icon`, `variant` soft/outline (selo) | 4 tons | não infere tom do texto |
| `Alert` | faixa de mensagem | `tone` info/success/warning/critical, `title`, `action`, `live` off/polite/assertive | — | não some sozinho (sem toast nesta fase) |
| `Dialog` / `Drawer` | modal centralizado / lateral | `open`, `onClose`, `title`, `description`, `footer`, `initialFocusRef`, `closeOnBackdrop`, `size`/`side` | — | não guarda dados do formulário |
| `Tabs` | abas WAI-ARIA | `label`, `items`, `value`/`onChange` ou `defaultValue`, `variant` underline/segmented | desabilitada pulada | não sincroniza URL (a tela decide) |
| `Skeleton`, `LoadingState`, `EmptyState`, `ErrorState` | estados de espera/vazio/erro | títulos, descrições, `onRetry` | — | não decidem quando aparecer |

### Gestão industrial

| Componente | Propósito | Props principais | NÃO faz |
|---|---|---|---|
| `PageHeader` | cabeçalho de página (V5 `.ph`) | `title`, `breadcrumb`, `subtitle`, `extra`, `actions` | não monta navegação |
| `SectionHeader` / `Plate` | cabeçalho e superfície de placa | `title`, `level`, `description`, `count`, `countTone`, `action` | — |
| `DataTable` | tabela densa | `columns` (`key`, `header`, `render`, `numeric`, `align`, `sortable`, `width`, `rowHeader`, `footer`), `rows`, `getRowKey`, `sort`, `onSortChange`, `status` ready/loading/empty/error, `density`, `rowState` closed/muted/flagged | **não ordena dados** (só mostra `aria-sort` e avisa o clique), não pagina, não filtra |
| `Metric` / `MetricGroup` | leitura numérica / faixa de leituras | `value` (texto, número ou `null`), `format`, `unit`, `sub`, `tone`, `glyph`, `unavailableReason`, `size` sm/md/lg/hero | não arredonda além do `Intl` (ou do `format` recebido); não escolhe tom |
| `FinancialMetric` | valor em dinheiro | igual ao `Metric` + `private`, `maskText` | no modo privado **o valor não vai para o DOM** |
| `InstrumentConsole` | painel grafite da V5 | `label`, `columns` (grid a partir de 1024 px) | só onde há estado ao vivo |
| `CapacityMeter` | régua com marca de 100% | `percent` (pode passar de 100; `null` = N/A), `tone`, `overflow` overload/aboveForecast/aboveReference, `label`, `valueText`, `showValue`, `showScale`, `onConsole` | **não decide** o que é crítico; o texto nunca é cortado (999% aparece) |
| `ProductionProgress` | andamento de item | `percent`, `producedText`, `targetText`, `state` running/paused/closed, `tone`, `note` | não calcula percentual nem falta |
| `OperationalStatus` | estado operacional | `kind` (machine-stopped/idle/reported/pending, production-running/paused/closed, indicator-unavailable), `label`, `detail`, `variant` text/badge | — |
| `SeverityIndicator` | ▲ Crítico · ◆ Atenção · ● Informativo | `severity`, `label` | não classifica ocorrência |
| `MachineTile` | posto no Apontamento | `name`, `state` pending/reported/idle, `stop` (`reasonText`, `durationText`, `onAction`), `productText`, `quantityText`, `detailText`, `onSelect` | não grava apontamento |
| `ProcessFlow` | roteiro numerado | `steps` (`label`, `resource`, `values`, `shared`, `current`), `valueHeaders` | não calcula metas |
| `RouteFlow` | rotas alternativas | `sharedBefore`, `routes` (`name`, `description`, `note`, `steps`, `highlighted`), `sharedAfter` | não escolhe rota |
| `PeriodSelector` | período/turno/dia | `options` (`time` past/current/future, `disabled`), `value`, `onChange` | não sabe que horas são |
| `WeekSelector` | ‹ semana › | `label`, `onPrevious`, `onNext`, `*Disabled` | não calcula datas |
| `SchedulingGrid` | grade pessoa × período | `rows`, `columns` (`time`, `released`), `getCell` → assigned/absent/unassigned/empty (+ `interactive`), `onCellSelect` | não aloca ninguém; cabeçalho e 1ª coluna fixos |

## 4. Semântica industrial (props distintas, visuais distintos)

| Situação | Como expressar | Visual |
|---|---|---|
| Capacidade acima de 100% | `CapacityMeter overflow="overload"` | excedente vermelho **hachurado**, glifo ▲, leitor: "capacidade acima de 100%" |
| Produção acima do previsto | `overflow="aboveForecast"` (padrão do `ProductionProgress`) | excedente verde contínuo, glifo ✓ |
| Performance acima da referência | `overflow="aboveReference"` | excedente grafite contínuo, glifo ↑ |
| Indicador indisponível | `value={null}` / `percent={null}` / `kind="indicator-unavailable"` | "N/A" + trilho tracejado + motivo; **nunca 0** |
| Produção encerrada | `state="closed"` / `rowState="closed"` | ■ "Produção encerrada", linha hachurada cinza |
| Produção pausada | `state="paused"` / `kind="production-paused"` | Ⅱ "Produção pausada", marca âmbar à esquerda |
| Máquina parada | `MachineTile stop={…}` / `kind="machine-stopped"` | faixa vermelha "■ Máquina parada agora · motivo · tempo" |
| Máquina sem produção | `state="idle"` | — "SEM PRODUÇÃO" + motivo, tile apagado |
| Máquina apontada | `state="reported"` | ✓ "APONTADA" + produto e quantidade |
| Máquina pendente | `state="pending"` | ◐ "PENDENTE" + contorno âmbar + "Tocar para apontar" |

Rótulos e glifos ficam em `semantics.ts` (só mapeamento estado → aparência, sem regra).

## 5. Acessibilidade

- Foco: `:focus-visible` com 2 px no token `focus` (≥ 3:1 nos dois temas). Nunca removido.
- Contraste: teste automático dos pares principais (≥ 4,5:1 texto; ≥ 3:1 foco e borda de controle).
- Teclado: Tabs (←/→/Home/End, tabindex itinerante); Dialog/Drawer (foco inicial, Tab preso, Esc fecha, foco volta ao gatilho); Checkbox/Radio/Select nativos; PeriodSelector com radios nativos; células da grade e tiles são `<button>`.
- Nomes: `IconButton` exige `label`; régua tem `role="img"` com frase completa; status sempre com texto; tabelas com `caption`, `scope` e `aria-sort`.
- Anúncios: `LoadingState` (status), `ErrorState` (alert), `Alert` com `live` configurável.
- Toque: ≥ 44 px em `pointer: coarse`; rótulo e caixa de checkbox/radio formam um único alvo.
- Movimento: `prefers-reduced-motion` desliga transições e pulsos.
- Texto mínimo 12 px (glifos ▲ ◆ ■ são decorativos e `aria-hidden`).

## 6. Como usar numa tela futura (sem mexer em lógica)

```tsx
import { PrecisionRoot, PageHeader, DataTable, CapacityMeter } from "@/components/precision";

// A tela continua usando OS MESMOS hooks, motores e guardas de hoje.
const { linhas, carregando, erro } = useAndamentoDaSemana(); // hook existente, intocado

<PrecisionRoot theme={temaAtual}>
  <PageHeader title="Previsão semanal" />
  <DataTable
    caption="Andamento por produto"
    rows={linhas}
    getRowKey={(l) => l.id}
    status={erro ? "error" : carregando ? "loading" : "ready"}
    columns={[
      { key: "produto", header: "Produto", rowHeader: true },
      // percentual, tom e "acima do previsto" vêm PRONTOS do motor/tela, não do componente
      { key: "pct", header: "Andamento", render: (l) => <CapacityMeter percent={l.pct} tone={l.tom} overflow="aboveForecast" label={l.produto} valueText={l.pctTexto} /> },
    ]}
  />
</PrecisionRoot>
```

Regras: (1) trocar só JSX/CSS; (2) números formatados pela função que a tela já usa; (3) tom/estado vindo da regra existente; (4) para usar a Archivo fora do catálogo, importar `archivo` de `@/components/precision/fonts` no layout da tela e passar `fontClassName={archivo.variable}` — decisão a tomar na Fase 2.

## 7. Decisões

- **CSS global escopado, não CSS Modules.** Um único `precision.css` + `tokens.css` sob `[data-ui="precision"]`. Motivos: (a) tokens de tema e densidade precisam cascatear por atributo do ancestral — com módulos cada componente teria de reler o atributo; (b) o `<dialog>` modal sobe para a camada superior mas continua descendente do escopo, então herda tokens sem portal; (c) classes `px-*` legíveis facilitam comparar com a V5 e depurar; (d) as telas atuais não têm `data-ui="precision"`, então não há vazamento. Custo: o arquivo fica carregado após a primeira visita a uma tela Precision (aceitável, pois tudo é escopado).
- **Formatação:** componentes recebem texto pronto ou número + `format`. Padrões só de apresentação: `Intl.NumberFormat("pt-BR")` sem cortar casas; percentual da régua com 1 casa (igual à V5), substituível por `valueText`.
- **Ordenação controlada:** o `DataTable` nunca reordena; o catálogo ordena para demonstrar.
- **Parada como sobreposição:** `MachineTile` modela parada em `stop`, independente de pendente/apontada/sem produção, como na V5.
- **Composição simples:** sem provider de contexto, sem tema em JS, sem hooks compartilhados; `Dialog` e `Drawer` dividem uma base interna.

## 8. Desvios da V5 (e por quê)

| V5 | Aqui | Motivo |
|---|---|---|
| Anel de foco `#30B09B` | `#1A6B5E` (claro) / `#45C4AF` (escuro) | o verde puro dá 2,27:1 sobre o canvas; WCAG pede 3:1 para indicador de foco |
| Borda de campo `--rule2 #C9C9C3` | `--px-border-control #808079` / `#6E6E68` | 1,6:1 não identifica o campo (WCAG 1.4.11) |
| Modo privado com `filter: blur(7px)` | valor substituído por máscara; não vai ao DOM | blur deixa o número legível por leitor de tela e no HTML |
| Tile `div role=button` com botão de parada dentro | corpo `<button>` + banner de parada como botão irmão | interativo aninhado é inválido e confunde leitor de tela/toque |
| Dica via `::after` com `data-tip` | `Tooltip` com `role="tooltip"`, foco e Esc | a V5 só abria com mouse |
| Grade de escala com `td role=button` | botão dentro da célula | semântica nativa e foco consistente |
| Diálogo `div role=dialog` | `<dialog>` nativo + `showModal()` | página fica inerte de verdade; Esc nativo |
| Dias da Escala como `tablist` | `PeriodSelector` com radios nativos (ou `Tabs variant="segmented"` quando houver painel) | tablist sem tabpanel é ARIA incorreto |

## 9. Fora desta fase

- Nenhuma tela real conectada; `globals.css`, `layout.tsx`, `GlobalStyles`, `constants.ts` intocados.
- Barra superior, menu de módulos, toast, foto de produto (`ft`), seletor de IA e logotipo (o símbolo isolado oficial ainda está pendente na skill de marca).
- WOFF2 (conversão exigiria instalar ferramenta); itálico da Archivo.
- Testes com leitor de tela real, Playwright/screenshots e tablet físico; `next build` não foi rodado (servidor controlado por outra pessoa).
- Setas entre radios dependem do navegador (jsdom não simula): o teste garante `name` comum, que é o que aciona o comportamento nativo.
