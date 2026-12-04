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

**Registro (#34):** Etiquetar aparecia com sobrecarga a "34,9 h de 34,9 h · 100%" e "+0% acima da capacidade · 0,0 h a mais". A causa exata e a mudança de 04/12 (explicação na tela, critério do motor intacto) estão no §9.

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

1. **#34:** "34,9 h de 34,9 h · 100%" com o selo de Sobrecarga. Desde 04/12 a tela explica: "No limite: menos de 1 s acima da capacidade. Arredondado, aparece como 100%." A causa está no §9. A tolerância no motor continua proposta, sem implementar (§9.4).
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

## 9. "100% com Sobrecarga e 0,0 h a mais" (04/12/2026)

Pedido aprovado pelo usuário. Só DEV isolado; sem push, merge ou deploy.

| Item | Valor |
|---|---|
| Branch | `feat/precision-ui-capacidade-refino` (worktree `.worktrees/ref-capacidade`), sobre `775d104` |
| Commits | `1056cf5` (tela: `apresentacao.ts`, `CapacidadePorOperacao.tsx`, `capacidade.css` e 2 testes unitários) · `eeed609` (e2e: `depois-refino.e2e.ts`) |
| Capturas | `C:\dev\Sittech-Fase7\capacidade\` (3) |

### 9.1 Investigação: os números exatos

**Fonte 1: a tela.** Valores brutos lidos do React em `next dev`, sem alterar código. A sonda está em `C:\dev\Sittech-Fase7\_ambiente\sonda-capacidade.cjs` e lê as props de `CapacidadePorOperacao`. Semana 21/12, banco `sittech_e2e_capref`:

| Operação | `total` (h) | `usado` (h) | `restante` (h) | `usado/total×100` |
|---|---|---|---|---|
| Etiquetar | 34.866666666666667 | 34.866666666666667 | **−1.7763568394002505e-15** | 100.00000000000000 |
| Rosquear + Parafusar (sobrecarga real) | 34.866666666666667 | 58.111111111111114 | −23.244444444444447 | 166.66666666666669 |

- `restante` = **−2⁻⁴⁹ h** (≈ −6,4 × 10⁻¹² s).
- Em ponto flutuante, `usado === total` e o percentual é **exatamente 100**.
- Mesmo assim, `restante < 0`.

**Fonte 2: o motor real.** A cadeia foi reproduzida com o motor real (`calcularAlocacaoSemanal`, `tempoPorPecaEtapa`, `pecasInteiras` e `periodos.ts`), num teste temporário apagado depois. A cópia está em `_ambiente\sonda-motor-etiquetar.test.ts.txt`.

| Passo | Valor |
|---|---|
| Durações dos períodos (h) | 1.6000000000000001 · 1.6000000000000001 · 1.5166666666666666 · 1.3333333333333333 × 3 |
| Horas por dia | 8.7166666666666668 |
| Horas por máquina na semana (4 dias) | 34.866666666666667 (só a Etiquetadora 15; a 16 está indisponível) |
| `t` (h por peça, meta 2.000 por período) | 0.00072638888888888894 |
| Capacidade em peças | 34.866…/t = **48000.000000000000** |
| Etiqueta A (40.000 pç) consome | 29.055555555555557 h, e sobram **5.8111111111111100** h |
| Etiqueta B: sobra/t | **7999.9999999999982** peças |
| `Math.floor` puro (antes do #34) | 7.999 peças, e sobrariam +0,000726 h |
| `pecasInteiras` (#34, tolerância 1e-9) | **8.000** peças |
| 8.000 × t | **5.8111111111111118** h, 1 ulp acima da sobra 5.8111111111111100 |
| Sobra final | 5.8111111111111100 − 5.8111111111111118 = **−1.7763568394002505e-15** h |
| Resultado do motor | A 40.000 · B 8.000 (déficit 12.000) · C 0, igual à tela |

### 9.2 Causa exata

1. **Na matemática exata não há sobrecarga.** A capacidade é de 48.000 peças e a alocação é de 40.000 + 8.000 = 48.000 peças: uso de exatamente 100%, com excesso zero.
2. **Ruído de ponto flutuante.** Ao subtrair o consumo da Etiqueta A, a sobra fica um pouco abaixo do valor exato. Dividida por `t`, a sobra dá 7999,9999999999982 peças.
3. **O arredondamento do #34 funciona como previsto.** `pecasInteiras` reconhece essa diferença de 1,8 × 10⁻¹² peça como erro de representação e devolve 8.000. É a decisão de 02/12, que evita perder 1 peça.
4. **O consumo passa a sobra em 1 ulp.** O consumo 8.000 × `t` é recalculado sem a mesma tolerância. Ele passa a sobra em 2⁻⁴⁹ h, e `restante` fica negativo.
5. **O critério de sobrecarga não tem tolerância.** O critério é `restante < 0` (`emSobrecarga`, a mesma condição da tela antiga). O resíduo é negativo, então a operação é marcada como sobrecarga.
6. **O arredondamento de apresentação esconde o resíduo.** `toFixed(1)` mostra "0,0 h" e `toFixed(0)` mostra "100%". A régua mostra 100% sem hachura, porque o percentual é exatamente 100. O aria-label não diz "acima de 100%".

Conclusão: o excesso real é **só ruído de ponto flutuante**, mais de 10 ordens de grandeza abaixo de qualquer unidade exibível (1 s = 2,8 × 10⁻⁴ h).

### 9.3 O que mudou na tela (só apresentação; critério do motor intacto)

Não mudaram:
- `emSobrecarga` (`restante < 0`);
- `calculations.ts` e `pecasInteiras`;
- `CapacidadeSemanalPage.tsx` (protegido);
- o selo "Sobrecarga" e o `data-sobrecarga`.

| Situação | Antes | Agora |
|---|---|---|
| Excesso ≥ 0,05 h (sobrecarga real) | "+67% acima da capacidade · 23,2 h a mais" | igual |
| Excesso < 0,05 h (o que "0,0 h" não mostra) | "+0% acima da capacidade · 0,0 h a mais" | "**No limite: menos de 1 s acima da capacidade. Arredondado, aparece como 100%.**" |
| Aviso do topo | "Etiquetar, Rosquear + Parafusar precisam de mais horas…" | "Etiquetar **(no limite)**, Rosquear + Parafusar precisam de mais horas…" |

- **Precisão adaptável do excesso pequeno** (`horasExcessoFinas`): "0,04 h" (de 18 s a 0,05 h), "12 s" (de 1 s a 18 s) ou "menos de 1 s".
- **Cor da explicação:** tinta secundária (`ink-2`, contraste AA medido no e2e nos dois temas), não vermelho, porque não há horas a recuperar.
- **Resultado:** a tela não mostra mais "100%" + "Sobrecarga" + "0,0 h" sem explicar.
- A indicação da sobreposição "Com déficit" × "Fora da alocação" continua (§2, testada).

### 9.4 Proposta, não implementada: tolerância no motor (tarefa separada)

- **Opção A, no critério:** `emSobrecarga = restante < −ε`, com ε da ordem de 1e-9 h, o mesmo espírito do `TOLERANCIA_PECAS`.
- **Opção B, na origem:** limitar o consumo à sobra quando a diferença for menor que ε. Na prática: `capacidadeRestante = max(0, restante)` se `restante > −ε`.

A opção B corrige também o `usado` (que já sai igual ao `total` neste caso) e o `horasParcial`.

As duas opções mudam o critério ou o motor, que são protegidos. Por isso precisam de:
- autorização;
- testes golden;
- revisão da regra "acima de 100% é sobrecarga".

Com qualquer uma delas, a linha "No limite" simplesmente deixa de aparecer nesse caso.

### 9.5 Testes (resultados reais, 04/12)

**Ambiente:**
- Banco `sittech_e2e_capref`, recriado antes da suíte.
- PostgREST 54334.
- Gateway 54324.
- Next 3102 com `next build` + `next start`.

| Verificação | Resultado |
|---|---|
| `e2e-capacidade` completo (`depois-refino.e2e.ts`, `E2E_REFINO=1`, referência `integracao-988cc99`) | **19/19** no build de produção. São os 18 anteriores com a expectativa do Etiquetar atualizada, mais 1 novo |
| ↳ mesmo conteúdo | 4 perfis × 4 semanas, modo privado e aria das réguas idênticos à integração |
| ↳ teclado e toque | Interruptores por Tab/Espaço/Enter e toque a 390 px gravam e persistem |
| ↳ novo: "100% no limite" | Testado em 1920 claro, 1366 escuro, 768 e 390:<br>• selo e `data-sobrecarga` mantidos;<br>• explicação visível com contraste ≥ 4,5:1;<br>• aviso "(no limite)";<br>• Rosquear + Parafusar continua "+67% · 23,2 h";<br>• "0,0 h a mais" não aparece em lugar nenhum;<br>• nota déficit × fora presente;<br>• sem rolagem lateral |
| vitest `apresentacaoPtBR.test.ts` + `reguaSobrecarga.test.tsx` | Expectativa do caso ínfimo trocada para os valores brutos reais (−2⁻⁴⁹ h, "menos de 1 s"). Novos casos: limiares de precisão, critério `restante < 0` intacto e aviso "(no limite)" |
| vitest pertinente (`capacidade` com `paginaRotasAlternativas.test.tsx` 2/2, `produtos`, `produto-canonico`, `components/precision`) | **30 arquivos, 438 ok + 1 pulado** (o `runIf` da fixture HTML, como antes) |
| `tsc --noEmit` | 0 erros |
| eslint (`src/features/capacidade`, `e2e-capacidade`) | 0 erros; 1 aviso pré-existente (exhaustive-deps de `prioridadeAlocacao`) |
| `next build` (`.next` limpo) | ok, 43 páginas, `/capacidade` estática |
| Hashes protegidos (769, `775d104` × trabalho) | **769 iguais, 0 diferentes** |

Nenhuma referência foi regravada. Os golden de motores não foram rodados de novo, porque não houve mudança em `src/lib`, `calculations.ts` nem `CapacidadeSemanalPage.tsx` (diff vazio contra `775d104`).

### 9.6 Capturas (`C:\dev\Sittech-Fase7\capacidade\`)

1. `01-capacidade-100pct-no-limite-1920-claro.png`: aviso "(no limite)" e a linha explicativa do Etiquetar ao lado da sobrecarga real.
2. `02-capacidade-100pct-no-limite-1366-escuro.png`
3. `03-capacidade-100pct-no-limite-smartphone-390-claro.png`

**Ambiente:**
- Scripts em `C:\dev\Sittech-Fase7\_ambiente\`: `banco-capref.sh`, `pgrst.sh`, `pw-capacidade.ps1`, `olhar-capacidade.cjs` e as sondas.
- Processos (Next 3102, gateway 54324 e PostgREST 54334) desligados.
- O `.env.development.local` criado no worktree para o teste foi apagado.

### 9.7 Riscos

1. **O selo "Sobrecarga" continua** no caso "no limite", porque o critério do motor não mudou. A explicação torna a leitura correta, mas a correção definitiva é a tolerância do §9.4.
2. **Limiar 0,05 h:** é de apresentação, igual ao que `toFixed(1)` arredonda para "0,0". Uma sobrecarga real menor que 3 min também aparece como "No limite: … acima da capacidade". O texto continua dizendo que passou da capacidade.
3. **Escala da régua a 1366 (preexistente, do refino de 03/12):** os rótulos "100%" e "125%" ficam muito próximos. Não foi alterado nesta rodada.
