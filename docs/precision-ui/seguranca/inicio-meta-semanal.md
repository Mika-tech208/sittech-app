# Início: "Meta semanal" e "Ponto de equilíbrio" para perfil sem permissão

Data: 03/12/2026. Investigação somente leitura: nenhum código, permissão ou política foi alterado.
Origem: captura `docs/precision-ui/fase3/imagens/18-perfil-semperm-inicio-1366-claro.png`. Nela, o perfil sintético "Sem Permissão E2E" (usuário ativo, 0 permissões) vê **Meta semanal R$ 43.233,80** e **Ponto de equilíbrio / mês R$ 0,00** no Início.
Código analisado: worktree `precision-ui-fase0` (HEAD `b4bdd10` = produção + harness de testes).

## Resumo

| Item | Classificação |
|---|---|
| Meta semanal (R$ 43.233,80) no Início para quem não tem `financeiro` | **Vulnerabilidade comprovada** (exposição de dado comercial; P2, mesma raiz do V15). Não é intencional. |
| Previsto/Realizado da semana no card "Semana atual" (mesma fonte) | **Vulnerabilidade comprovada** (mesma raiz) |
| Ponto de equilíbrio R$ 0,00 (mês e semana) | **Defeito de apresentação**: ausência de autorização mostrada como zero. Não vaza dado, mas engana. |
| Custo/funcionários/custos fixos em "Outros indicadores" como R$ 0,00 | Mesmo defeito de apresentação |
| Card "Meta semanal" da barra lateral (shell) | **Protegido**: só aparece com `financeiro` |

## 1. A meta é intencionalmente pública? Não.

Evidências de que a intenção sempre foi restringir:

- `src/features/legacy/SittechApp.tsx:162-166` (commit `3bb5470`, 02/09/2026, "per-user/module permission system"): comentário diz que o Início "mostra faturamento/lucro/meta — dado de Financeiro" e que quem não tem `financeiro` "nunca deveria ver essa tela".
- Mas a guarda (`SittechApp.tsx:167-173`) só **redireciona** quem tem `producao_real_apontamento`. Um usuário sem nenhuma permissão (ou só com outras chaves, ex. `capacidade`, `escala_producao`) **não é redirecionado** e o Início é renderizado sem nenhuma checagem (`SittechApp.tsx:1136-1265`). É uma lacuna do redirecionamento, não uma decisão.
- `src/components/shell/Sidebar.tsx:315`: o card "Meta semanal" do shell exige `temPermissao(usuarioLogado, "financeiro")`. `src/hooks/useMetaSemanalShell.ts:3-4`: "só aparece para quem tem a permissão Financeiro".
- `docs/precision-ui/permissoes.md:42`: `financeiro` = "... meta semanal (R$)". `permissoes.md:57` registra o Início como "sem guarda na UI; dados financeiros vazios por RLS sem `financeiro`" — premissa **falsa para a meta**, que não vem de tabela financeira (ver item 2).
- `docs/precision-ui/seguranca/relatorio-autorizacao.md:82` (V15, P2): "Preço de venda legível sem chave (`produtos_select` e `previsao_itens` = ativo)" — **não coberto** pelas etapas 1–3 (`:176`). `v15.md:112` já lista o Início (`SittechApp.tsx:874-875`) como consumidor do preço a proteger, e `v15-front.md` §5 (branch local `feat/v15-preco-protegido`, **não publicada**) troca o painel do Início por um aviso para quem não vê preço.

## 2. De onde vem o valor e que autorização deveria protegê-lo

`SittechApp.tsx:872-877`:

```
previstoSemanaHoje  = Σ previsao_itens(tipo='previsto').quantidade × valor_unitario   (semana corrente)
realizadoSemanaHoje = Σ previsao_itens(tipo='realizado').quantidade × valor_unitario
metaSemanalFinal    = previstoSemanaHoje > 0 ? previstoSemanaHoje : faturamentoSemanalNecessario
```

- Com previsão lançada (caso da captura): fonte = `previsoes` + `previsao_itens.valor_unitario` (snapshot do **preço de venda**), lidos por `usePrevisoes` (`src/hooks/usePrevisoes.ts:61-64`, `:146`).
- Sem previsão: `faturamentoSemanalNecessario` = `calcularMetaFaturamento(totalFixo + totalCustoFuncionariosAtivos, margem)` (`SittechApp.tsx:847-851`) → `fixed_costs` + `funcionarios.salario_base` + `funcionario_custos` — já protegidos por RLS (`financeiro`/`custo_hora`/`funcionarios`).
- Ponto de equilíbrio (`SittechApp.tsx:853-855`): `(totalFixo + custo funcionários) / 0,91`, mensal e `/(52/12)` semanal → mesmas tabelas de custo.

Autorização correta: **`financeiro`** (é como a meta está classificada em `permissoes.md:42` e no shell). Como a meta "da previsão" é derivada do preço de venda, o mínimo no banco é a regra do V15 (`pode_ver_preco_venda()` = admin, `financeiro`, `produtos`, `previsao`); na tela, o card do Início deve seguir o shell: `financeiro` (ou admin).

## 3. O valor chega pela rede ao perfil sem permissão? Sim (comprovado no banco local).

Teste em cópia própria `sittech_e2e_inicio` (= `sittech_isolado` + `etapa1.sql`, `etapa2.sql`, `etapa3.sql` aplicados com `psql -1`, todos OK; usuário sintético criado só nela, igual a `e2e/ambiente/perfis-sinteticos.sql`; consultas como `authenticated` com `request.jwt.claim.sub` do sintético; banco **apagado** ao final). Políticas de leitura vigentes (após etapas 1–3, que só mudam escrita):

| Tabela | Política SELECT | Linhas que o sem-permissão lê |
|---|---|---|
| `previsoes` | `previsoes_leitura_ativo` = `is_usuario_ativo()` | **15** (todas as semanas, 24/08 a 30/11) |
| `previsao_itens` | `previsao_itens_leitura_ativo` = ativo | **162**, todas com `valor_unitario > 0` |
| `produtos` | `produtos_select` = ativo | **20**, todas com `valor_unitario > 0` |
| `fixed_costs` | admin/financeiro/custo_hora | 0 |
| `variable_entries`, `faturamentos`, `receitas` | admin/financeiro | 0 |
| `funcionarios` | admin/funcionarios/custo_hora | 0 |
| `funcionario_custos` | admin/funcionarios/custo_hora | 0 |
| `funcionarios_elegibilidade` (id/nome/ativo, intencional) | ativo | 17 |

Soma da semana 30/11 calculada **como o sem-permissão**: **R$ 43.233,80** — idêntica à do admin e à da captura. O mesmo vale para as semanas anteriores (37.603,50; 29.870,60; 41.920,81; ...). Contraprova: um `sub` sem cadastro lê 0 itens.

Conclusão: não é só a tela. Qualquer usuário ativo, mesmo sem permissão, obtém pela API REST o preço de venda unitário de todos os produtos e o faturamento previsto de todas as semanas. Esconder o card resolve a apresentação; a exposição de rede só fecha com o V15 de banco.

## 4. O "R$ 0,00" do ponto de equilíbrio é falta de autorização exibida como zero? Sim.

- `fixed_costs` e `funcionarios` voltam **vazios** pela RLS (0 linhas, sem erro) → `custoTotalMensalAtual = 0` → `0 / 0,91 = 0`.
- `SittechApp.tsx:1174` formata sem guarda (`formatBRL(faturamentoBreakevenMensal)`), diferente de "Custo total" e "Imposto" (`:1164`, `:1169`), que mostram "—" quando não há dado.
- No card "Semana atual" (`:1229-1237`) o ponto de equilíbrio semanal também é R$ 0,00 e, como `realizado ≥ 0`, aparece a mensagem verde **"Essa semana já cobre o ponto de equilíbrio."** — conclusão falsa gerada por dado ausente.
- O front não distingue "sem permissão" de "custo zero": RLS devolve lista vazia, não erro.

## 5. Outras informações econômicas no Início/shell para esse perfil

| Local | O que aparece | Situação |
|---|---|---|
| Início, "Meta semanal" (`:1184-1188`) | R$ 43.233,80 + "da previsão já lançada essa semana" | **Vaza** (preço × quantidade) |
| Início, "Semana atual" → Previsto (`:1222`) | R$ 43.233,80 | **Vaza** |
| Início, "Semana atual" → Realizado (`:1226`) | Σ realizado × preço | **Vaza** (mesma fonte) |
| Início, Ponto de equilíbrio mês/semana (`:1174`, `:1230`) + alerta "já cobre" | R$ 0,00 | Zero enganoso |
| Início, Outros indicadores: Custo total funcionários, Custo/hora empresa, Custos fixos ativos (`:1248-1260`) | R$ 0,00 | Zero enganoso |
| Início, Lucro, Faturamento, Imposto, Custo total, Tendência | "—" / "Sem histórico" | OK (RLS bloqueia e a tela trata) |
| Início, Funcionários ativos / Produtos cadastrados | 0 / 20 | Contagens, não econômico |
| Shell: card Meta semanal (`Sidebar.tsx:315`) | não aparece | OK |
| Rede (qualquer tela): `produtos.valor_unitario`, `previsao_itens.valor_unitario` | carregados por `useProdutos`/`usePrevisoes` no Início | **Vaza** (V15) |
| Abas legadas `?aba=custos/faturamento/bi` | sem guarda na UI; dados vazios por RLS | Não verificado visualmente; só zeros esperados |

## 6. Recomendações (não implementadas)

1. **Tela (rápido, sem banco):** no Início, exibir "Meta semanal", "Previsto"/"Realizado" e todo o bloco de ponto de equilíbrio/custos **só com admin ou `financeiro`** (mesma regra do `Sidebar.tsx:315`). Para os demais, **ocultar** e mostrar o aviso já criado no V15 (`AvisoPrecoOculto`, "Valores financeiros ocultos para o seu perfil"), nunca "R$ 0,00". Isso também resolve a pendência 3 de `v15-front.md` (perfis `previsao`/`produtos` sem `financeiro` vendo custos como R$ 0,00).
2. **Corrigir o redirecionamento** (`SittechApp.tsx:167-173`): hoje só quem tem `producao_real_apontamento` sai do Início; quem não tem `financeiro` deveria cair numa tela permitida (ou num Início sem painel financeiro), independentemente das outras chaves.
3. **Banco (fecha a rede):** publicar o V15 de banco (`supabase/tests/seguranca/v15/v15-proposta.sql`) junto com o front `feat/v15-preco-protegido`, para que `valor_unitario` de `produtos` e `previsao_itens` só seja legível por admin/`financeiro`/`produtos`/`previsao`. Sem isso, item 1 é só cosmético.
4. **Nunca zerar por ausência:** onde o valor depende de tabela bloqueada pela RLS, tratar "sem acesso" como estado próprio ("—" ou aviso), e não calcular conclusões (como "já cobre o ponto de equilíbrio") com zero.
5. Atualizar `permissoes.md:57`: o Início **não** tem os dados financeiros todos vazios por RLS; a meta e o previsto vêm da previsão, legível por qualquer ativo.

## Reprodução

Script de sonda usado (cópia descartável, trava por nome do banco): criar `sittech_e2e_inicio` a partir de `sittech_isolado`, aplicar etapas 1–3, inserir o sintético de `perfis-sinteticos.sql`, `set local role authenticated; set_config('request.jwt.claim.sub', '<auth id do sintético>', true)` e somar `quantidade*valor_unitario` de `previsao_itens` da semana corrente. Observação: o `auth.uid()` do banco local lê `request.jwt.claim.sub` (não `request.jwt.claims`).

## Resolução (03/12, branch `feat/v15-preco-protegido` commit `63aee5f`; não publicado)

- Recomendações 1 e 4 implementadas: painel financeiro do Início só para admin ou `financeiro` (`podeVerPainelFinanceiro`); os demais veem o aviso "Valores financeiros ocultos para o seu perfil." e só contagens, sem "R$ 0,00" e sem "já cobre o ponto de equilíbrio".
- Rede: sem `financeiro`, `useProdutos`/`usePrevisoes` não leem preço (nem pela coluna); meta/previsto/realizado não chegam ao navegador.
- Recomendação 2: redirecionamento mantido como está (não ampliar/reduzir rotas sem aprovação); o Início sem painel financeiro atende quem não tem Financeiro.
- Recomendação 3: V15-1/V15-4 preparadas (runbook). Validação: `v15-publicacao-resultados.md` §2 e §4.
