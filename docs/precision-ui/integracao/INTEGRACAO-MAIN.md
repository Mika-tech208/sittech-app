# Integração do Precision UI com a main atual (V15)

Data: 03/12/2026. Tudo em DEV isolado (Postgres 16 do WSL, banco sintético). Nada publicado: sem push, sem merge na main, sem deploy, nada em PROD.

## 1. Resultado

| Item | Valor |
|---|---|
| Branch | `feat/precision-ui-integracao` (local, sem upstream) — worktree `.worktrees/feat-integracao` |
| Base | `origin/main` `f10e322` (PR #36, V15 preço protegido) |
| Tip | `988cc99` |
| Branches de redesign | **inalteradas**: `feat/precision-ui-previsao` `6f8ec78`, `feat/precision-ui-capacidade` `e6a8775` |
| Correção do gateway (fase0) | `33cb499` — origem CORS por requisição (commit separado) |

Commits (primeiro pai):

| Commit | O quê |
|---|---|
| `d91eb92` | merge `feat/precision-ui-previsao` (traz navegação, Produtos, Previsão) |
| `9b1c9e3` | merge `feat/precision-ui-capacidade` |
| `dbba1b4` | semântica da V15 nas telas redesenhadas (só apresentação) |
| `f01a21f` | sem Financeiro: nada de custo R$ 0,00 / margem 100% |
| `c748f39` | condição única `verMargem` por tela (ponto de encaixe para `sec/v15-ajustes`) |
| `b6578ba` | harness e2e parametrizável por ambiente (defaults inalterados) |
| `988cc99` | Capacidade usa `temPermissao(…, "financeiro")` direto (= `podeVerPainelFinanceiro`): o mock do teste protegido `paginaRotasAlternativas.test.tsx` só expõe `temPermissao` |

## 2. Conflitos e resolução

Regra: **comportamento = main** (V15, arredondamento #34, custos, excluir, reabrir); **apresentação = redesign**.

| Arquivo | Merge | Resolução |
|---|---|---|
| `src/features/produtos/ProdutosPage.tsx` | previsão | Layout/linhas do redesign (`LinhaProduto`, `CabecalhoLista`). Da main: `precoOculto`/`algumPrecoOculto`, `AvisoPrecoOculto`, exclusão, carga de custos. Valor recebido vira "—" quando o preço é oculto. |
| `src/features/capacidade/CapacidadeSemanalPage.tsx` | capacidade | Moldura e componentes do redesign. Da main: `verPreco = podeVerPrecoVenda`, `prioridadeAlocacao` (`prioridadeNeutra` sem preço), `pecasInteiras` (#34). |
| `tsconfig.json` | capacidade | União dos `exclude` (e2e-navegacao, e2e-produtos, e2e-previsao, e2e-capacidade). |

Arquivos sem conflito textual, mas ajustados à V15 depois (`dbba1b4`, `f01a21f`):

- **Produtos** (`ProdutosPage`, `LinhaProduto`): sem preço ou sem Financeiro, custo/margem/lucro aparecem como "—", sem cor e sem o selo "maior lucro/hora". O subtítulo perde "· ordenados por lucro por hora", o cabeçalho perde a seta "↓" e aparece `AvisoPrecoOculto`.
- **Capacidade**:
  - `ResumoDaSemana` (texto fixo) recebe `verPreco`; sem preço, a frase termina em "na ordem dos itens da previsão".
  - `AlocacaoPorProduto`: a coluna Lucro/hora fica **ausente** (th/td) sem preço ou sem Financeiro, com o aviso no lugar. A ordenação aparece como "na ordem da previsão".
  - A explicação do bloco segue a mesma regra.
- **Previsão** (`PrevisaoSemanalPage`, `previsao.css`):
  - Meta de faturamento: sem Financeiro, o aviso aparece no lugar dos valores (antes, R$ 0,00).
  - Resultado da semana e valor da simulação: ocultos sem preço.
  - Histórico: as colunas Previsto/Realizado ficam ausentes (`data-sem-preco` + regra de grid) e aparece o aviso.
  - Observações de setup: perdem "(maior lucro/hora)" sem preço/Financeiro.
- **Visão geral** (`ParadasResumoCard` + `VisaoGeralPage`): sem preço, "Impacto econômico estimado" fica ausente e aparece o aviso.
- **Navegação** (`Sidebar`): "Meta semanal R$" do rodapé só para admin/Financeiro (`podeVerPainelFinanceiro`).

Não foram alterados motores, hooks de dados, consultas nem permissões: os hashes dos motores protegidos foram conferidos (seção 4). Texto de rentabilidade vindo do motor é ocultado só na apresentação.

## 3. Pontos de encaixe para `sec/v15-ajustes` (não mesclada)

A branch `sec/v15-ajustes` (`2bd0796`) cria `podeVerCustoEMargem()` = admin, ou Financeiro **e** `custo_hora`. Para ela entrar com conflito mínimo, cada tela redesenhada tem **uma única constante**:

| Tela | Linha (marcada `PONTO DE ENCAIXE`) | Trocar por |
|---|---|---|
| `src/features/produtos/ProdutosPage.tsx` | `const verMargem = podeVerPainelFinanceiro(auth.usuarioLogado);` | `podeVerCustoEMargem(auth.usuarioLogado)` |
| `src/features/capacidade/CapacidadeSemanalPage.tsx` | `const verMargem = temPermissao(auth.usuarioLogado, "financeiro");` (ver risco 6) | idem |
| `src/features/previsao/PrevisaoSemanalPage.tsx` | idem | idem |

O que cada constante já controla (nada mais precisa mudar na apresentação):

- **Produtos:**
  - `custosOcultos = !verMargem`: custo, margem e lucro em "—", com aviso;
  - `semRentabilidade`: tira "ordenados por lucro por hora" e a seta.
  - A **ordem** da lista continua a do hook. Se a sec trocar para "ordem carregada", a mudança fica no hook ou na ordenação, não no JSX.
- **Capacidade:**
  - `rotuloLucroHora = verPreco && verMargem ? "Lucro/hora" : ""` deixa a coluna ausente quando lucro/hora exige custo;
  - aviso: `!verPreco || !verMargem`.
  - `ResumoDaSemana` e `refOrdenacao` dependem só de `verPreco`. Se a sec quiser que a ordenação por lucro/hora também exija custo, basta trocar `verPreco` por `verPreco && verMargem` nesses dois pontos.
- **Previsão:**
  - Meta de faturamento: `!verMargem` mostra o aviso;
  - setup: `verPrecoTela && verMargem` decide "(maior lucro/hora)".
  - **Não tocados** (a sec ajusta direto, sem conflito com o redesign): `pdf.ts` da previsão ("(maior lucro/hora)" no PDF) e `StatusProgramacao`.

## 4. Validação (resultados reais)

Ambiente:

- **Banco:** Postgres 16 WSL (`/tmp:55432`). O banco `sittech_e2e_integ` foi recriado a cada suíte a partir de `sittech_e2e_integ_modelo` (pg_dump de `sittech_e2e`, mais as migrations das etapas 1–3, `20261203120000_seguranca_v15_1_preco_protegido.sql` e os 5 perfis sintéticos).
- **Serviços:** PostgREST na porta 54333, gateway 54323 e Next dev 3101.
- **Referência "main sem redesign":** worktree temporário de `origin/main` na mesma porta, removido ao final.

| Verificação | Resultado |
|---|---|
| Golden (cópia de `src/__golden__`, CI=true) | 6 arquivos, **74/74** |
| Hash dos motores protegidos (769 = 755 + 14 do adendo) | 728 iguais ao manifesto; 25 mudados só pela main; 16 diferentes entre integração e main. Os 16 são **todos de apresentação** do redesign/integração (Sidebar, Capacidade, IntelligenceTrigger, Previsão, VisaoGeralPage e 6 cards, ProdutosPage, imagem.test.tsx, CampoImagemProduto, ImagemProduto, `arquivo.test.ts`). Nenhum motor de cálculo mudou. |
| tsc (`next typegen` + `tsc --noEmit`) | **0 erros** |
| eslint dos 67 arquivos tocados | 1 erro **preexistente** (`set-state-in-effect`, `VisaoGeralPage.tsx:95`, mesmo código da main) + 4 avisos preexistentes |
| vitest completo | integração: **14 falhas / 2522** — exatamente os 14 da linha de base (arquivo ×4, evals ×2, desvios, funcionarios ×2, validacaoPrevisao ×4, visaoGeral). main sem redesign: 14 / 2317, os mesmos. (Antes do `988cc99` eram 16: +2 em `paginaRotasAlternativas` por causa do mock.) |
| `next build` | **ok**, 43 páginas (com `.next` limpo e as variáveis do `.env.development.local` local). Com o `.next` deixado pelo `next dev`, o Turbopack falhou ao resolver `next/font/google` (cache); sem variáveis do Supabase, a main também falha no pré-render (`/escala-producao`) — ambiente, não código. |
| Gateway: 200 requisições concorrentes com origens distintas | antes da correção **133** com cabeçalho CORS errado; depois **0** |

### e2e

| Suíte | main sem redesign (ANTES) | integração (DEPOIS) | Falhas e classificação |
|---|---|---|---|
| e2e antigo (fase0), referência | 36 ✓, 3 pulados | — | — |
| e2e antigo — desktop/tablet | — | 16 ✓, 4 ✗ (os fluxos dependem deste projeto; rodados à parte) | 4 comparações de texto: visão geral, previsão, capacidade, produtos → **só visual** (ver 4.1) |
| e2e antigo — fluxos (desktop/tablet, `--no-deps`) | — | **16 ✓, 3 pulados** (os mesmos 3 da referência) | — |
| e2e-navegacao (desktop, 1366, tablet, smartphone) | — | **34/34** (13 + 5 + 6 + 10) | — |
| e2e-produtos | 3/3 (antes) | 9/9 + 1 ✗ | "perfil só Produtos": custo/margem/lucro passam a "—" (eram 31× R$ 0,00, 30× 100% e lucro/hora inflado) → **V15** |
| e2e-previsao | 13/13 (antes) | 18/20 | 2 casos do perfil só Previsão (semana atingível e rotas): bloco Meta mostra o aviso no lugar de R$ 0,00, e "(maior lucro/hora)" sai do status → **V15** |
| e2e-capacidade | 3/3 (antes) | 3/3 de conteúdo idênticos ao ANTES; 9/9 + 1 ✗ | teste de sobrecarga: Etiquetar aparece com sobrecarga a "34.9h de 34.9h · 100%"; Etiqueta B alocado 8000/déficit 12000 (antes 7999/12001) → **arredondamento #34** (a main mostra o mesmo; a expectativa fixa do teste é anterior ao #34) |
| Matriz de perfis (6 perfis × 5 rotas, `e2e/integracao/perfis.e2e.ts`) | main-ref | integração | ver 4.2 |

As referências **não foram regravadas**. As de ANTES ficaram numa pasta de rascunho (refs da main sem redesign) e as suítes rodaram com `--update-snapshots=none`.

### 4.1 Diferenças da suíte antiga (admin)

| Tela | Diferença | Classificação |
|---|---|---|
| Visão geral | percentuais com vírgula decimal (`105,5%` × `105.5%`, `0,0%` × `0%`) | só visual |
| Previsão | mesmo total de R$ (52/52); a integração acrescenta a numeração 1/2/3 e a marca "100%" | só visual |
| Capacidade | 0 R$ em ambas; marcas "100%" do redesign | só visual |
| Produtos | R$ 68 → 64: a main repetia, no texto, custo e margem de rotas (`· custo R$ 0,06 · margem 153%`). A integração mostra também as etapas da rota (peças por etapa). Nenhum número de custo, preço ou margem muda. | só visual |

### 4.2 Matriz de perfis (main sem redesign × integração)

- **Acesso** (permitido/negado): idêntico nas 30 combinações.
- **Admin e Financeiro:** os mesmos valores em R$ em Início, Capacidade, Previsão e Visão geral. Em Produtos, R$ 69 → 65, pela mesma duplicação de texto da main → **só visual**.
- **Só Previsão** (tela Previsão): R$ 52 → 48 e "R$ 0,00" 4 → 0 (Meta de faturamento vira aviso) → **V15**.
- **Só Produtos** (tela Produtos): R$ 68 → 20 e "R$ 0,00" 26 → 0; "100%" de margem 0 na integração → **V15** (custo e margem sem Financeiro).
- **Só Capacidade, operador e só Produtos fora de Produtos:** 0 R$ nos dois lados.
- **Nenhum R$ 0,00 e nenhuma margem 100%** para perfis sem Financeiro na integração.

## 5. Riscos e pendências

1. **Sobrecarga a 100% por float (arredondamento #34):**
   - a Capacidade marca Etiquetar como sobrecarregada com "34.9h de 34.9h · 100%";
   - é comportamento da main, que mostra o mesmo; não foi alterado, porque é motor;
   - recomenda-se uma tolerância (epsilon) em tarefa separada, no motor e com autorização;
   - o teste e2e-capacidade de sobrecarga tem expectativa anterior ao #34.
2. **Perfil "só Previsão":** perde a Meta de faturamento (vira aviso). Isso segue a V15, mas é mudança de apresentação perceptível para esse perfil.
3. **Referências e2e:** as 4 refs da suíte antiga, o teste "perfil só Produtos", os 2 casos de Previsão e a sobrecarga precisam ser regravadas por decisão humana ao publicar. Não foram regravadas.
4. **`arquivo.test.ts`:** o teste de texto-fonte foi ajustado à navegação por `mapa.ts` (commit `458c3a1` da navegação). As 4 falhas da linha de base nesse arquivo (caminho Windows) continuam.
5. **Lint:** 1 erro preexistente em `VisaoGeralPage.tsx:95`, que já existe na main.
6. **`sec/v15-ajustes` não mesclada:** ao mesclá-la, aplicar a seção 3 (3 linhas) e revisar `pdf.ts` e `StatusProgramacao`. Na Capacidade, se `podeVerCustoEMargem` vier de `@/lib/permissoes`, o mock do teste protegido `paginaRotasAlternativas.test.tsx` (que só expõe `temPermissao`) precisa ganhar a função, ou a condição deve ser escrita com `temPermissao` — senão 2 testes caem.
7. **Harness:** as suítes e2e-* agora aceitam variáveis de ambiente; os valores padrão não mudaram.

## 6. Reprodução

Scripts em `e2e/integracao/` (fase0):

- `criar-banco.sh modelo` e `criar-banco.sh suite <dados|->`: só operam em bancos `sittech_e2e_integ%` (trava);
- `subir-postgrest.sh`: porta 54333, IP do WSL, pid em `~/pg-isolado-fase0/postgrest-integ.pid`;
- `perfis-integracao.sql`: 5 perfis sintéticos;
- `copiar-suite-antiga.mjs`: cópia parametrizada da suíte antiga;
- `perfis.e2e.ts` + `perfis.config.ts`, `comparar-perfis.py <pasta-main> <pasta-integ>`.

Passos:

1. Subir o gateway: `GW_PORTA=54323 PGRST_PORTA=54333 PGRST_HOST=<ip-wsl> node e2e/ambiente/gateway.mjs`.
2. Subir o Next: `next dev -p 3101` no worktree, com `.env.development.local` apontando para o gateway.
3. Rodar cada suíte com `E2E_BASE=http://127.0.0.1:3101 E2E_GATEWAY=http://127.0.0.1:54323 E2E_DB=sittech_e2e_integ E2E_PASTA_REF=<refs>` e `--update-snapshots=none`.

Os bancos `sittech_e2e_integ` e `sittech_e2e_integ_modelo` continuam no Postgres local do WSL (somente dados sintéticos) para repetir a validação. Para apagá-los: `dropdb`.
