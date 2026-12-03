# Fase 5b: refino da Capacidade semanal (Precision UI)

Data: 03/12/2026. Tudo em DEV isolado (Postgres 16 do WSL, banco sintético). Nada publicado: sem push, merge ou deploy, nada em PROD.

| Item | Valor |
|---|---|
| Branch | `feat/precision-ui-capacidade-refino` (local, sem upstream), worktree `.worktrees/ref-capacidade` |
| Base | `feat/precision-ui-integracao` `988cc99` (main com V15 + redesign) |
| Commits | `a970a73` harness de testes · `a4f3f84` refino da tela · `775d104` teste da régua e captura da fixture |
| Capturas | `C:\dev\Sittech-Fase5b\capacidade\` (75 arquivos: `antes-*`, `depois-*`, `lado-a-lado\*`) |

## 1. O que mudou (só apresentação)

| Ajuste aprovado | Como ficou |
|---|---|
| Altura do painel superior | Leitura em 13 px / entrelinha 1,45, ícones de 18 px, coluna mais larga (1,35 : 1). Altura do topo a 1920: **210 → 184 px**; a 1366: ~314 → ~271 px. |
| Densidade da "Leitura da semana" | Corpo em `ink-2` com nomes e números em negrito `ink`; espaçamento entre frases 5 px. Textos idênticos (só pontuação dos números). |
| Alinhamento dos 4 indicadores | Os 4 numa linha (≥ 1500 px e no tablet); 2 × 2 entre 1024 e 1499 e no celular. Rótulo com 2 linhas reservadas: os numerais ficam na mesma linha de base. Cada número ganhou uma linha de apoio curta. |
| Formatação pt-BR | Milhar com ponto, decimal com vírgula, horas com espaço ("34,9 h", "628 h", "40.000", "Déficit 12.000", "R$ 1.234"). Ver seção 4. |
| Cabeçalhos da tabela | Caixa-alta pequena com filete inferior; unidade no cabeçalho ("Previsto (pç)", "Alocado (pç)"); "Situação" alinhada à esquerda em coluna própria. No celular, os rótulos da lista usam os mesmos nomes. |
| Contraste e organização das máquinas | Nome da operação em caixa-alta `ink-2` com filete (antes `ink-3` sem filete). Máquina indisponível: nome em `ink-2` riscado (antes `ink-3`), estado em âmbar; Parada em vermelho. Controles, textos, "Só esta semana" e cadastro permanente intactos. |
| Responsividade | Réguas em colunas fixas em todos os pontos de quebra; no tablet o selo desce para a 2ª linha sem encurtar a régua; no celular aparece "100%" sob cada régua; sem rolagem horizontal a 390 px (testado). |
| Consistência das réguas | Mesma largura e marca de 100% na mesma vertical em todas as linhas (antes, no tablet, a régua com selo ficava mais curta). Escala "0 · 100% · 125%" sobre as réguas. |

Arquivos: `CapacidadeSemanalPage.tsx` (2 linhas: import e `fixoBR` no lucro/hora), `apresentacao.ts` (funções pt-BR e excesso), `capacidade.css`, `components/AlocacaoPorProduto.tsx`, `CapacidadePorOperacao.tsx`, `LeituraDaSemana.tsx`; testes novos `__tests__/apresentacaoPtBR.test.ts` e `__tests__/reguaSobrecarga.test.tsx`.

Não mudaram: `calculations.ts`, `selectors.ts`, `types.ts`, `diasEEquipe.ts`, hooks, consultas, permissões, ordenação, arredondamento (#34), critérios. `git diff 988cc99 HEAD -- src/lib src/hooks supabase` = 0 arquivos. Dos 769 arquivos do manifesto de motores protegidos, só `CapacidadeSemanalPage.tsx` (misto) mudou: `5d47573f848ea46c…` → `716cc3b0f0cd11a1…` (blob do git), apenas as 2 linhas acima.

V15 preservada: sem Financeiro a coluna Lucro/hora continua ausente, sem preço a ordem é "na ordem da previsão" e não há texto de rentabilidade; `verMargem` (ponto de encaixe) continua com `temPermissao(…, "financeiro")`, sem `podeVerPainelFinanceiro`.

## 2. "Com déficit" × "Fora da alocação": podem se sobrepor? Sim.

Lido no código, sem alterar critérios:

- **Com déficit** = `resumo.comDeficit` (`calculations.ts:569`): `!semFluxo && !semProduto && deficit > 0`. Produto cadastrado, com fluxo, que ficou faltando peça, **parcial ou totalmente**.
- **Fora da alocação** = página (`CapacidadeSemanalPage.tsx`, `capForaDaAlocacaoCount`): `quantidade > 0 && quantidadeAlocada === 0`. Qualquer item previsto que **não recebeu nenhuma peça**, inclusive **sem fluxo** e **produto excluído**.

Consequência:

| Caso (coluna Situação) | Com déficit | Fora da alocação |
|---|---|---|
| Déficit parcial ("Déficit 12.000") | conta | não conta |
| Com fluxo e 0 peça ("Sem capacidade") | **conta** | **conta** |
| Sem fluxo / produto excluído | não conta | conta |

Na semana 21/12 os dois mostram 2, mas são conjuntos diferentes: Com déficit = Etiqueta B + Etiqueta C; Fora = Etiqueta C + Sem fluxo. A Etiqueta C está nos dois.

Na tela: apoio sob cada número ("faltou peça (parte ou tudo)" e "nenhuma peça alocada") e a nota "Podem se sobrepor: um produto com fluxo e nenhuma peça alocada conta em “Com déficit” e em “Fora da alocação”. Sem fluxo conta só em “Fora”."

Registro: o comentário antigo na página diz que "Fora" é "subconjunto mais severo de comDeficit". Isso não é exato (sem fluxo entra só em "Fora"). Não alterei o comentário porque o arquivo é misto/protegido; fica a correção sugerida.

## 3. Barras acima de 100%

A régua do design system (`CapacityMeter`, `overflow="overload"`) tem **teto visual**: 0–100% em 80% do trilho e o excedente até 125% nos 20% finais; além disso, a ponta "›". Por isso 167%, 200% e 400% têm o mesmo comprimento. O DS não foi alterado. O refino faz a leitura não depender do comprimento:

1. **Marca de 100% sempre visível**: traço da régua + escala "0 · 100% · 125%" no topo do bloco; no celular, "100%" sob cada régua.
2. **Valor real sempre escrito**: "58,1 h de 34,9 h · 167%" (e o `aria-label` da régua continua "167% de 100%, capacidade acima de 100%").
3. **Excesso numérico explícito** em cada operação em sobrecarga: "+67% acima da capacidade · 23,2 h a mais". O "+67%" é o % inteiro exibido menos 100; as horas são `-restante` (o mesmo dado do motor, = usado − total).
4. **Teto explicado** quando alguma operação passa de 125%: "› A régua vai até 125%. A ponta indica que o uso passa disso: vale o número escrito ao lado."
5. Tons e selo continuam os do DS: hachura vermelha = sobrecarga, selo "▲ Sobrecarga", aviso no topo.

**200%+ com dados reais:** a alocação gulosa só deixa sobra negativa quando um produto tem 2+ etapas na mesma máquina, e ela só consome enquanto a sobra é positiva. Na prática, o motor fica **abaixo de 200%**: 167% em 21/12 e 187% na semana de captura 28/12 (3 etapas na mesma máquina). Por isso a evidência de 200%, 250% e 400% usa uma **fixture do componente real** (`reguaSobrecarga.test.tsx` gera o HTML com o código do refino e o CSS real; a captura indica que é fixture).

**Registro (#34, não corrigido):** Etiquetar aparece com sobrecarga a "34,9 h de 34,9 h · 100%". A sobra é negativa ínfima por float, consequência do arredondamento #34 do motor; o mesmo acontece na main e na integração. Agora a tela escreve "+0% acima da capacidade · 0,0 h a mais", que deixa claro que o excesso é desprezível. A régua mostra 100% sem hachura, e o aria-label não diz "acima de 100%" porque o % calculado é exatamente 100. A correção (tolerância no motor) fica para uma tarefa separada, com autorização.

## 4. Formatação: mesmos números, diferenças uma a uma

Cada texto novo vem de `repontuar(textoAntigoDoToFixedOuString)`: o arredondamento é o mesmo `toFixed`/`String` de antes, e só a pontuação muda. Regras (as mesmas que o teste usa para desfazer):

| Regra | Antes → depois | Onde aparece (exemplos reais de 21/12) |
|---|---|---|
| R1 milhar | `40000` → `40.000` | Previsto, Alocado ("8000" → "8.000"), "Déficit 12000" → "Déficit 12.000", "faltando 12000 peças" → "12.000", "10000" → "10.000", lucro/hora ≥ 1.000 ("R$ 1234" → "R$ 1.234"; nos dados todos são < 1.000) |
| R2 decimal | `69.7` → `69,7` | horas da leitura, do uso e do detalhe |
| R3 horas | `69.7h` → `69,7 h` | "Sobrou… Embalar (69.7h)" → "(69,7 h)"; "58.1h de 34.9h · 167%" → "58,1 h de 34,9 h · 167%"; "mais 1 máquina por 23.2h" → "23,2 h"; "69.7h ociosas" → "69,7 h ociosas"; Horas ociosas "628h" → "628 h" |
| sem mudança | — | percentuais inteiros ("167%"), contagens (2), "R$ 656", textos, ordem, tons |

Provas:

- `apresentacaoPtBR.test.ts`: 4.000+ valores (sinal, 0, −0, ,05/,95, milhões) — desfazer a pontuação devolve exatamente o texto do `toFixed`/`String`.
- e2e: o estado de cada semana × perfil é **idêntico** à referência gravada na integração 988cc99, depois de desfazer só R1–R3.

## 5. Testes (resultados reais)

Ambiente: banco `sittech_e2e_capref` = cópia de `sittech_e2e_integ_modelo` + `e2e-capacidade/dados-sinteticos.sql` + `perfil-sem-financeiro.sql` (perfil `capprev`: Capacidade + Previsão, vê preço, sem Financeiro) + `dados-sobrecarga-5b.sql` (semana 28/12, só para captura). Serviços: Next 3103, gateway 54322 (com a correção de CORS), PostgREST 54332. Banco recriado antes de cada execução completa.

| Verificação | Resultado |
|---|---|
| Referência da integração 988cc99 (`ref-integracao.e2e.ts`) | gravada 1× antes do refino: admin, só Capacidade, capprev, financeiro × 4 semanas + modo privado + aria das réguas |
| e2e-capacidade completo (`depois-refino.e2e.ts`) sobre **988cc99** (linha de base) | **17/17** (+1 pulado: elemento novo) |
| e2e-capacidade completo sobre o **refino** | **18/18** |
| ↳ mesmos números: 4 perfis × 4 semanas + modo privado + aria das réguas | 5/5 |
| ↳ V15 por perfil (coluna Lucro/hora: admin e financeiro sim; capprev e só Capacidade não; ordem neutra sem preço; nenhum "lucro/R$" para só Capacidade) | ok |
| ↳ gravação: TEMPORÁRIA por mouse, teclado (Tab/Espaço/Enter) e toque (390 px) — só na semana 14/12, persiste | 3/3 |
| ↳ gravação: PERMANENTE (padrão 5→6→5; só semanas sem dias definidos) | ok |
| ↳ estados: vazio, carregando, erro (custos 500), indisponível (rotas alternativas), Parada aberta, acesso negado | 6/6 |
| ↳ sobrecarga 167% + excesso escrito + escala + legenda; nota déficit × fora | ok |
| vitest pertinente (capacidade, precision, produto-canônico, inclui `paginaRotasAlternativas.test.tsx`) | 30 arquivos, **427/427** |
| vitest completo | **14 falhas / 2.551**: exatamente as 14 pré-existentes da linha de base (arquivo 4, evals 2, desvios 1, funcionarios 2, validacaoPrevisao 4, visaoGeral 1) |
| Golden de motores (cópia temporária de `src/__golden__`, `CI=true`) | 6 arquivos, **74/74**; `.snap` com SHA-256 idênticos; cópia removida |
| `tsc --noEmit` | 0 erros |
| eslint (`src/features/capacidade`, `e2e-capacidade`) | 0 erros; 1 aviso pré-existente (exhaustive-deps de `prioridadeAlocacao`) |
| `next build` (`.next` limpo, variáveis do ambiente local) | ok, 43 páginas, `/capacidade` estática |

Ajustes no harness (só teste, documentados no commit `a970a73`): a comparação desfaz R1–R3; o teste de teclado parte do último interruptor **habilitado** (o de Parada não recebe foco); o teste de mouse espera a tela recarregar antes de comparar; o vazio usa o texto real ("07/12 a 13/12/2026"). O teste antigo `capacidade.e2e.ts` (régua "main sem redesign" e expectativa de Etiquetar não sobrecarregado, anterior ao #34) foi substituído por `depois-refino.e2e.ts`, que tem os mesmos casos contra a referência da integração. **Nenhuma referência foi regravada automaticamente.**

## 6. Capturas (`C:\dev\Sittech-Fase5b\capacidade\`)

Mesma lista antes (988cc99) e depois, com mesmos dados, perfil e semana; pares em `lado-a-lado\`.

- 1920, 1366, tablet 768×1024 e 390 em claro e escuro: `01`–`05`.
- 14/12 suficiente `06`; só Capacidade `07`; sem Financeiro com preço `08`; vazia `09`; indisponível `10`.
- Sobrecarga: `11-sobrecarga-167-*` (21/12) e `11-sobrecarga-187-e-115-*` (28/12), a 1920 e 390, claro e escuro.
- 200%+: `depois-20-fixture-200-250-400-*` (fixture do componente real).
- Topo `12`, máquinas `13`, cadastro permanente `14`, tabela `15`.
- Erro `16`, carregando `17`, acesso negado `18`, foco de teclado `19`.

As 4 melhores:

1. `lado-a-lado\01-1920-claro-21-12.png`
2. `depois-20-fixture-200-250-400-1280-claro.png`
3. `lado-a-lado\11-sobrecarga-187-e-115-1920-claro.png`
4. `lado-a-lado\03-tablet-768x1024-claro-21-12.png`

## 7. Riscos e pendências

1. **#34:** "34,9 h de 34,9 h · 100%" com selo de Sobrecarga e "+0% · 0,0 h a mais". É do motor; a tela só ficou explícita. A correção (epsilon) precisa de tarefa e autorização.
2. **Teto visual de 125%** vem do DS (`HEADROOM_POINTS`). Se o DS mudar, `TETO_REGUA_PCT` em `apresentacao.ts` precisa acompanhar (é geometria, não regra).
3. **Referências de texto** de outras suítes (Fase 0 `telas-leitura`, integração `e2e-capacidade` antigo) vão divergir pela pontuação pt-BR. Para publicar, é preciso regravá-las com aprovação humana.
4. **Comentário inexato** sobre "Fora da alocação" na página (seção 2): correção sugerida, não feita (arquivo misto).
5. A ordem dos testes de gravação depende do banco recém-criado (gravar a semana materializa os dias produtivos; comportamento pré-existente). Por isso o banco é recriado antes de cada execução completa.
6. `e2e/motores/validar-motores.mjs` não rodou: usa o `sittech_e2e` compartilhado. Os motores não mudaram (diff 0 e golden 74/74).

## 8. Ambiente e reprodução

Processos encerrados: Next 3103, gateway 54322, PostgREST 54332. A configuração do PostgREST com o segredo local e o `.env.development.local` do worktree foram removidos. O banco `sittech_e2e_capref` (só dados sintéticos) continua no Postgres do WSL para repetir a validação; para apagá-lo, use `dropdb -h /tmp -p 55432 -U postgres sittech_e2e_capref`.

Para repetir:

1. Recrie o banco: cópia do modelo + os 3 SQL de `e2e-capacidade/`.
2. Suba o PostgREST 54332 e o gateway: `GW_PORTA=54322 PGRST_PORTA=54332 PGRST_HOST=<ip-wsl> node e2e/ambiente/gateway.mjs`.
3. Rode `next dev -p 3103` com o `.env` local apontando para 54322.
4. Rode o Playwright com `-c e2e-capacidade/playwright.config.ts`, nos projetos `login`, `refino` (`E2E_REFINO=1`) e `capturas-refino` (`E2E_PREFIXO=depois`), com `E2E_BASE`, `E2E_GATEWAY` e `E2E_PASTA_REF=e2e-capacidade/referencia/integracao-988cc99` e `--update-snapshots=none`.
