# V15: parte de TELA (preço de venda só para quem pode ver)

Data: 02/12/2026.
- Branch **local** `feat/v15-preco-protegido` (worktree `.worktrees/feat-v15`), commit `46594bc`, base = produção atual (`6075079`).
- **Sem push.** Nada aplicado em DEV, Preview ou PROD.
- Validado só no banco LOCAL anonimizado `sittech_e2e`.
- Complementa o `v15.md` (parte de banco).

## 1. O que mudou

| Arquivo | Mudança |
|---|---|
| `src/lib/precoVenda.ts` (novo) | Lê o preço pelas views `produtos_preco_venda` e `previsao_itens_preco_venda`, juntando por id. Faz paginação de 1000 linhas (o `max_rows` do PostgREST). **Compatibilidade:** se a view não existe (`PGRST205`/`42P01`), lê a coluna da tabela como antes. Se a leitura é recusada ou vem vazia, o preço fica oculto. `comPreco()` aplica o preço; sem preço devolve `valorUnitario = 0` mais a marca `precoOculto: true`. `temPrecoOculto()` serve à trava de gravação. |
| `src/hooks/useProdutos.ts` | `valor_unitario` sai do select (carga e recarga). O preço vem da view, lida em paralelo. `criarProduto` não usa mais `RETURNING` do preço: usa o valor digitado, que é o mesmo valor gravado (coluna `numeric` sem escala). |
| `src/hooks/usePrevisoes.ts` | `valor_unitario` sai do embed `previsao_itens(...)`. O preço vem da view, filtrado pelas previsões carregadas. `upsertSemana` **recusa** salvar se algum item enviado tem preço oculto, com a mensagem "Sem permissão para ver o preço de venda: a previsão não foi salva para não alterar os preços gravados." |
| `src/features/intelligence/dataFetchers.ts` | Mesmo caminho, com o cliente do usuário. |
| `ProdutosPage.tsx` | Com preço oculto: a lista mostra "—" e a edição abre com o campo de preço **vazio**. A validação existente impede salvar sem digitar um preço, então o preço não é zerado. |
| `PrevisaoSemanalPage.tsx` | O item criado a partir de um produto com preço oculto herda a marca, e a trava acima vale também para ele. |
| `CoberturaEquipe.tsx` | Não envia `valor_unitario` oculto para `/api/escala/simular-cobertura`. O servidor já usa o preço gravado quando o campo falta. |
| `src/types/domain.ts` | Novo campo opcional `precoOculto?: true` em `Produto` e `PrevisaoItem`. Nenhum motor e nenhum cálculo foi alterado. |
| `src/lib/__tests__/precoVenda.test.ts` | 12 testes: view, view vazia, view ausente com fallback, recusa, paginação, filtro, trava. |

**Por que 0 + marca, e não `null`.** `valorUnitario: number` é consumido por motores da Escala, da Capacidade e de custo/hora (cerca de 100 usos). Tornar o campo nulo mudaria esses módulos. Com 0, as telas mostram o mesmo "sem valor" de hoje, e a marca garante que esse 0 nunca seja gravado.

**Para admin, financeiro, produtos e previsão a tela fica idêntica:** texto das telas igual à referência, conferido abaixo.

## 2. Ordem de implantação

O front novo funciona nos **três** estados do banco. Por isso a ordem DB→front deixa de ser obrigatória, mas continua recomendada:

1. **Banco V15-a**: blocos A–D mais as 3 views, sem revogar a coluna. Migration própria.
2. **Front** (esta branch).
   - Se ele for publicado antes do passo 1, lê a coluna como hoje (fallback testado).
   - Depois do passo 1, passa a ler pelas views sem novo deploy. Não há reload de schema do lado do front.
3. **Banco V15-b**: revogar a coluna (bloco E). **Só depois** do front publicado: com o front antigo, a lista de produtos e a Previsão quebram para todos.

Reversão: `v15-reversao.sql` remove as views e devolve a coluna. O front novo cai no fallback sozinho e continua funcionando.

## 3. Validação

**Estática**
- `npx tsc --noEmit`: 0 erros. Antes é preciso rodar `next typegen`, porque o worktree não tinha `.next` e o tipo `LayoutProps` faltava.
- `eslint` nos arquivos tocados: nenhum erro novo. Os 1 erro e 4 avisos que aparecem são pré-existentes e idênticos aos do `HEAD`.
- `npm run build`: passou, com o env local carregado via `@next/env`, sem exibir valores.
- Vitest (lib, previsão, produtos, intelligence, capacidade, produto-canônico): 960/963.
  - 2 falhas pré-existentes no `HEAD` em `intelligence/evals` (caso 7 e caso 8).
  - 1 teste de reprodutibilidade da Escala que estourou o tempo sob carga e passa isolado (21/21).

**Bateria de interface (`npm run e2e`, front desta branch na porta 3100)**

| Banco | Resultado |
|---|---|
| Proposta 1–3 + **V15 completo** (coluna revogada) | Leitura: 19/20. Fluxos desktop: 15/16. Fluxos tablet: 1/1, mais 3 pulados por desenho ("uma vez basta"). |
| Proposta 1–3 + **V15-a** (views, coluna ainda legível) | **36/36**, mais 3 pulados por desenho. Referências de texto idênticas. |

**As 2 falhas com V15 completo são do harness de teste, não das telas.** O harness lê o banco direto como admin, por colunas que o V15 revoga para todos:
- `telas-leitura` "Produtos": a tela passou (todos os nomes visíveis). Falhou `contar("produtos")`, que faz `select=*` e recebe 42501.
- `fluxos-apontamento` "admin exclui": a exclusão foi gravada. Falhou a conferência seguinte, que filtra `apontamento_producao_historico` por `dados_anteriores` e recebe 42501.
- **Ajuste sugerido no harness:** contar com `select=id` e conferir o histórico como `postgres` ou por RPC.
- Como a falha de Produtos parou o teste antes do snapshot, conferi o texto à parte. Com o V15 completo e o banco recriado, `/produtos` e `/previsao` do admin ficaram **IDÊNTICOS** à referência.
- Também com o banco **sem** as views (produção hoje): `/produtos` e `/previsao` **IDÊNTICOS**, o que prova o fallback.

**Teste próprio (Playwright, V15 completo)**

Com `usuario1@e2e.invalid` (operacional):
- 116 respostas de rede (REST, auth e API do app) em Início, Produção Real, Realizados e Ocorrências, mais um lançamento. **Nenhuma** traz chave de preço com valor; 0 respostas 42501; 0 erros HTTP.
- A view `produtos_preco_venda` foi consultada pelo app e devolveu `[]`.
- Sondas diretas na API: `produtos?select=valor_unitario`, `select=*` e `previsao_itens?select=valor_unitario` devolvem 403. As views devolvem 200 sem linhas.
- **O apontamento funciona:** retroativo 01/12 M2, 1 linha nova. O preço congelado gravado é igual ao preço do produto: o servidor continua gravando o preço, só não o devolve.

Com admin:
- Produtos mostra o preço dos 16/16 produtos ativos.
- A edição abre com o preço preenchido. Salvar sem mudar preserva o preço no banco, e a lista continua mostrando o preço depois de salvar.
- A Previsão mostra o R$ dos 6/6 itens da semana.
- Salvar um item sem mudança preserva a semana inteira (md5 igual de tipo, produto, preço e quantidade).
- 0 erros HTTP.

Encerramento: `next dev` da porta 3100 parado e banco `sittech_e2e` recriado limpo.

## 4. Pendências e riscos

1. **Perfis sem preço que abrem telas com R$** (só-capacidade, só-custo/hora, `producao_real_historico` sem financeiro; 0 contas reais hoje): veem R$ 0,00 ou margem calculada com preço 0, em vez de uma coluna oculta. Nada é gravado.
   - Ocultar as colunas exige mexer nessas telas: fora do escopo mínimo.
   - Para quem não pode ver preço, a Escala calculada no navegador (Capacidade e Previsão) usa preço 0 na ordem por valor. A Escala oficial roda no servidor (service_role) e não é afetada.
2. **`/api/escala/simular-cobertura`** roda como service_role e aceita também `escala_producao` sem `previsao`. Conferir se o resultado devolve R$ a esse perfil. Não verificado.
3. **Intelligence:** quem não pode ver preço recebe produtos com preço 0. A ferramenta não sabe que o preço está oculto. Sugestão: informar isso no contexto da ferramenta.
4. A Previsão recusa salvar para um perfil que grava a previsão mas não vê o preço dos itens. Pela regra do v15.md, `previsao_itens_preco_venda` exige `financeiro` ou `previsao`, e salvar exige `previsao`; logo, hoje não há esse caso.
5. **Não verificado:** PostgREST/Supabase real (DEV, Preview, PROD), tablet nas telas de Produtos e Previsão, e o PDF da Previsão com perfil sem preço.
6. Arquivos locais não versionados em `.worktrees/feat-v15/.local-v15/`: cópias de SQL com a trava ajustada, V15-a sem o bloco E, scripts de verificação e logs.

## 5. Ajustes 02/12 (decisão do usuário: ocultar, nunca "R$ 0,00")

Branch local `feat/v15-preco-protegido`, commits `ecd8f2c` (telas) e `b7fddce` (simular-cobertura). Harness: `chore/precision-ui-fase0`, commit `5ec3b74`. **Sem push.** Nada em DEV, Preview ou PROD.

**Regra.** Quem não pode ver o preço (fora de admin, `financeiro`, `produtos`, `previsao` — `podeVerPrecoVenda()` em `src/lib/precoVenda.ts`, igual a `pode_ver_preco_venda()`) não vê coluna, total, card nem detalhe derivado do preço. No lugar, quando útil, o aviso discreto "Valores financeiros ocultos para o seu perfil" (`src/components/shared/AvisoPrecoOculto.tsx`, só tokens existentes). O 0 interno + `precoOculto` continua indo para os motores: nenhum cálculo mudou.

| Tela | Sem autorização de preço |
|---|---|
| Início | painel financeiro trocado pelo aviso + "Funcionários ativos" e "Produtos cadastrados" (era tudo "R$ 0,00") |
| Capacidade | coluna Lucro/hora vazia (mesma grade, inclusive no celular) + aviso |
| Indicadores > Economia | sai Receita/peça, Margem/peça, Margem %, Margem total, Margem/hora + aviso; custo continua |
| Paradas | saem "Valor de produção não realizada" e "Impacto econômico estimado" (cards, coluna do detalhado e detalhe aberto); custo ocioso continua |
| Desvios | some o desvio "margem deteriorou" (principal e efeito) |
| Funcionários (detalhe) | some a linha "Margem de processamento" |
| Produtos / Previsão | item com `precoOculto` mostra "—" em margem, lucro/hora e no seletor (essas telas exigem `produtos`/`previsao`, que veem o preço; é só proteção) |
| Intelligence | conferido: nenhuma ferramenta devolve R$ derivado do preço a quem não pode ver; a de margem (`getEconomicSummary`) exige `financeiro`. Sem mudança |

**`/api/escala/simular-cobertura`: EXPUNHA.** A rota aceita `escala_producao` sem `previsao` e devolvia `valorEmRisco` (atingibilidade) e `valorPotencial` (sugestão). Agora a resposta, para quem não pode ver preço, sai sem `valorUnitario`, `valorPotencial`, `valorEmRisco`, `valorMarginal` (`semValoresDeVenda`). O cálculo não muda. As telas da Previsão deixam de formatar esses campos se vierem ausentes.

**Harness (`e2e/`).** `contar()` usa `select=id` em `produtos`, `previsao_itens`, `apontamentos_producao`. O teste "admin exclui" confere o histórico sem ler `dados_anteriores`: o histórico ligado ao apontamento é desligado e preservado, e surge a linha da exclusão gravada pelo admin depois do clique. `GATEWAY` aceita `E2E_GATEWAY` (outro gateway local).

### Validação (banco próprio `sittech_e2e_v15` = cópia do `sittech_e2e` + proposta 1–3 + V15 completo; PostgREST 54332, gateway 54322, app 3103; tudo derrubado e o banco apagado no fim)

- Perfis sintéticos criados só nesse banco: só-`escala_producao`, só-`capacidade`, `producao_real_historico`+apontamento.
- **Admin: texto idêntico antes × depois** em 15 rotas e nas abas internas (Indicadores > Economia, Paradas resumo/detalhado/detalhe aberto, Desvios, Funcionários, Capacidade da semana 02/11 com a tabela de alocação).
- **usuario1 e semperm:** nenhuma tela com "R$ 0,00" nem coluna financeira (semperm no Início vê o aviso); 406 e 392 respostas de rede, nenhuma com chave de preço.
- Só-capacidade e só-escala: Início sem "R$ 0,00" (antes: 8), com o aviso. Capacidade (02/11): sem Lucro/hora, com aviso.
- Histórico sem financeiro: Economia sem receita/margem, Paradas sem valor não realizado/impacto, Desvios sem margem.
- Simular cobertura (semanas 26/10 e 02/11, as que não estão em produto único): admin recebe `valorEmRisco`/`valorPotencial`; só-escala recebe **nenhuma** chave de valor e o resto da resposta é **igual** ao do admin. semperm e usuario1: 403.
- Harness conferido contra esse banco: `contar(produtos)=20` (= nomes); a forma antiga dá 403; a exclusão pela RPC deixa 1 linha nova e preserva 1 de 1 anterior.
- `tsc` 0 erros; `eslint` nos 19 arquivos: os mesmos 9 erros/8 avisos de antes (nenhum novo); `next build` ok; Vitest dos módulos tocados 444/447 — as 3 falhas (funcionários caso 3 e 7, desvios caso 13) são **pré-existentes**: falham igual no código anterior.

### Pendências
1. `obter_indicadores_producao` ainda devolve `produto_valor_unitario` a quem tem `producao_real_historico` sem financeiro (resíduo R04 do banco; a tela já esconde). Precisa da máscara no banco.
2. Para quem não vê preço, a **ordem** "maior lucro/hora" da Capacidade e a prioridade por valor no navegador usam preço 0 (cálculo não alterado, como pedido). Não mostra R$, mas a ordem difere da do admin.
3. Perfis com `previsao`/`produtos` sem `financeiro` continuam vendo no Início custos/faturamento como "R$ 0,00" quando a RLS de custos os bloqueia — é autorização de financeiro, não de preço; fora deste ajuste.
4. Não verificado: tablet/celular nessas telas, PDF da Previsão, Supabase real.

## 6. Pendências finais 03/12

Branch local `feat/v15-preco-protegido` (worktree `.worktrees/feat-v15`), commits novos acima de `b7fddce`. SQL e testes neste worktree (`chore/precision-ui-fase0`). **Sem push.** Nada em DEV, Preview ou PROD.

### 6.1 `obter_indicadores_producao` (bloco F de `v15-proposta.sql`)

- **Antes:** devolvia `produto_valor_unitario` (preço congelado) a qualquer perfil com `producao_real_historico`, mesmo sem `financeiro`.
- **Mudança:** mesmo padrão dos blocos B–D. O corpo original vira `obter_indicadores_producao__nucleo` (byte a byte igual, sem EXECUTE para o navegador). Um invólucro DEFINER com o mesmo nome, assinatura e padrões devolve as mesmas linhas, trocando só `produto_valor_unitario` por NULL para quem não pode ver preço (`pode_ver_preco_venda()`: admin, `financeiro`, `produtos`, `previsao`). Reversão no `v15-reversao.sql`.
- **Custos NÃO mudam (decisão).** `custo_hora_operacao_vigente`, `custo_operacional_periodo_vigente` e `custo_unitario_referencia_periodo_vigente` não derivam do preço. Restringi-los a `financeiro` reduziria o acesso de quem tem histórico (a tela Economia e Paradas mostram custo para esse perfil). Isso é o risco **R2**, decisão de negócio à parte. **Aprovação pendente se quiserem incluir.**
- `obter_paradas_producao.valor_atribuido_operacao` já sai NULL para esse perfil (herda o bloco D); conferido.
- **Tela:** o hook já mapeia NULL como `null` (nunca 0). O motor devolve receita/margem `null` e o custo igual (teste novo em `economico.test.ts`). A aba Economia já escondia as colunas com o aviso para quem não vê preço.

### 6.2 Ordenação por lucro/hora (Capacidade)

- Para quem não pode ver preço, a alocação **não** prioriza mais por lucro/hora (era calculada com preço 0 = na prática "menor custo primeiro"; com o preço real revelaria a rentabilidade relativa).
- Usa `prioridadeNeutra` (`src/features/capacidade/calculations.ts`): mesma prioridade para todos, o sort estável mantém a **ordem dos itens da previsão**. Rótulos trocados por "na ordem da previsão"; a frase "quem dá mais lucro por hora" some.
- **Quem vê preço: sem mudança** (ordem e textos idênticos). Mudança de comportamento só para perfis sem preço com `capacidade` (0 contas reais hoje). As quantidades alocadas para esses perfis passam a seguir a ordem da previsão. **Precisa de aprovação.**
- Outras ordenações por lucro/hora (Produtos, Previsão, observações de setup) exigem `produtos`/`previsao`, que veem o preço: sem mudança.

### 6.3 Reverificação de APIs e funções

- `/api/escala/simular-cobertura`: resposta do só-escala = resposta do admin sem as chaves de valor (semanas 26/10 e 02/11). A lista de chaves removidas ficou mais defensiva: `valorPosto`, `valorGrupo`, `receita`, `margemPorPeca` (hoje não aparecem na resposta; a margem de atingibilidade, que é tolerância, continua). A ordem de `sugestao.porProduto` é por id (neutra).
- **Resíduo (não corrigido):** a sugestão de adicional e a Escala oficial usam o preço real no cálculo. Quem só vê as quantidades pode, em tese, inferir qual produto "ganhou" a capacidade. Mudar isso mudaria o motor oficial: fora do escopo.
- Demais rotas `src/app/api`: nenhuma outra devolve preço ou valor derivado (`gerar`, `processar`, `wip`, `fechamento/*`, `relatorios/*` devolvem resumos e contagens).
- Funções executáveis por `authenticated`: `calcular_valor_atribuido_operacao` (bloco D), `editar`/`converter`/`registrar_*` (B/C), `obter_paradas_producao`/`obter_trechos_*` (herdam D), `obter_indicadores_producao` (F). `regularizar_*` devolvem jsonb sem preço. `upsert_previsao_semana` e `atualizar_produto_com_roteiro` não devolvem preço.
- **Achado novo (bloco E ampliado, precisa de aprovação):** varredura `07_vias_jsonb_preco.sql` em todas as colunas jsonb legíveis por `authenticated`. Com o V15 de 02/12, o perfil só-`escala_producao` ainda lia o preço em `escala_plano_versoes.entrada` (122 linhas) e `escala_sombra_decisoes.entrada` (82 linhas): é a entrada do motor, com `valorUnitario` dos pools. Nenhuma tela lê essas colunas (só o servidor, como service_role). O bloco E agora tira o SELECT de `escala_plano_versoes.entrada` e `escala_sombra_decisoes.entrada/entradas`; as outras colunas continuam legíveis. Com isso a varredura dá 0.

### 6.4 Preço congelado no apontamento (`08_preco_congelado.test.sql`)

- Lançamento do operador sem e com V15, mesma transação: grava o **mesmo** valor congelado, igual ao preço do produto.
- O perfil `produtos` troca o preço (literal, por id, como a tela faz): **nenhum** apontamento antigo muda (md5 de id + preço congelado de todas as 6.588 linhas).
- O lançamento seguinte congela o preço novo; o anterior mantém o antigo.
- No e2e, os 2 apontamentos gravados pela bateria têm o preço congelado = preço do produto.

### 6.5 Validação

**Banco isolado** (`executar.ps1`): **20/20 aprovados**; banco inalterado antes/depois. Inclui:
- 06 indicadores: 28 asserts. Admin e histórico+financeiro idênticos antes/depois (md5 com ordem); histórico sem financeiro com as mesmas linhas e colunas, só o preço NULL; custos iguais; recusas com a mesma mensagem; núcleo fora do navegador; reversão volta ao de hoje.
- 07 varredura jsonb: 0 vias.
- 08 preço congelado: 10 asserts.
- 04 reversão: catálogo idêntico (agora 8 núcleos e as colunas da Escala).
- Linha de base 01–11 + golden master idêntico.

**Front** (`feat-v15`):
- `tsc` 0 erros. `eslint` nos arquivos tocados: 0 erros; os avisos equivalem aos do HEAD.
- `next build` ok.
- Vitest em lib, capacidade, produção real e previsão: 448/456. As 8 falhas são idênticas no HEAD sem as mudanças (pré-existentes, provavelmente sensíveis à data).

**E2E** (banco descartável `sittech_e2e_v15b` = cópia anonimizada de `sittech_isolado` + etapas 1–3 + V15 completo com F e G; PostgREST 54332; gateway 54322; app 3103):
- Bateria `npm run e2e` (cópia temporária do harness apontada para 3103/54322, sem recriar o `sittech_e2e`): **36/36** + 3 pulados por desenho.
- Verificação própria: **28/28**. Destaques:
  - API real: histórico sem financeiro recebe 0 preços e as demais colunas iguais às do admin; histórico+financeiro = admin (md5).
  - Só-escala recebe 403 em `entrada`, mas lê as demais colunas.
  - Simular-cobertura conferida.
  - Capacidade do só-capacidade sem lucro/hora e sem R$, na ordem exata da previsão; admin mantém os rótulos e a ordem por lucro/hora.
  - Indicadores > Economia: histórico sem financeiro sem receita/margem e com aviso; histórico+financeiro com a tabela igual à do admin.
  - Nenhuma resposta de rede com preço para os perfis sem preço.

**Notas de ambiente:**
- No Windows, a porta 54332 fica na faixa reservada 54332–54431. O PostgREST ficou na 54332 dentro do WSL, ligado ao IP do WSL, com uma ponte local 127.0.0.1:54460.
- O Next 16 bloqueia recursos de dev para a origem 127.0.0.1 se o servidor não for iniciado com `-H 127.0.0.1`.
- No fim, os processos foram parados, o banco apagado e o `.env.development.local` restaurado (mesmo md5).

### 6.6 Pendências e aprovações

1. **Aprovar:** máscara de `obter_indicadores_producao` (F); revogação de `entrada`/`entradas` da Escala (E ampliado); ordem neutra na Capacidade para perfis sem preço.
2. **Decidir (R2):** esconder custos de quem tem histórico sem financeiro (não feito).
3. **Resíduo:** inferência indireta pelas quantidades da Escala/sugestão (motor usa o preço real).
4. Não verificado: Supabase real (DEV/Preview/PROD), tablet/celular nessas telas, PDF da Previsão.

## 7. Atualização 03/12

- Pendência 3 (perfis `previsao`/`produtos` sem `financeiro` vendo custos como R$ 0,00 no Início) resolvida no commit `63aee5f`.
- Compatibilidade com telas reais (app atual/novo × V15-1 × V15-1+V15-4): `v15-publicacao-resultados.md` §4.
