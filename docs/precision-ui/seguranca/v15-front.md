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
