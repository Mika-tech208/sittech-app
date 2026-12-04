# Fase 5b — Refino de ergonomia da Previsão semanal (DEV isolado)

Data: 03/12/2026. Nada publicado: sem push, merge, deploy ou PROD.

| Item | Valor |
|---|---|
| Branch | `feat/precision-ui-previsao-refino` (local), worktree `.worktrees/ref-previsao` |
| Base | `feat/precision-ui-integracao` `988cc99` (main com V15 + redesign) |
| Commits | `d7f63b6` (redesign), `480cafa` e `635c457` (harness de teste) |
| Ambiente | Postgres 16 WSL (`/tmp:55432`), banco `sittech_e2e_prevref` (cópia de `sittech_e2e_integ_modelo` + `e2e-previsao/dados-sinteticos.sql`), PostgREST 54334, gateway 54324, Next dev 3102. Todos desligados ao final; o banco ficou no Postgres local (só dados sintéticos). |
| Evidências | `C:\dev\Sittech-Fase5b\previsao\` — `antes/` (integração 988cc99), `depois/` (refino), `comparacoes/` (lado a lado, com a altura de cada página), `alturas-comparadas.json`, `proposta/` |

## 1. O que mudou (só apresentação)

A divisão Programação · Capacidade · Andamento continua, mas deixou de ser três faixas verticais empilhadas. Agora a tela tem uma faixa no topo e uma área de trabalho em duas colunas.

### Faixa única no topo (cabeçalho + painel)

- **Linha 1:** título, semana (setas) e o selo de estado: **"Dados gravados"** ou **"Simulação · não gravada"**. À direita ficam as ações: Modo simulação (ou Sair sem aplicar / Aplicar simulação), Exportar PDF com a dica Cmd/Ctrl+P, e **Novo item**.
- **Novo item** é um atalho para o **mesmo formulário** de Itens previstos: usa o mesmo estado `showPrevItemForm` e rola até o formulário. O botão "+ Novo item" da lista continua no lugar. O atalho aparece quando a lista também ofereceria o botão (há produto ativo e permissão `previsao`). Também aparece com a semana vazia. Fica oculto na simulação, onde o único botão verde é "Aplicar simulação".
- **Linha 2:**
  - Previsto (Programação), Possível (Capacidade), Apontado real e Falta (Andamento).
  - **% concluído em destaque**, com a régua. É o mesmo `concluidoPct` da legenda.
  - **Status da programação**: espelha os campos que o bloco Status já mostra (`atingivel`, `gargalos`, `maquinaMaisCarregada`), com o mesmo `toFixed(0)`. Com rotas alternativas, mostra "Status indisponível" e nenhum número. É um link para o bloco completo.
- Nenhum indicador novo e nenhum valor recalculado.
- **Falta > 0** ganha um filete âmbar ao lado do número, sem número vermelho. Os gargalos continuam com o vermelho semântico e a barra hachurada do bloco Status.
- A legenda (encerrados, "Possível é capacidade, não andamento") fica embaixo, em corpo menor.

### Área de trabalho (≥ 1200 px: duas colunas)

| Coluna principal | Painel lateral (400 px; 340 px até 1365 px) |
|---|---|
| 1 · Programação: banner do produto único, **Itens previstos** | 2 · Capacidade: **Status da programação** (gargalos, uso por máquina, observações, Ajustar para capacidade) |
| 3 · Andamento: **tabela de andamento** (inclui "Produzido fora da previsão"), **Realizado manual (legado)** | 3 · Andamento · resultado: **Resultado da semana** |
| 2 · Capacidade · equipe e estoque: **Cobertura da equipe**, **WIP** | 3 · Andamento · histórico: **Histórico semanal** (lista com rolagem própria, cabeçalho fixo; a semana atual fica à vista dentro da lista) |
| 1 · Programação: **Dias trabalhados + Equipe produtiva** e **Meta de faturamento**, lado a lado quando há largura | |

- **Critério:** na coluna principal ficam as tabelas largas e o trabalho de edição (itens, andamento, cobertura). No painel lateral ficam as leituras de decisão (capacidade e gargalos, resultado, histórico).
- Cada bloco mantém o rótulo do seu domínio: número, nome e filete. O filete é sólido preto na Programação, tracejado na Capacidade e verde no Andamento. As descrições ficaram com uma linha.
- A tabela de andamento ajusta as colunas numéricas pela largura da **coluna** (container query), não da tela. Até 700 px vale a regra antiga, que esconde colunas.
- Abaixo de 1200 px: uma coluna, e o painel lateral vira uma grade de cartões. Abaixo de 768 px: os números ficam em 2 × 2 e as ações se acomodam em linha.

### Simulação × dados gravados

- A faixa do topo ganha borda âmbar e o selo **"Simulação · não gravada"** (ícone de frasco). Fora da simulação, o selo diz **"Dados gravados"**.
- Cada número calculado sobre as quantidades simuladas leva o selo **SIMULADO**: Previsto, Possível, Falta, % e o Status espelhado. Apontado real é dado real e não leva o selo.
- A lista Itens previstos recebe o aviso: "Lista gravada: os itens abaixo mostram a Previsão salva. As quantidades simuladas estão na faixa da simulação, acima, e só valem depois de Aplicar simulação."
- Preservados sem mudança: aplicar, sair sem aplicar, campos de quantidade simulada, recálculo imediato, Ajustar para capacidade (na simulação, só muda a simulação), confirmações, valores congelados, estado dos encerrados e a tag "simulado" do Status.

### V15 e pontos de encaixe

- A regra da V15 continua igual: sem Financeiro, Meta e Resultado viram aviso e os valores ocultos ficam ausentes, nunca "R$ 0,00".
- `verMargem` continua uma constante única, com o comentário PONTO DE ENCAIXE para `sec/v15-ajustes`.
- **Correção `fix/previsao-historico-semanal` (`17d1c3d`), não mesclada:** o Histórico foi extraído para `components/HistoricoSemanalPrevisao.tsx`, com o mesmo markup, textos, classes, clique e teclado. O componente já aceita `falhas?: Set<string>` e já implementa a exibição da correção ("indisponível", nunca zero, com a explicação no `title`). Enquanto `falhas` vier vazio, esse trecho fica inerte.
- A chamada de `useApontadoRealSemanas` continua única na página, marcada PONTO DE ENCAIXE. Para integrar a correção, troque essa linha por `const { mapas: apontadoHistorico, falhas: falhasHistorico } = …` e passe `falhas={falhasHistorico}` ao componente. O conflito esperado é só nessa linha.

## 2. Altura da página (mesmos dados, perfil admin, mesma semana; `document.scrollHeight`, antes = integração 988cc99)

| Captura | Antes | Depois | Redução |
|---|---:|---:|---:|
| 1920 · semana atingível (status expandido) | 3.274 | 2.227 | **−32,0%** |
| 1920 · gargalos (14/12, status expandido) | 3.626 | 2.635 | **−27,3%** |
| 1920 · simulação | 2.806 | 2.004 | **−28,6%** |
| 1920 · rotas alternativas (indisponível) | 2.718 | 2.257 | −17,0% |
| 1920 · perfil Financeiro | 3.274 | 2.227 | −32,0% |
| 1920 · perfil só Previsão (sem Financeiro) | 2.960 | 2.227 | −24,8% |
| 1920 · abertura (status recolhido) | 2.663 | 1.998 | −25,0% |
| 1366 · gargalos (status expandido) | 3.748 | 2.744 | **−26,8%** |
| 1366 · abertura (status recolhido) | 2.671 | 2.602 | −2,6% |
| 1366 · rotas (status indisponível) | 2.741 | 2.857 | **+4,2%** (piorou) |
| 1366 · simulação (escuro) | 2.857 | 2.653 | −7,1% |
| 1366 · semana vazia | 2.375 | 1.383 | −41,8% |
| 768 · tablet | 3.846 | 3.554 | −7,6% |
| 768 · tablet, gargalos | 4.662 | 4.324 | −7,3% |
| 390 · smartphone | 5.332 | 5.296 | −0,7% |
| 390 · simulação | 5.471 | 5.566 | +1,7% |
| 1920 · cobertura analisada (legado) | 4.744 | 4.717 | −0,6% |

Tabela completa (35 capturas): `alturas-comparadas.json`.

**Leitura:**

- **Desktop largo:** redução de 25–32%.
- **1366 com o Status recolhido:** quase empata. A coluna principal (≈ 660 px) passa a ser a mais longa e sobra espaço sob o painel lateral; com rotas alternativas, a página fica 4% maior.
- **Tablet e smartphone:** uma coluna só, com ganho pequeno (só a faixa do topo).

## 3. Testes (resultados reais)

| Verificação | Resultado |
|---|---|
| Régua: `e2e-previsao` (conteúdo) contra a própria integração 988cc99 (`E2E_ORDEM=fase5`) | **12/12**. Confirma que as referências novas (`referencia-integ/`, fora do Git) são estáveis. |
| `e2e-previsao` completo contra o refino, **3 rodadas** (banco recriado do modelo antes de cada uma) | **21/21, 21/21, 21/21**. Cobre: 12 cenários com conteúdo idêntico à integração (bloco a bloco, só a ordem relativa dos blocos muda: `ORDEM_REFINO`), sem permissão, erro de carga, indisponível, sem R$ para sem Financeiro, gravação no banco (criar, editar quantidade e máquina, encerrar com confirmação e motivo, excluir, dias, equipe limpar/marcar), meta sem gravar, simulação, PDF (download conferido) e teclado no histórico. |
| `refino.e2e.ts`, 3 rodadas | **5/5 ×3**. Cobre: Novo item da faixa (mouse e Enter) abrindo o mesmo formulário e sumindo na simulação; selo "Dados gravados" e status espelhado idêntico ao bloco Status em 3 semanas (ok, alerta, indisponível), com o link do status por teclado; semana vazia; perfis Financeiro (Meta e Resultado em R$) e só Previsão (Meta = aviso, sem R$); nome de produto com 130 caracteres e quantidade 987.654.321, **sem rolagem horizontal em 1920, 1366, 768 e 390**. |
| **Simulação sem gravação, conferida no banco** | Teste "sair sem aplicar não grava; aplicar grava só no clique". Fluxo: quantidade simulada 2.000, depois 90.000, recalcular, Ajustar para capacidade (a quantidade simulada caiu), de volta a 2.000. Em todo esse fluxo houve **0 escritas** na rede e a quantidade no banco ficou igual. Só o clique em "Aplicar simulação" gravou 2.000. Sair sem aplicar: 0 escritas e o banco intacto. |
| Perfis | admin, Financeiro (`financeiro-integ@`, cenário de conteúdo + refino), só Previsão/sem Financeiro (`previsao@`, 2 cenários + refino), sem permissão (`usuario1`). |
| Estados | Vazio (cenário + refino); erro de carga (`role=alert`); indisponível (`role=status`, Possível "—", status sem número). "Carregando" não mudou: é a mesma tela de carregamento do app. |
| vitest (`previsao`, `produtos`, `capacidade`, `produto-canonico`, `components/precision`) | **37 arquivos / 500 testes ok** |
| `tsc --noEmit` | **0 erros** |
| eslint (arquivos tocados + `e2e-previsao`) | 0 erros; **3 avisos preexistentes** (`exhaustive-deps`, região de hooks não alterada: os mesmos 3 na base 988cc99) |
| `next build` (`.next` limpo, variáveis públicas do `.env.development.local`) | **ok**, 43 páginas, `/previsao` estático |
| Hashes protegidos (769 = manifesto + adendo, 988cc99 × HEAD) | **768 iguais**. Só mudou `src/features/previsao/PrevisaoSemanalPage.tsx` (protegido **misto**, apenas JSX de render e o bloco de apresentação antes do `return`): `4d49f62b…f251` → `305fbcf0…40fa`. |

- **Referências:** nenhuma foi regravada. As referências da integração foram gravadas **uma vez**, com o código 988cc99 sem mudança, numa pasta nova.
- **Novos no harness, documentados:**
  - `E2E_ORDEM=fase5` (régua anterior);
  - `recriar_banco` antes de cada rodada. `previsao_itens` é lido sem `ORDER BY` (embed do `usePrevisoes`, preexistente, hook protegido), e a restauração por SQL muda a ordem física dos itens sintéticos; por isso a 3ª rodada sem recriação acusou só a troca de posição do item "Encerrado", não do conteúdo.

## 4. Arquivos

| Arquivo | Situação |
|---|---|
| `src/features/previsao/PrevisaoSemanalPage.tsx` | **protegido (misto)**. Mudou só a apresentação: imports de ícones e do Histórico, o JSX de render, o atalho Novo item (mesmo setter) e o status espelhado (leitura de `analiseCapacidadeSemana`). Hooks, derivações, handlers, `ItensRealizados` e `AccountModal`: idênticos. |
| `src/features/previsao/previsao.css` | Layout da faixa, das colunas, dos rótulos de domínio, dos selos de simulação e do histórico com rolagem; container query da tabela. |
| `src/features/previsao/components/HistoricoSemanalPrevisao.tsx` | Novo: o mesmo markup do Histórico, mais o ponto de encaixe da correção 17d1c3d. |
| `e2e-previsao/*` | Harness (ver §3). |

Não tocados: motores, hooks, consultas, permissões, regras, arredondamentos, persistência e os componentes filhos (`ItensPrevistos`, `ProdutosProgramados`/`Legado`, `StatusProgramacao`, `CoberturaEquipe`, `EstoqueIntermediario`, `DiasEEquipeSemana`, modais).

## 5. Propostas que exigem decisão (NÃO executadas)

1. **Tabela integrada Programação × Capacidade × Andamento** (como a V5): uma linha por produto, com Previsto, Valor, Possível, Atingibilidade, Apontado real, Falta, Progresso, % e as ações.
   - **Protótipo estático:** `C:\dev\Sittech-Fase5b\previsao\proposta\prototipo-tabela-integrada.png` (HTML ao lado), com os números sintéticos da semana 07/12.
   - **Por que não foi feita:** exige um componente novo que combine os dados e as ações de `ItensPrevistos` (formulário, máquinas por etapa, foto, editar, encerrar, excluir, viabilidade ao vivo) e de `ProdutosProgramados`/`Legado` (apontado real, falta, encerrados, fora da previsão). Isso muda a composição e as dependências desses componentes e as responsabilidades hoje separadas. A redução estimada é de mais ~350–450 px em 1920.
   - **Decisão necessária:** aceitar unificar as duas listas num componente novo, em tarefa própria, com testes de conteúdo reescritos.
2. **1366 com o Status recolhido / rotas indisponíveis:** a coluna principal fica mais longa que o painel lateral.
   - **Opções:** (a) mover "Dias + Equipe" para o painel lateral só nessa faixa de largura, o que exige posicionar o mesmo componente por largura de tela (estado de layout com `matchMedia`); ou (b) aceitar como está.
   - **Recomendação:** (b) agora; (a) só se a 1366 for a tela principal da supervisora.
3. **Histórico com altura limitada (452 px, rolagem própria):** todas as linhas continuam no DOM e acessíveis por teclado. Se preferir a lista inteira sempre visível, basta remover duas regras de CSS.

## 6. Riscos e pendências

- **Perfil "só Previsão":** vê a Meta como aviso (regra da V15, já registrada na integração).
- **Altura em 1366:** ver §5.2. **Tablet e smartphone:** ganho pequeno; a ordem é a mesma das colunas (Status aparece depois de Cobertura e WIP).
- **Encerrar:** continua com `window.confirm/prompt` nativos, e **Excluir** continua sem confirmação (comportamento antigo, preservado).
- **Preexistente, não alterado:** a ordem dos itens da semana depende da ordem física em `previsao_itens` (sem `ORDER BY` no hook protegido). Em PROD isso pode reordenar a lista depois de edições. Sugestão: tarefa separada no hook (ordenar por `created_at`/`id`).
- **Tempo de vida da sessão:** a sessão de teste expira em ~1 h; as capturas exigiram um novo login (`rodar.sh login`).
- **Integração com `sec/v15-ajustes` e `17d1c3d`:** conflito esperado só nas linhas marcadas PONTO DE ENCAIXE.

## 7. Capturas (`C:\dev\Sittech-Fase5b\previsao\`)

- `antes/NN-*.png` e `depois/NN-*.png`: mesmos nomes, dados, perfil e semana. Cobrem:
  - 1920, 1366, 768 e 390;
  - claro e escuro;
  - página inteira;
  - simulação (1920, 1366 escuro, 390);
  - gargalos;
  - rotas (indisponível);
  - formulários, modais e foto;
  - cobertura analisada, semana vazia, legado, sem Financeiro, Financeiro e valores ocultos.
- `comparacoes/NN-*.png`: antes × depois lado a lado, com a altura de cada página no título.
- **Seis capturas principais:**
  1. `comparacoes/05-pagina-inteira-atingivel-1920-claro.png` (−32%);
  2. `comparacoes/06-pagina-inteira-gargalos-1920-claro.png` (gargalos, −27%);
  3. `comparacoes/42-pagina-inteira-simulacao-1920-claro.png` (simulação × gravado);
  4. `comparacoes/41-pagina-inteira-gargalos-1366-claro.png` (1366, −27%);
  5. `comparacoes/43-pagina-inteira-rotas-1920-escuro.png` (rotas indisponíveis, escuro);
  6. `proposta/prototipo-tabela-integrada.png` (proposta §5.1).

## 8. Reprodução

`e2e-previsao/.prevref/` (fora do Git, no worktree):

- `ambiente.sh banco|dados|postgrest|parar`: só opera em `sittech_e2e_prevref`, porta 54334;
- `env.sh`: variáveis `E2E_*` e `recriar_banco`.

Gateway: `GW_PORTA=54324 PGRST_PORTA=54334 PGRST_HOST=<ip-wsl> node e2e/ambiente/gateway.mjs` (fase0). Next: `npx next dev -p 3102 -H 127.0.0.1`.

Suítes: `bash e2e-previsao/rodar.sh login|previsao|refino|capturas`. Comparação: `E2E_PASTA_COMPARAR=C:/dev/Sittech-Fase5b/previsao … capturas "comparações refino"`.

## 9. Tabela integrada (04/12) — uma linha por produto

Branch `feat/precision-ui-previsao-refino` (worktree `.worktrees/ref-previsao`), sobre a base 635c457. Commits:

- 9e6f4cf: régua de DOM gravada na base;
- 3c13399: tabela integrada;
- 0002321: ajuste do cartão de produto encerrado;
- 0b2129c: harness.

Só DEV isolado, sem push, merge ou deploy.

### O que mudou (só composição da interface)

- A lista "Itens previstos" e a tabela de andamento viraram **uma tabela**, com uma linha por item e três grupos de colunas:
  - Programação: Previsto e Valor;
  - Capacidade: Possível e Atingibilidade;
  - Andamento: [Realizado, no legado], Apontado real, Falta e %.
  - Também há Ações e os detalhes do item (máquinas, adicional, avisos) na largura toda, embaixo da linha.
- Linha Total, avisos de encerrados e excedente, aviso de Possível indisponível e "Produzido fora da previsão": no fim da mesma tabela, com os mesmos textos.
- **Correspondência só pelo id do item** (`PrevisaoItem.id` = `ProdutoProgramado.itemId`), nunca pelo nome.
  - Andamento sem item correspondente vira linha própria (`data-pv-linha="andamento"`).
  - Produção sem item previsto continua em "Produzido fora da previsão".
- Como as partes foram reaproveitadas (nada de fórmula ou consulta nova):
  - `ItensPrevistos` ganhou a render prop `renderLista`, com as partes de cada item: foto, selos, avisos, detalhes, valor e ações. Os cálculos e o JSX são os de antes.
  - `ProdutosProgramados` e `ProdutosProgramadosLegado` exportam as células, o total, os avisos e o bloco "fora da previsão".
  - Sem a tabela, os componentes montam **o mesmo HTML** de antes. A régua de DOM gravada na base passa 5/5 sem regravar.
- A seção "Programação · Capacidade · Andamento" fica na coluna principal, ao lado do lateral. Embaixo dela ficam o realizado manual (legado), a cobertura, o WIP, os dias e a meta; o Status, o Resultado e o Histórico continuam no lateral.
- Três modos por largura do contêiner (container query):

  | Modo | Largura do contêiner | Como aparece |
  |---|---|---|
  | Tabela | ≥ 1140 px | Números em uma linha |
  | Compacta | 600–1139 px | Nome, atingibilidade e ações em cima; números embaixo |
  | Cartão | < 600 px | Números com o rótulo da coluna |

- Semântica de tabela: `role=table/row/columnheader/cell`, com o cabeçalho "Detalhes do item" só para leitor de tela.
- Simulação:
  - Previsto, Possível, Falta e % usam a quantidade simulada (selo SIMULADO).
  - Valor, atingibilidade, avisos e ações continuam os gravados (selo GRAVADO) até "Aplicar simulação".
  - Nada grava antes disso: conferido no banco.
- V15: sem Financeiro, os valores ficam ocultos com aviso, nunca R$ 0,00. O ponto de encaixe `verMargem` foi preservado.
- Nenhum hook, consulta, motor, persistência ou permissão foi alterado.

### Altura da página (mesmos dados; antes = 635c457)

| Captura | Antes | Depois | Variação |
|---|---:|---:|---:|
| 01 · 1920 | 1998 | 1906 | −4,6% |
| 05 · 1920 inteira | 2227 | 2227 | 0 |
| 07/43 · rotas | 2257 | 2073 | −8,2% |
| 12/42 · simulação | 2004 | 1947 | −2,8% |
| 14 · formulário novo | 2506 | 2411 | −3,8% |
| 19 · cobertura | 4717 | 4531 | −3,9% |
| 21 · legado | 3385 | 3200 | −5,5% |
| 03 · 1366 | 2602 | 2594 | −0,3% |
| 41 · 1366 inteira | 2744 | 2744 | 0 |
| 20 · vazia | 1383 | 1405 | +1,6% |
| 24 / 25 · 768 | 3554 / 4324 | 3554 / 4316 | 0 / −0,2% |
| 28 · 390 | 5296 | 5423 | +2,4% |

- Nas páginas de 1920 com gargalos (05, 06, 22, 45) a altura é ditada pelo painel lateral (Capacidade, Histórico), por isso não muda.
- Em 390 px o cartão mostra os rótulos das colunas. Daí o aumento de cerca de 2%.

### Testes (resultados reais)

| Verificação | Resultado |
|---|---|
| `previsao` (12 cenários por produto + multiconjunto, permissões, rotas, sem Financeiro, gravações, simulação no banco, PDF, teclado) | **21/21 × 3 rodadas** |
| `refino` (Novo item, faixa, semana vazia, perfis Financeiro e só Previsão, nomes longos sem rolagem horizontal em 1920, 1366, 768 e 390) | **5/5 × 3** |
| `tabela`: id = previsao_itens no banco, rotas "—" e nunca 0, encerrado travado, excedente 105%, legado com Realizado, semana futura e vazia, simulação sem gravar, teclado, modos por largura, produto sem fluxo, **gravações idênticas à base** | **9/9 × 3** |
| vitest (previsao, produtos, capacidade, produto-canonico, components/precision) | **505/505** (38 arquivos) |
| `tsc --noEmit` | 0 erros |
| eslint (src/features/previsao, e2e-previsao) | 1 erro e 3 avisos, todos preexistentes (CoberturaEquipe; hooks da página iguais na base) |
| `next build` (`.next` limpo) | ok, `/previsao` estático |
| Arquivos protegidos tocados (sha256 + adendo) | exatamente 4 mistos de apresentação: ItensPrevistos, ProdutosProgramados, ProdutosProgramadosLegado e PrevisaoSemanalPage |

Detalhes das verificações:

- Antes de cada rodada, o banco `sittech_e2e_prevref` foi recriado.
- A régua por produto (`referencia-tabela/`) e a de gravações (`gravacoes-base.json`) foram gravadas **uma vez** na base 635c457, sem sobrescrever nenhum arquivo.
- Nas gravações, as escritas (4 `upsert_previsao_semana` e 1 `previsao_produto_encerrar`) têm corpos idênticos depois de numerar os ids gerados.
- Defeito achado e corrigido no próprio teste: no cartão de 390 px o selo ENCERRADO estourava. O commit 0002321 dá a linha inteira ao produto encerrado.

### Riscos e pendências

- Na largura 1140–1199 px do contêiner a tabela fica compacta; acima disso, em tabela.
- No modo compacto, os cabeçalhos "Produto" e "Atingibilidade" ficam ocultos (o leitor de tela ainda lê as células).
- "Valor" e "Atingibilidade" na simulação seguem os gravados (por decisão: a viabilidade simulada vem do motor e não foi duplicada). O aviso na seção diz isso.
- Não foi conferido com login real nem em PROD.

### Capturas (`C:\dev\Sittech-Fase7\previsao\`)

São 6 arquivos `tabela-integrada-*.png`:

- 05: 1920, claro, página inteira;
- 41: 1366, gargalos;
- 28: 390, cartão;
- 42: simulação;
- 21: legado;
- 43: rotas, escuro.

Reprodução: `e2e-previsao/.tabint/` (fora do Git). Portas: Next 3101, gateway 54323 e PostgREST 54333. Comando: `bash e2e-previsao/rodar.sh previsao|refino|tabela|capturas`.
