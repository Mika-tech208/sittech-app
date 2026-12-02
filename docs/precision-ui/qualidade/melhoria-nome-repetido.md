# Melhoria futura — aviso "Nome repetido" em Funcionários

Data: 02/12/2026 · **só documentação, nada implementado.**

## Onde está hoje e por que nunca funcionou

- `src/features/legacy/SittechApp.tsx:565-570`: `nomesRepetidos` = `Set` dos nomes (`trim().toLowerCase()`) que aparecem mais de uma vez em `funcionariosHook.funcionarios`. Comentário: "o card mostra a data de cadastro para diferenciar os cadastros".
- Criado no commit `45ff916` (20/10/2026, exclusão/unificação de funcionário). O bloco JSX que usaria o `Set` ("Nome repetido — cadastrado em dd/mm/aaaa") foi colado na **lista de custos fixos**, não no card de funcionário. Custo fixo não tem `nome` (só `descricao`) → `undefined.trim()` quebrava Custos mensais (ver `docs/precision-ui/defeitos/custos-mensais.md`).
- O commit `681a4e0` (02/12) removeu esse bloco da lista de custos fixos. Hoje `nomesRepetidos` é **calculado e não usado em lugar nenhum** (código morto). Em Funcionários o aviso **nunca apareceu**.

## Homônimo legítimo × cadastro duplicado

| | Homônimo legítimo | Cadastro duplicado |
|---|---|---|
| O que é | Duas pessoas diferentes com o mesmo nome | A mesma pessoa cadastrada duas vezes |
| Ação correta | Manter os dois; diferenciar na tela | Unificar (fluxo de administrador já existe: `ExcluirFuncionarioModal`, migrations `20261021100000_funcionarios_unificacao.sql`/`…110000_…sem_unificacao.sql`) |
| Risco se tratado errado | Bloquear ou unificar apaga a identidade de alguém e mistura histórico de apontamentos/ausências | Custos e histórico divididos entre dois registros; contagem de equipe inflada |

Conclusão: o sistema **não pode decidir sozinho**; deve avisar e deixar a pessoa decidir.

## Campos reais disponíveis (`funcionarios`)

Migrations `20260901192023_initial_schema.sql` e `20261029100000_funcionarios_desativacao_logica.sql`:
`id`, `nome`, `operacao_id`, `salario_base`, `ativo`, `created_at`, `updated_at`, `desligado_em`, `desligado_por`, `desligamento_registrado_em`, `motivo_desligamento` (+ filha `funcionario_custos`).

**Não existem** data de admissão, CPF/documento nem matrícula. Sem um identificador pessoal, o critério só pode ser heurístico.

## Critérios possíveis

1. **Nome normalizado** (base): `trim`, minúsculas, sem acentos (`normalize("NFD")` + remover diacríticos), espaços múltiplos colapsados; ignorar o sufixo " (cópia)" que `duplicarFuncionario` (`useFuncionarios.ts:168-173`) acrescenta.
2. **Sinais de duplicado** (somam suspeita): mesma operação (`operacao_id`); mesmo `salario_base`; criados em poucos minutos/dias de diferença (`created_at`); um dos cadastros sem nenhum histórico (apontamento, ausência, custo).
3. **Sinais de homônimo**: operações diferentes; ambos com histórico próprio e simultâneo (os dois apontando no mesmo período = certamente pessoas diferentes).
4. Considerar só **ativos** para o aviso principal; inativo com mesmo nome = informação secundária ("já existe um cadastro desligado com este nome — é a mesma pessoa voltando?").
5. Futuro (exige migration e autorização): campo opcional de documento/matrícula ou data de admissão; com ele, duplicado passa a ser verificável.

## UX desejada (aviso não bloqueante)

- **Na lista/card**: selo discreto "Nome repetido" + o que diferencia (operação, "cadastrado em dd/mm/aaaa"); em ambos os cadastros.
- **Ao criar/renomear**: se o nome normalizado já existe, mostrar antes de salvar: "Já existe *Fulano* (Rosquear, cadastrado em 10/09/2026). É outra pessoa com o mesmo nome?" → botões **"Sim, é outra pessoa — salvar"** e **"Não, abrir o cadastro existente"**. Nunca bloquear o salvamento.
- Para administrador, quando os sinais apontam duplicado: atalho "Unificar cadastros" (reaproveita o fluxo existente; nada automático).
- Opcional: permitir marcar o par como "homônimos confirmados" para o aviso não reaparecer (exige persistência → nova decisão).

## Onde implementar (quando autorizado)

- Função pura nova (ex.: `src/features/funcionarios/nomesRepetidos.ts`) com testes: normalização + agrupamento + classificação de sinais.
- Substituir o `nomesRepetidos` morto em `SittechApp.tsx` pelo uso da função no card de funcionário e no formulário de criação/edição.
- Arquivo legado tem `@ts-nocheck`: cobrir com teste de componente, porque o build não acusa erros de tipo ali (foi assim que o defeito original passou).
