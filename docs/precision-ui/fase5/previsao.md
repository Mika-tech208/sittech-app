# Fase 5 — Previsão semanal no Precision UI (DEV isolado)

Branch `feat/precision-ui-previsao` (worktree `.worktrees/feat-previsao`), criada de `feat/precision-ui-produtos` (`5201c55`).
Nada publicado: sem push, merge, deploy ou PROD. Ambiente: Postgres WSL (banco `sittech_e2e_previsao`), PostgREST 54333,
gateway 54323 (cópia), Next dev 3101. Referência visual: V5 (`29-previsao-pagina-completa-claro-1920` etc.); marca: skill `sittech-marca`.

## 1. O que mudou (só apresentação)

A tela foi reorganizada em **três domínios claramente identificados**, abaixo de um painel-resumo também dividido nos três:

| Domínio | Conteúdo (mesmos componentes de antes) |
|---|---|
| **1 · Programação** | Itens previstos (criar/editar/excluir/encerrar, máquinas por etapa, foto), banner do produto único (Conector), Dias trabalhados + Equipe produtiva, Meta de faturamento |
| **2 · Capacidade** | Status da programação (atingível/não atingível, uso por máquina, gargalos, recursos compartilhados, observações, "Ajustar para capacidade"), Cobertura da equipe, Estoque intermediário (WIP) |
| **3 · Andamento** | Tabela de andamento (apontado real ou legado; acima do previsto, encerrados, produzido fora da previsão), Realizado manual (legado) / Itens realizados, Resultado da semana, Histórico semanal |

- Cabeçalho: `PageHeader` + `WeekSelector` (setas viram ícones com `aria-label` "Semana anterior"/"Próxima semana"); `Button` do DS para Modo simulação / Sair sem aplicar / Aplicar simulação / Exportar PDF (mesmos `onClick`).
- Painel da semana: Previsto (Programação) · Possível (Capacidade, filete tracejado = estimativa) · Apontado real + Falta + `CapacityMeter` (Andamento). Mesmos textos e números; "estimativa indisponível" aparece quando o Possível é desconhecido (nunca 0).
- Faixa do modo simulação: âmbar semântico, ícone no lugar do emoji, `role="region"` e `aria-label` em cada campo ("Quantidade simulada de …").
- Histórico: linha atual marcada (`aria-current`), linhas navegáveis por teclado (Enter/Espaço = mesmo `setSemanaAtual` do clique).
- Os **componentes filhos não foram tocados**: o redesenho deles é por `src/features/previsao/previsao.css`, escopado em `[data-ui="precision"]` (prefixo `pxpv-`), que remapeia as variáveis antigas (`--accent`, `--danger`, `--text`…) para os tokens do DS (mesma técnica da Fase 4). Verde só como acento/progresso; texto sobre verde em `#1D1D1B`; vermelho/âmbar só semânticos; gargalo com barra hachurada; sem gradiente decorativo, neon ou glass.
- Indicador "INDICADOR TEMPORARIAMENTE INDISPONÍVEL…" (rotas alternativas): faixa neutra com ícone, `role="status"` mantido, mesma mensagem.
- **Modal compartilhado de foto ampliada** (`VisualizadorImagem`): fundo Sittech Black, legenda com o nome e "Esc ou clique para fechar", botão "Fechar foto" com foco inicial, `aria-modal`, foco devolvido à miniatura. Preservado: Esc, clique em qualquer lugar fecha, `data-testid="visualizador-imagem"`, `title="Ver foto"`.

### Inventário preservado (conferido bloco a bloco, ANTES × DEPOIS)
Blocos: erros de carga · cabeçalho (semana, simulação, PDF + dica Cmd/Ctrl+P) · faixa de simulação · painel (Previsto/Possível/Apontado real/Falta/%/legenda de encerrados) · banner produto único · Itens previstos · Dias trabalhados · Equipe produtiva · Meta de faturamento (margem, faturamento mensal, meta semanal, aviso de margem inválida) · Status da programação (+ modal Ajustar para capacidade) · Cobertura da equipe (análise, carga adicional por etapa, atingibilidade) · WIP · Andamento (incl. "acima do previsto", "produzido fora da previsão", encerrados) · Realizado manual (legado) / Itens realizados · Resultado da semana · Histórico semanal.
Ações: simulação (entrar/sair/aplicar), PDF, criar/editar/excluir/encerrar item, máquinas por etapa, dias, equipe (alternar, marcar todos, limpar), cobertura (analisar, aplicar sugestão), ajustar para capacidade, ocultar valores, navegação de semana (setas e histórico), foto ampliada.
Avisos: todos os do código antigo (recursos compartilhados, faltam N, atinge sozinho, encerrado, indisponível por rotas, margem inválida, erro de apontado real, erros de hook).

### Diferenças de conteúdo (todas de apresentação, normalizadas nos testes)
1. Ordem dos **blocos**: agrupados por domínio (`ORDEM_NOVA` em `e2e-previsao/comum.ts`). Dentro de cada bloco, texto, números e ordem são idênticos.
2. Textos novos marcados `data-pv-novo`: rótulos/títulos/descrições dos domínios, régua de capacidade, "estimativa indisponível", "A análise de capacidade aparece quando a semana tiver itens previstos.".
3. Glifos `‹ ›` e emoji 🧪 viraram ícones; o título veio para antes do seletor de semana.

## 2. Arquivos

| Arquivo | Situação |
|---|---|
| `src/features/previsao/PrevisaoSemanalPage.tsx` | **protegido (misto)** — só imports e JSX de render; hooks, derivações, handlers, `ItensRealizados`, AccountModal: idênticos. `onClick` antigos todos presentes (as setas viraram `onPrevious/onNext` com a mesma expressão). |
| `src/features/produtos/components/ImagemProduto.tsx` | **protegido** — só `VisualizadorImagem` (modernização permitida no pedido) |
| `src/features/produtos/__tests__/imagem.test.tsx` | **protegido (teste)** — +1 caso (modal, botão Fechar, foco devolvido) |
| `src/features/previsao/previsao.css` | novo |
| `tsconfig.json` | `e2e-previsao` excluído (como `e2e-produtos`) |
| `e2e-previsao/` | novo: dados sintéticos, harness, ANTES, DEPOIS, capturas |

### Hashes (SHA-256; comparação dos 769 arquivos de `motores-protegidos.sha256.json` + adendo, base `5201c55` × depois: só estes 3 mudaram)
| Arquivo | Base | Depois |
|---|---|---|
| `PrevisaoSemanalPage.tsx` | `f2360781e04ae2ddc667f035fc8a398a839d171960af217c816fed661e191171` | `7e9c26e7b01463ca337e7e7db91ccd5470f58863cc905f62e3640004d58f2b53` |
| `ImagemProduto.tsx` | `85d53379b8d40e83d37766db37e6cfcd065e153c6b80de498755fec52b048ca2` | `db437243a5081dd682b2dd4318ea578221f844dad560e54b41c6a68de48cf32b` |
| `__tests__/imagem.test.tsx` | `909cf3cbf084e2ee677c638a91b04ce264c6fd58898d3709fc823fb1c5222bde` | `fc26c8ef65aa3654cb6021b92a1fb9e73bc11037231c15e8768ccf2612c8d4a2` |

Motor de previsão, capacidade, atingibilidade, `pecasInteiras`, cobertura, rotas, etapas compartilhadas, refugo, WIP, custos, encerramento, simulação, persistência, consultas, hooks e permissões: **não tocados** (nenhum hash mudou).

## 3. Testes

| Verificação | Resultado |
|---|---|
| Playwright DEPOIS (`e2e-previsao/previsao.e2e.ts`) | **20/20** na rodada final (3 rodadas completas: 20/20, 19/20 por ordem das opções do select — ver normalização —, 20/20). 11 cenários de conteúdo = ANTES bloco a bloco (rotas, atingível, não atingível + modal de ajuste, vazia, legado, valores ocultos, sem Financeiro ×2, simulação, formulário novo item, cobertura analisada); usuário sem permissão; erro de carga (`role=alert`); indisponível `role=status` e Possível "—"; sem R$ para perfil sem Financeiro; gravação conferida no banco: criar, editar (quantidade e máquina), encerrar (confirm + motivo), excluir, dias, equipe (limpar/marcar todos); meta sem gravar; simulação (sair sem aplicar = 0 escritas; aplicar grava só no clique); PDF (download `programacao-2026-12-07.html`); teclado no histórico; 0 requisições externas. Dados restaurados ao final. |
| vitest (`previsao`, `produtos`, `capacidade`, `components/precision`) | **68 arquivos / 922 testes ok** |
| `tsc --noEmit` | 0 erros |
| eslint (arquivos tocados + `e2e-previsao`) | 0 erros; 3 avisos **preexistentes** (`exhaustive-deps` nas linhas 208–241, região de hooks não alterada) |
| `next build` (variáveis públicas do `.env.development.local`, gateway local) | ok — `/previsao` estático |
| Motores/golden | `validar-motores.mjs` **não executado**: ele recria `sittech_e2e` e usa as portas 3100/54321, de outros agentes. Substituído pela prova de hashes (§2) + vitest de capacidade/previsão. |

Referências ANTES gravadas uma vez (código sem mudança) em `e2e-previsao/referencia/` (fora do Git); nenhuma referência nova foi aprovada automaticamente.
Normalizações do comparador (documentadas): ordem de blocos por domínio, glifos/emoji, ids de produto sintético (mudam a cada restauração), ordem das opções do select de produto (a consulta ordena por `created_at`, e os sintéticos têm o mesmo instante → empate; comparadas como conjunto), e retirada das linhas 07/12 e 14/12 do Histórico (defeito 2 abaixo).

## 4. Defeitos preexistentes encontrados (não corrigidos — fora do escopo, código protegido)
1. **"Analisar cobertura" derruba a tela a partir de 09/11/2026**: `/api/escala/simular-cobertura` responde `{ok, indisponivel, mensagem}` quando há produto único; `CargaAdicionalEtapas.tsx:56` lê `analise.adicional.find` → `TypeError`. Reproduz no código antigo; provável em PROD. Recomendo correção separada.
2. **Histórico semanal intermitente**: `useApontadoRealSemanas` busca em lotes de 6 semanas e às vezes o 2º lote não chega (linha mostra "—"). Em PROD aparece quando houver mais de 6 semanas desde 26/10.
3. **Hidratação**: `<p>` dentro de `<p>` (ItensPrevistos/IndicadorIndisponivel) — aviso do React em dev.
4. **Possível perde 1 peça** (ex.: 71.999 na simulação da semana 14/12): é o erro de ponto flutuante corrigido na main em `21634bd` (`pecasInteiras`), **ausente** da base `5201c55`. Ao integrar, rebasear sobre a main; os números das referências mudarão nesse ponto (esperado).
5. Corrida de carregamento rara no legado: 1 vez em ~8 execuções a coluna Possível veio "—" (dados de capacidade ainda carregando); repetida 4× isolada = igual ao ANTES.

## 5. V15 (`feat/v15-preco-protegido`) — conflitos previstos (não mesclado)
- `PrevisaoSemanalPage.tsx`: a V15 mexe em `submitPrevItem` (~l. 285, `precoOculto`) e em `ItensRealizados` (~l. 873/906, opção do select sem preço). Essas regiões **não** foram alteradas aqui → conflito textual improvável; o render novo está entre as linhas 460–918, que a V15 não toca.
- `ItensPrevistos` (opção do select), `CoberturaEquipe`, `CargaAdicionalEtapas`, `AtingibilidadePrevisto` (`valorPotencial`/`valorEmRisco` condicionais): não tocados aqui → sem conflito; o CSS já estiliza o que eles renderizam (valor ausente simplesmente não aparece).
- "Valor oculto": o painel não mostra R$; Resultado/Meta/Histórico continuam com a regra de exibição atual — quando a V15 esconder o preço, a coluna/linha deve ficar **ausente**, nunca "R$ 0,00". `AvisoPrecoOculto` (novo na V15) herda os estilos de `.stx-*` dentro do escopo.

## 6. Pendências e riscos
- Encerrar usa `window.confirm/prompt` nativos e Excluir não tem confirmação (comportamento antigo, preservado). Sugestão futura: diálogo do DS.
- Banco `sittech_e2e_previsao` mantido no Postgres WSL para reproduzir os testes (pode ser apagado; o Postgres não foi parado porque outros agentes o usam).
- Testes e capturas dependem do ambiente local isolado (não rodam em CI).

## 7. Capturas (`C:\Dev\Sittech-Fase5\previsao\`)
01–04 1920/1366 claro e escuro · 05–08 página inteira (atingível, gargalos, rotas; gargalos escuro) · 09 capacidade com gargalos · 10 andamento · 11 rotas/indisponível · 12–13 simulação · 14 formulário novo item · 15 editar item · 16 modal Ajustar para capacidade · 17–18 foto ampliada (claro/escuro) · 19 cobertura analisada · 20 semana vazia · 21 legado · 22 perfil sem Financeiro · 23 valores ocultos · 24–25 tablet 768 · 26–28 smartphone 390 · 30–37 antes × depois lado a lado · `antes-01…08` (código sem mudança).
