# Fase 7 — Frente B: Produtividade, Desvios, Paradas, Validação da previsão e Funcionários (produção)

**Data:** 04/12/2026 · **Branch:** `feat/precision-ui-fase7-producao` (worktree `.worktrees/fase7-producao`), a partir de `feat/precision-ui-integracao` `988cc99`.
**Escopo:** só DEV isolado. Sem push, PR, merge, deploy, flag ou PROD.

| Commit | Conteúdo |
|---|---|
| `6419fbf` | harness e2e (`e2e-producao/`) e referência ANTES (988cc99) |
| `aaa46bd` | Produtividade (`/producao-real/indicadores`) + `analise.css` |
| `cd07ac1` | Desvios |
| `222ca9d` | Paradas |
| `20a4210` | Validação da previsão (+ ajustes responsivos comuns do `analise.css`) |
| `f5890ad` | Funcionários (produção) |
| `9b9f7ad` | harness: incidentes de Desvios por chave estável e classificação de empates |

## 1. Abordagem (só apresentação)

As 5 telas usam ~30 componentes, quase todos **protegidos** (manifesto). Em vez de reescrever componentes, a mudança ficou em duas camadas:

1. **Página (JSX):** o conteúdo abaixo da barra superior passa a ficar dentro de `<PrecisionRoot theme={tema} fontClassName={archivo.variable} className="pxan-root pxan-<tela>">`; o cabeçalho antigo (`stx-header`/`h1.stx-title`) vira `<PageHeader title="…" />` **com o mesmo texto**; as abas da página ganham `aria-pressed`. Aplicado pelo script `e2e-producao/ferramentas/envolver-pagina.mjs` (mesma transformação nas 5 páginas). Nenhum hook, estado, `useEffect`, `useMemo`, handler, condição de renderização, ordem, import de lógica ou permissão mudou. O diff das páginas, tirando JSX de cabeçalho/fechamento e imports, é só o atributo `aria-pressed`.
2. **`src/features/producao-real/analise.css` (novo, não protegido):** tudo sob `[data-ui="precision"].pxan-root`. Remapeia as variáveis antigas que os componentes usam (inclusive em `style={{…}}` inline) para os tokens `--px-*` (`--text`→ink, `--accent`→verde-texto, `--line`→rule, fontes→Archivo…) e reestiliza as mesmas classes `stx-*` que eles já têm.

Marca (skill `sittech-marca`): Archivo, grafite, verde `#30B09B` só como acento (aba ativa, botão "Filtrar", marcador de "Concluído"); texto sobre verde é preto (`--px-on-green`); vermelho/âmbar só para crítico/atenção; sem sombra decorativa nem gradiente; claro/escuro pelo mesmo tema do app.

## 2. O que mudou por tela

| Tela | Mudança visual | Preservado (B1–B41 da matriz) |
|---|---|---|
| **Produtividade** | Cabeçalho DS; filtros em placa (grade auto); 8 abas com sublinhado verde; cada bloco vira placa; faixa de leituras com rótulo de 2 linhas reservadas (números na mesma linha de base) e números tabulares; tabelas com cabeçalho em caixa-alta, linha 40 px, detalhamento recuado; tabelas largas rolam dentro da placa (min. 780 px). | Título "Indicadores de Produção" (D6 mantido), URL lida uma vez, Limpar volta à URL, RPCs, 8 abas, agregação Σ/Σ, ordem alfabética, aviso "Não é ranking", Economia: custos para `producao_real_historico` (R2, sem decisão) e receita/margem só para quem vê preço + aviso. |
| **Desvios** | Filtros e resumo em placas; fila com marcador lateral e glifo por severidade (▲ ◆ ●, via CSS — fora do texto; o selo continua "Crítico/Atenção/Informativo"). | Janela única, filtros client-side, ordenação, vazio, detalhe e links "Ver na Produtividade/em Paradas/em Funcionários" com os mesmos parâmetros, `margem_deteriorou` só com preço. |
| **Paradas** | Filtros (com Origem) em placa; 7 abas; seletores internos (métrica do Pareto, dimensão) em controle segmentado; Detalhado com rolagem interna. | RPCs, Origem client-side, Limpar, limite 200, ordem por minutos, trechos de ocorrência, "Custo ocioso" (R2), "Valor não realizado"/impacto só com preço. |
| **Validação da previsão** | Texto de abertura sob o título; resumo da semana em placa com os 6 estados; lista de produtos programados em placa com marcador lateral pelo estado **já calculado** (crítico/atenção/concluído). | Gate `previsao` + `historico`, semana atual, textos, regras de estado, amostra mínima, `pecasInteiras`, 2 abas, nada grava. |
| **Funcionários (produção)** | Cabeçalho DS, resumo da equipe em placa, abas no mesmo padrão, lista e detalhe com as tabelas novas. Título continua "Funcionários" (menu: "Funcionários (produção)"). | Janela operacional, aviso de contexto vindo de desvio, 3 abas, lista alfabética, amostras mínimas, sem ranking, linha de margem só com preço. **Nenhum indicador individual novo.** |

Responsivo: ≥ 1366 px em grade; 1024 e 768 com tabelas rolando dentro da placa e abas roláveis; ≤ 767 px abas quebram linha (nenhuma some), margem do canvas acompanha o `stx-content-wrapper`; toque com alvos ≥ 44 px.

## 3. Arquivos protegidos tocados

769 do manifesto: **764 iguais a 988cc99; 5 tocados, todos só JSX (MISTO, apresentação)**. Antes = manifesto.

| Arquivo | Antes (988cc99) | Depois |
|---|---|---|
| `src/features/producao-real/indicadores/IndicadoresProducaoPage.tsx` | `f23767974aef806e…` | `21655dcc7df6f96d…` |
| `src/features/producao-real/desvios/DesviosPage.tsx` | `7e252fa98eeb6b5e…` | `2cdd66ccdd3a94a4…` |
| `src/features/producao-real/paradas/ParadasPage.tsx` | `4ddbe662736dd45b…` | `7f6a6afb1fb12673…` |
| `src/features/producao-real/validacao-previsao/ValidacaoPrevisaoPage.tsx` | `74b182f29944aac2…` | `106222ce364c4a23…` |
| `src/features/producao-real/funcionarios/FuncionariosPage.tsx` | `9c94eed45825c966…` | `8b85c54b7ea28c23…` |

Nenhum componente, motor, `calculations.ts`, hook, consulta ou teste protegido mudou. `git diff 988cc99 -- src/lib src/hooks src/app src/components supabase` = vazio. Fora do manifesto: `analise.css` (novo) e `tsconfig.json` (exclui `e2e-producao`, como os demais harnesses).

## 4. Validação (resultados reais)

Ambiente: Postgres 16 do WSL, banco `sittech_e2e_fase7prod` (cópia de `sittech_e2e_integ_modelo`, anonimizado, + perfil sintético `histprev`: Histórico + Previsão, vê preço, sem Financeiro); PostgREST 54334; gateway 54324; Next dev 3102; relógio do navegador fixo em 01/12/2026 10:30.
Perfis: **admin**, **historico** (`operador-integ`: Histórico + Apontamento, sem Financeiro e sem preço), **histprev**, **operador** (`usuario1`, sem Histórico).

| Verificação | Resultado |
|---|---|
| Estado ANTES × DEPOIS (`estado.e2e.ts`): 5 telas × 4 perfis; todas as abas, filtros (aplicar, Limpar, Origem, Tipo/Severidade/Produto/Máquina), detalhamentos, evidências, navegação para outra tela, modo privado, parâmetros de URL, acesso negado | **20/20.** 19 telas×perfil idênticas a uma rodada do ANTES; Desvios/admin com 8 estados classificados **ORDEM** (mesmos textos, ordem de empate diferente). Nenhum VALOR-INSTÁVEL nessa rodada. |
| Calibração do harness (DEPOIS rodado sobre o próprio 988cc99, antes de qualquer mudança) | 20/20 |
| Perfis/V15 | historico vê menos "R$" que admin (Produtividade 51 × 189; Paradas 33 × 61) — mesmas contagens antes e depois; operador e historico (na Validação) = "Acesso restrito", mesmo texto |
| Interação (`interacao.e2e.ts`) | **21/21**: sem rolagem horizontal da página em 1920/1366/1024/768/390 nas 5 telas; toque 768×1024 com abas, filtros e botões ≥ 44 px; contraste ≥ 4,5:1 (claro e escuro) dos textos principais; teclado (Tab até a aba, foco visível, Enter troca a aba e `aria-pressed`) |
| vitest `producao-real` + `precision` | 442 testes: **8 falhas, as mesmas da linha de base** antes da mudança (desvios 1, funcionarios 2, validacaoPrevisao 4, visaoGeral 1) |
| vitest completo | **14 falhas / 2.522**: as 14 conhecidas (arquivo 4, evals 2, desvios 1, funcionarios 2, validacaoPrevisao 4, visaoGeral 1); expectativas não alteradas |
| Golden (cópia temporária de `src/__golden__`, `CI=true`) | 6 arquivos, **74/74**, `.snap` idênticos; cópia removida |
| `tsc --noEmit` | 0 erros |
| eslint das 5 páginas | 1 erro **pré-existente** por página (`react-hooks/set-state-in-effect` no efeito `jaBuscouUmaVez`), o mesmo de 988cc99 (só a linha deslocou 3 pelos imports) |
| `next build` (`.next` limpo, variáveis locais) | ok, 43 páginas; as 5 rotas estáticas |
| Hashes | 764/769 iguais; 5 páginas tocadas (§3) |

### Referências e2e (justificativa)

- A referência ANTES foi gravada **5 vezes** sobre 988cc99, porque a própria tela antiga não é determinística em empates (§6). O DEPOIS tem de ser igual a pelo menos uma rodada; se não for, só passa quando o conteúdo é o mesmo em outra ordem (ORDEM) ou cada valor divergente já apareceu naquela posição no ANTES (VALOR-INSTÁVEL). Tudo que é classificado fica listado em `resultados/classificados-*.txt`.
- **Regravação manual (uma vez):** o roteiro de Desvios abria 3× o primeiro incidente da fila, que muda com o empate. Passou a abrir os 3 primeiros por título + contexto (ordem alfabética). As 5 rodadas de Desvios foram regravadas com o `DesviosPage.tsx` de 988cc99 restaurado. Comparação semântica com a referência anterior: todos os estados iguais ou mesmo conteúdo em outra ordem, exceto `evidencias:0–2` (agora abrem incidentes diferentes, como pretendido).

## 5. Capturas (`C:\dev\Sittech-Fase7\producao\`)

1. `01-produtividade-resumo-1920-claro.png`
2. `02-produtividade-economia-sem-preco-1366-escuro.png` (perfil sem preço: custos visíveis, sem receita/margem, aviso)
3. `03-desvios-evidencias-1366-claro.png`
4. `04-paradas-detalhado-1920-escuro.png`
5. `05-paradas-pareto-tablet-768-claro.png`
6. `06-validacao-detalhe-1366-escuro.png`
7. `07-funcionarios-lista-390-claro.png`
8. `08-produtividade-maquinas-tablet-1024-escuro.png`

## 6. Achados pré-existentes (não corrigidos)

1. **Ordem de empates não determinística** (mesmos dados, recarregar a página muda a ordem): fila de Desvios (incidentes de mesma severidade/recência), "Sem produção" (T2/T3) e "Recorrência" em Paradas, contextos no detalhe de Funcionários, "Recursos e evidências" na Validação. Origem provável: linhas das RPCs sem `ORDER BY` + ordenações estáveis com chave empatada.
2. **Valor exibido não determinístico:** em Economia por produto, "Receita/peça" de produto **sem produção acabada** no período (ex.: Luva 1.1/4": R$ 0,42 ou R$ 0,55 conforme o carregamento). `economico.ts:183` pega o `produtoValorUnitario` do **primeiro** apontamento não nulo, supondo que é o mesmo em todos; com preço alterado no período, depende da ordem das linhas. Afeta só quem vê preço. Recomenda-se decisão (ex.: preço vigente do último apontamento) fora do redesign.
3. Detalhado de Paradas: as colunas das linhas com e sem seta de detalhe ficam deslocadas em relação ao cabeçalho (layout do componente, protegido).
4. Gráficos (Recharts) continuam com as cores do tema do app (`THEMES`), não dos tokens — vêm por prop `tema` dentro de componentes protegidos.

## 7. Riscos

- A reestilização depende das classes `stx-*` e da estrutura atual dos componentes (seletores `:has(> div > div > .stx-performance-badge…)` para o marcador lateral em Desvios/Validação). Mudança de marcação nesses componentes exige ajuste no `analise.css`.
- O remapeamento de `--accent` para verde-**texto** dentro do escopo vale para qualquer uso de `var(--accent)` nessas telas (hoje só como cor de texto/realce).
- Custos operacionais continuam visíveis a `producao_real_historico` sem Financeiro (R2, decisão pendente) — apresentado exatamente como hoje.
- Faixa branca lateral de ~14 px no celular (390 px) vem do layout do shell (`stx-layout`), igual às demais telas Precision.

## 8. Reprodução e ambiente

Worktree `fase7-producao`: `wsl bash e2e-producao/banco.sh`; `wsl bash e2e-producao/pgrst.sh`; gateway `GW_PORTA=54324 PGRST_PORTA=54334 PGRST_HOST=<ip-wsl> node e2e/ambiente/gateway.mjs` (no fase0); `next dev -p 3102` com `.env.development.local` apontando para 54324; `bash e2e-producao/pw.sh login|estado|interacao|capturas [antes|depois]`.

Encerrados ao final: Next 3102, gateway 54324, PostgREST 54334 (config com o segredo local removida). `.env.development.local` e `.next` do worktree apagados. Banco `sittech_e2e_fase7prod` mantido para reprodução (`dropdb -h /tmp -p 55432 -U postgres sittech_e2e_fase7prod` para apagar).

## 9. GO / NO-GO

**GO para revisão humana** do redesign da Frente B em DEV (merge na integração após aprovação visual). Conteúdo, números, filtros, ações e permissões iguais ao ANTES nos 4 perfis; nenhuma lógica protegida alterada. **Não** é GO para PROD sem a revisão e sem o fluxo normal de publicação. Os achados 1–2 (§6) merecem decisão de negócio separada.
