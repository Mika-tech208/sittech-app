# Segurança — esclarecimentos e plano de remediação (independente do redesign)

Base: auditoria de 01/12/2026 (`relatorio-autorizacao.md`, `matriz-seguranca.csv`, testes em `supabase/tests/seguranca/`). Não foi refeita. Nada aplicado em ambiente real.

## 1. As 15 vulnerabilidades (comprovadas no banco isolado)

"Contas expostas" = contas reais não-admin que conseguem explorar hoje (existem 2 contas operacionais ativas).

| # | Prioridade | O que acontece | Contas expostas |
|---|---|---|---|
| V01 | **P0** | Roteiro (metas por período, máquinas elegíveis) gravável sem a permissão `produtos` | 2 |
| V02 | **P0** | Previsão da semana (quantidades, preço, equipe, dias) gravável sem `previsao`, inclusive por `upsert_previsao_semana` | 2 |
| V03 | **P0** | Turnos (períodos) e dias úteis graváveis sem `custo_hora`; afetam custo/hora, apontamento e Escala | 2 |
| V04 | **P0** | Apontamento apagado/alterado por DELETE/UPDATE direto por quem a função de excluir recusa, sem histórico | 2 |
| V05 | P1 | `editar_apontamento_producao` não confere a permissão | 0 |
| V06 | P1 | `abrir_ocorrencia_maquina` não confere `producao_real_ocorrencias` | 0 |
| V07 | P1 | Ocorrências e paradas graváveis e **excluíveis** por qualquer ativo | 2 |
| V08 | P1 | INSERT direto de apontamento sem a permissão (produção fictícia sem as validações) | 0 |
| V09 | P1 | Ausência gravável direto sem `ausencias_funcionarios` | 1 |
| V10 | P1 | Históricos de apontamento/ausência aceitam autor de outra pessoa | 2 |
| V11 | P1 | `auditoria.quem` é texto livre enviado pelo navegador (auditoria falsificável) | 2 |
| V12 | P1 | Funções de custo/hora e valor atribuído sem checagem: até inativo obtém custo/hora e recompõe o total de folha + custos fixos | 0 além do tolerado |
| V13 | P2 | 8 views de fechamento/WIP sem `security_invoker`: qualquer login lê | 0 |
| V14 | P2 | Categorias, operações e motivos de parada graváveis por qualquer ativo | 2 |
| V15 | P2 | Preço de venda legível sem permissão (`produtos`, `previsao_itens`) | 2 |

Também foram provados 3 riscos de privilégio fora das 15:
- `anon` tem TRUNCATE;
- `anon` tem EXECUTE em 34 funções;
- um admin consegue rebaixar todos os admins.

Os dois primeiros estão cobertos pela proposta.

**As quatro graves (P0):** V01, V02, V03 e V04. Todas alteram dados que alimentam os motores (previsão, roteiro, turnos) ou apagam produção sem rastro.

## 2. A vulnerabilidade que a correção experimental não resolve: V15 (preço de venda)

- **Por que permanece:** o próprio lançamento de apontamento, executado com o usuário logado, lê `produtos.valor_unitario` para congelar o preço no momento do lançamento. A tela da Previsão também lê `previsao_itens` diretamente. Bloquear a leitura hoje **quebraria o apontamento** das contas operacionais.
- **Impacto:** as contas operacionais (e qualquer ativo) podem ler o preço de venda dos produtos e o valor previsto. É exposição comercial; não permite alterar nada. Salários, custos fixos e faturamento continuam protegidos.
- **Alternativas de correção:**
  1. **(recomendada)** mover o congelamento do preço para dentro de uma função `SECURITY DEFINER` que confere a permissão de apontamento e devolve só o necessário; depois revogar a leitura direta de `valor_unitario`;
  2. view de produtos sem a coluna de preço para quem não tem `financeiro` + troca das leituras da UI;
  3. aceitar o risco formalmente (preço não é segredo para a supervisão), com registro da decisão.

## 3. Exploração anterior × exposição técnica

**Não há evidência de exploração maliciosa.** Há sinais que pedem atenção.

| Verificação (cópia de PROD de 01/12, só leitura) | Resultado |
|---|---|
| Gravações em dias produtivos e equipe da previsão (as tabelas da previsão que têm versão) | **todas por admin** (255 registros) |
| Itens da previsão, roteiro, turnos, dias úteis | **não verificável**: essas tabelas não têm registro de versões; não há como saber quem gravou |
| Exclusões de apontamento por contas operacionais | **23** (12 em 04/11, 11 em 05/11), todas de lançamentos feitos na mesma janela, **sem linha de histórico** |

As 23 exclusões coincidem com os dias da implantação de "apontamento sem dono / reabrir período" e da "regularização histórica" (04–05/11), mas o registro não permite afirmar se foram correções do próprio operador por um fluxo legítimo ou DELETE direto. **Conclusão: exposição técnica comprovada, exploração não comprovada.** Parte das tabelas expostas não tem trilha de versões, então a ausência de evidência não prova ausência de uso. Incluir versão/auditoria nelas faz parte da remediação (etapa 2). Recomendação: conferir com a supervisão se houve correção de lançamentos nesses dias. Os logs do Supabase desse período, se ainda existirem, também podem esclarecer.

## 4. Riscos das etapas de implantação propostas

| Etapa | Conteúdo | Risco | O que pode dar errado | Mitigação |
|---|---|---|---|---|
| 0 | Conferência em PROD **só leitura** (grants, políticas, Auth) | nenhum | — | — |
| 1 | Views com `security_invoker`; `anon` sem EXECUTE e sem TRUNCATE | muito baixo | página pública de verificação de PDF ou Modo TV depender de algo revogado | smoke test no Preview: TV, verificação pública, painel; reversão testada |
| 2 | Funções auxiliares, auditoria carimbada pelo servidor, checagem nas 4 RPCs | baixo | mensagens novas (`AUTZ_*`) aparecerem cruas; login gravar auditoria com o nome do cadastro | lançar, editar e abrir/encerrar ocorrência com conta operacional no Preview |
| 3 | RLS de escrita por módulo em 20 tabelas; autor nos históricos | **médio** | alguma tela que grava direto passar a ser recusada (lista de 10 pontos na §8.2 do relatório) e parar uma operação no turno | aplicar fora do turno; roteiro completo com admin e conta operacional; acompanhar 48 h os erros 42501/`AUTZ_`; reversão em segundos |

## 5. Operações legítimas: testadas × não testadas

**Testadas** (banco isolado, com a proposta aplicada dentro de transação):
- 127 acessos esperados da matriz, todos mantidos.
- Os fluxos da Fase 0, 11 de 11:
  - produto + roteiro;
  - apontamento retroativo, em tempo real, sem produção, editar e excluir;
  - previsão: criar, encerrar e reabrir;
  - ocorrência, regularização, fechamento e reabertura;
  - ausência;
  - bloqueio e liberação de recurso;
  - desativar funcionário.
- O golden master de leitura ficou idêntico.

**Ainda não testadas:**
- as telas reais (Playwright) **com** a proposta aplicada. Isso fica para o Preview, ou para o banco de testes local antes dele;
- as 22 rotas de API Node com a proposta;
- os jobs do pg_cron e a fila da Escala (não existem no isolado);
- o Auth (cadastro público, conta desativada ainda obtém token);
- o envio real de push;
- a Escala com o motor ligado, porque em PROD o modo é manual.

## 6. Plano executivo de remediação (separado do redesign)

| Ordem | Item | Prioridade | Depende de | Esforço |
|---|---|---|---|---|
| 1 | Etapa 0: conferência só leitura em PROD (grants, Auth, contas desativadas) | P0 | — | horas |
| 2 | Etapa 1: views + `anon` (TRUNCATE/EXECUTE) | P1 | 1 | horas |
| 3 | Etapa 2: auditoria carimbada + checagem nas RPCs (V05, V06, V10, V11) | P1 | 2 | 1 dia |
| 4 | Etapa 3: RLS de escrita por módulo (V01–V04, V07–V09, V14) | **P0** | 3 + correção das telas que exibem botão a quem não pode (Frente D) | 1–2 dias + janela fora do turno |
| 5 | V12: custo/hora calculado dentro de função protegida; revogar `calcular_*` | P1 | 4 | 1 dia |
| 6 | V15: preço de venda (alternativa 1) | P2 | 5 | 1–2 dias |
| 7 | Auth: desabilitar cadastro público; banir no Auth quem for desativado; proteger o último admin no banco | P1 | 1 | horas |

Cada item vai em migration própria: PR revisado, DEV → Preview → PROD, com autorização expressa e reversão pronta. **Nenhuma correção amplia permissão.** Onde a tela oferece algo que o banco recusa, corrige-se a tela (Frente D).
