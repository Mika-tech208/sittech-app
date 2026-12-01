# Permissões inconsistentes na UI de Produção Real (diagnóstico, não corrigido)

Data: 01/12/2026 · base `a414a62`. Nada aplicado. Proposta: `docs/precision-ui/defeitos/permissoes-ui.patch` (`git apply --check` aprovado; **não compilado nem testado**, porque aplicar exigiria editar `src/`).

Contagem na cópia isolada de PROD (só leitura): 2 usuários ativos não-admin abrem o resumo do apontamento (têm `producao_real_apontamento` ou `producao_real_apontamentos_realizados`) — **os 2** sem `producao_real_historico` e **1** sem `escala_fechamento`.

---

## (i) "Excluir apontamento" aparece para a Supervisão, mas o banco recusa

| Ponta | Onde | Regra |
|---|---|---|
| UI | `src/features/producao-real/ResumoApontamentoModal.tsx:305` | botão sempre visível no resumo (nenhuma condição) |
| Quem abre o resumo | `ApontamentosRealizadosPage.tsx:180` (página exige `producao_real_apontamentos_realizados`) e `ProducaoRealPainelPage.tsx:365,706` (painel exige `producao_real_apontamento`) | preset Supervisão (`permissoes.ts:93-97`) tem os dois |
| Servidor | `supabase/migrations/20260903160000_excluir_apontamento_producao.sql:90-91` | `is_admin() or has_permissao('producao_real_historico')`, senão "Usuário não tem permissão para excluir apontamentos" |

### Histórico (quem veio primeiro)

1. `5ca6dcb` (03/09) cria **juntos** a RPC e o botão. Nesse commit o modal só abria em `ApontamentosRealizadosPage`, que exigia `producao_real_historico` (linha 176 da época) → UI e banco **coerentes**.
2. `d00a56e` (08/09, migration 31 `20260908180000`) troca o portão da página para a permissão nova `producao_real_apontamentos_realizados` e **registra a inconsistência de propósito**: "excluir_apontamento_producao continua exigindo `producao_real_historico` … quem tiver só a permissão nova consegue ver a lista mas não excluir uma linha (o botão existe na UI, a RPC nega em runtime). Registrado …, não corrigido aqui." (linhas 24-28).
3. `20260917120000_converter_apontamento_permissao_apontamentos_realizados.sql:27-30` reafirma a regra: "excluir_apontamento_producao NÃO muda … Apagar um apontamento é mais sensível que corrigir/converter um … mantém a mesma separação (delete mais restrito que edição)."
4. `8246bc6` (17/09) liga os cards do painel ao mesmo resumo — o botão passa a aparecer também no painel do tablet.
5. Memória do projeto "Pino 'sumiu' (19/11)" registra uma exclusão real de 2.000 peças — exclusão é ação de alto impacto.

### Regra de negócio correta (com evidência)

**Excluir = admin ou `producao_real_historico`.** É decisão explícita e repetida em duas migrations (31 e 20260917120000), com justificativa ("delete mais restrito que edição"). **Não** ampliar o banco; o defeito é só a UI oferecer a ação.

### Menor mudança coerente (proposta)

Prop `podeExcluir` no `ResumoApontamentoModal` (padrão `false`), passada pelas duas páginas com `temPermissao(auth.usuarioLogado, "producao_real_historico")` (que já devolve `true` para admin — o mesmo critério da RPC). O botão só aparece com ela. Nenhuma mudança em banco, rota, regra ou texto.

---

## (ii) "REABRIR PERÍODO" aparece a quem não tem permissão

| Ponta | Onde | Regra |
|---|---|---|
| UI | `ResumoApontamentoModal.tsx:320, 406, 467` → `fechamento/ReabrirPeriodo.tsx:31-39` | aparece sempre que a edição/exclusão volta com `FECHAMENTO_PERIODO_EM_FECHAMENTO` (`ReabrirPeriodo.tsx:8-10`), para qualquer usuário |
| Rota | `src/lib/escala/fechamento/http.ts:65-66` (`acaoReabrir`) com `podeFechar` (linha 16) | `temPermissao(u, "escala_fechamento")` (admin passa), senão 403 "Sem permissão para reabrir o período." |
| Banco | `supabase/migrations/20261113110000_escala_fechamento_reabrir.sql:2, 58-59` | RPC só `service_role`; cabeçalho: "Quem pode: admin ou perfil com `escala_fechamento` (checado na rota…)" |

### Histórico

- Botão, rota e RPC nasceram juntos em `9306779` (04/11): "REABRIR PERÍODO — janela de correção de 60 min em período CONFIRMADO **(admin ou escala_fechamento)**, com motivo e auditoria". A UI nunca filtrou; o critério sempre foi o do servidor.
- Memória do projeto "Apontamento sem dono + REABRIR PERÍODO" (04/11): "correção = botão REABRIR PERÍODO no modal … (admin ou `escala_fechamento`, motivo obrigatório, janela 60 min…)". Também registra que só a supervisora usa o tablet — e o preset Supervisão **não** inclui `escala_fechamento`.
- Hoje o problema é **latente** em PROD: com o fechamento físico desligado, a recusa `FECHAMENTO_PERIODO_EM_FECHAMENTO` não ocorre (`testes-gravacao-e-rls.md` §3.6-A), então o bloco não aparece. Aparece quando o modo físico for religado.

### Regra de negócio correta

**Reabrir = admin ou `escala_fechamento`** (commit, rota, migration e memória dizem o mesmo). Quem não tem a permissão precisa saber **por que** não consegue corrigir e a quem pedir — não ver um formulário que sempre dará 403.

### Menor mudança coerente (proposta)

Prop `podeReabrirPeriodo` (padrão `false`), passada com `temPermissao(auth.usuarioLogado, "escala_fechamento")` (o painel já calcula o mesmo em `podeFechar`, `ProducaoRealPainelPage.tsx:166`). Com ela, mostra o `ReabrirPeriodo` como hoje; sem ela, mostra só o aviso "Este período já está confirmado. Para corrigir, peça a quem faz o fechamento do período (ou a um administrador) para reabri-lo." Nenhuma mudança em rota, RPC ou banco.

---

## Observações para quem aplicar

- O teste existente `producao-real/__tests__/editarApontamentoProdutoUnico.test.tsx` não usa excluir/reabrir; com padrão `false` ele não deve mudar (verificar ao aplicar).
- O texto do aviso em (ii) é sugestão; validar com o usuário.
- Depois de aplicar: teste de componente com os dois perfis (Supervisão e `producao_real_historico`/`escala_fechamento`) e atualizar `inventario/03-producao-real.md` D2/D3.
