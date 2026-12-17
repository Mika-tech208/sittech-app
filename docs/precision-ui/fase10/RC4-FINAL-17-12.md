# rc4: versão candidata definitiva com a correção F1 (17/12/2026)

**Candidata:** `release/precision-ui-rc4` = tag `precision-ui-rc4` = **`536a212`**. É a rc3 `ed160b1` (preservada sem alteração, tag `precision-ui-rc3`) mais 2 commits:
- `34f7161`: rota protegida da Capacidade lê só custos fixos; migration F1; teste da D3 com data fixa (T-12).
- `536a212`: a migration F1 passa a incluir `funcionario_custos`; o teste unitário modela os privilégios reais.

A rc4 não é nova fase nem redesign: o diff contra a rc3 tem 2 arquivos de código (`src/lib/capacidade/alocacaoServidor.ts`, `src/lib/planejamento/leituras.ts`), 1 teste unitário novo, 1 migration, a reversão, 1 teste SQL novo e o ajuste de data no teste da D3.

**Evidências:** `C:\dev\Sittech-Fase10\rc4-1712\`:
- `unit\`: vitest, motores, tsc, lint, auditoria;
- `sql\`: F1 e D3;
- `homolog\`: Supabase hospedado;
- `RELATORIO-E2E-RC4.md` + `e2e\`: bateria de interface.

## 1. A correção F1

### Requisitos pedidos antes de implementar

| Pedido | Resposta |
|---|---|
| Tabelas afetadas | **4**: `categorias`, `configuracoes_empresa`, `fixed_costs`, `funcionario_custos`. A 4ª só apareceu no Supabase hospedado. `variable_entries` não precisou de nada: a rota deixou de lê-la. |
| Colunas exatamente necessárias | `categorias (id, nome)`; `configuracoes_empresa (id, dias_uteis, dias_uteis_semana)`; `fixed_costs (id, descricao, categoria_id, valor, ativo, created_at)`; `funcionario_custos (id, funcionario_id, descricao, valor)`. São **15 colunas**, todas lidas pela rota (seleção, ordenação ou ligação entre tabelas). |
| Finalidade de cada acesso | Nome da categoria dos custos; dias úteis (horas disponíveis da semana); custo fixo e encargos por funcionário, que entram no custo/hora → lucro/hora → **prioridade** do plano, a mesma usada pela tela do admin. |
| Por que os testes da A3 passaram antes | Em 11/12, o banco local recebeu `grants-locais.sql` ("grant select on all tables … to service_role"), feito para o harness de desempenho. Com isso o banco local liberava o que PROD não libera. A primeira versão do teste unitário de hoje também ignorava as tabelas embutidas (`funcionarios(…, funcionario_custos(…))`). |
| Configuração real do Supabase | Conferida por leitura em PROD e no DEV hospedado: os privilégios do `service_role` são idênticos nos dois e no banco local de teste. A 1ª versão da migration deu 500 no hospedado (log da Vercel: `LeituraPlanejamentoError`) e levou à correção. |
| Arquitetura de segurança aprovada | Mantida. Só o servidor usa a chave (`supabase-admin.ts`, só em rotas de servidor). A rota exige login e a permissão `capacidade` e devolve só o resultado operacional (`montarRespostaProtegida`). anon, authenticated, RLS, funções e dados não mudam. |

### Menor privilégio
- Só SELECT, só por coluna (nunca a tabela inteira) e só para o `service_role`. Nenhuma escrita.
- Colunas fora da lista continuam fechadas, por exemplo `updated_at` e `funcionario_custos.created_at`.
- `variable_entries` continua sem leitura.

### Testes da migration
- **Teste SQL `supabase/tests/seguranca_f1/` (banco local no estado de PROD): 22/22.** Cobre:
  - o defeito antes da migration;
  - as leituras da rota depois dela;
  - nenhuma outra coluna, tabela, função, política RLS ou dado alterado;
  - authenticated com o mesmo resultado de antes; anon recusado;
  - preços congelados e custos idênticos;
  - reversão volta exatamente ao estado anterior; reaplicação funciona.
- **Teste unitário com cliente que imita os privilégios de PROD:** falha no código da rc3 e na migration sem `funcionario_custos`; passa na rc4.
- **Supabase hospedado (DEV):**
  - backup antes;
  - 1ª versão aplicada, depois revertida: privilégios iguais ao estado original;
  - versão final aplicada: diff de exatamente 4 linhas, só `service_role`, só as colunas previstas.

### Homologação: local e hospedada

| Verificação | Local (`RELATORIO-E2E-RC4.md`) | Hospedado (`homolog\HOMOLOGACAO-HOSPEDADA-F1.md`) |
|---|---|---|
| Admin / Só Capacidade / Financeiro + Capacidade | 200 / 200 / 200 (63/63 chamadas; 0 respostas 500) | admin 200; Só Capacidade 200 (login do usuário) |
| Só Previsão, Operador, sem permissão, Só Financeiro, sem login, token inválido | 403 | sem login 403 |
| Resultado operacional idêntico entre perfis | rota: 21/21 semanas iguais; telas do Só Capacidade e do Financeiro = tela do admin 21/21; rota × tela do admin: 0 diferenças em 62 linhas | 4/4 semanas com hash igual ao do admin; tela do Só Capacidade = tela do admin (23/11) |
| Vazamento financeiro | 0 chaves financeiras, 0 "R$", `no-store`; tela do Só Capacidade sem "R$" e sem lucro/hora em 21 semanas; ordem neutra | 0 chaves financeiras, 0 "R$"; "Valores financeiros ocultos"; acesso direto do Só Capacidade a custos: 0 linhas |
| Rotas alternativas | "indisponível" igual nos 3 perfis | "indisponível" igual (30/11, 14/12) |
| Empate exato de prioridade | desempate pelo menor `produto_id` (D6), igual nos 3 | — |
| Semana sem previsão | vazio nos 3 (5 semanas) | — |
| Níveis de ocupação | de 0 % a 100 % entre as semanas | 0 % a 90 % (23/11) |
| Falha de servidor (F1 revertida) | 500 → tela "Não foi possível calcular a alocação agora…", sem valores e sem zeros; reaplicada: mesmo hash | (reversão testada no banco hospedado) |
| Falha de rede (requisição bloqueada) | mesma mensagem e estado | — |
| Modo privado na Capacidade | 0 valores visíveis (admin, Financeiro, Só Capacidade) | — |
| Chamadas a PROD | 0 | 0; console sem erros |

O perfil Financeiro + Capacidade continua vendo lucro/hora em R$. Esse valor é calculado na tela dele, porque ele tem Financeiro e Custo por hora; não vem da rota.

## 2. Teste da D3 dependente da data (T-12)

- `01_d3_auditoria.test.sql` passou a escolher o registro de teste pela data fixa `d3_data_ref` (padrão 11/12/2026), que pode ser trocada com `psql -v`.
- O mecanismo de relógio existente (`app.agora_teste`) controla as regras de atraso e ausência e continua sendo usado pelo `executar.sh`. Ele não servia para essa escolha, que usava `current_date` direto.
- Nenhuma regra, expectativa, permissão ou critério mudou.
- **Resultado com a data real de 17/12 (oficial, `executar.sh`):**

| Teste | Resultado |
|---|---|
| D3 na base de PROD | 197/197 |
| D3 na base PROD+R2 | 197/197 |
| Ordem com a R2 | 5/5 |
| Ciclo aplicar/reverter/reaplicar | 21/21 em cada base |

## 3. Bateria final sobre a rc4 consolidada

| Bloco | Resultado |
|---|---|
| Testes unitários (`536a212`) | **211 arquivos, 2.683 testes: 2.682 ok, 0 falhas, 1 pulado de propósito** (captura de tela, só com `E2E_FIXTURE_HTML`) |
| Golden master | 31/31 |
| Escala / Previsão / Capacidade | 1.479/1.479 / 110/110 / 148/148 (+1 pulado, o mesmo de captura) |
| TypeScript | 0 erros |
| Lint | 35 erros, 40 avisos, 45 arquivos: a mesma linha de base, sem problema novo |
| Build | `next build` local exit 0, 44/44 páginas (sobre `34f7161`; o `536a212` só muda um comentário e um teste em `src/`); Vercel compilou e publicou o `536a212` na homologação (deployment `dpl_DLAXDZAz5vhzxUXS2BvGjFXv7dgz`) |
| Auditoria de dependências | **Produção:** 3 "high" transitivos (source-map-js, undici, zod). **Total com dev:** 16. Iguais à rc3; backlog T-6 |
| Segurança do banco | F1 22/22; D3 197+197, 5, 21+21; impressão de PROD inalterada (nada foi aplicado em PROD) |
| Matriz de permissões / 28 módulos (varredura 19 perfis × 25 rotas) | 475 cargas, 0 respostas 5xx, 0 externos. 24 rotas protegidas negam 100 % de quem não tem a permissão (Capacidade 16/16). **O 500 da Capacidade sumiu.** Erros de console só os conhecidos (15 + 15) |
| Matriz dos 187 itens | 172 verificações: 167 aprovadas na 1ª rodada. As outras 5 são as mesmas expectativas antigas já conhecidas (B11, C35, E10, E13, T1), aprovadas no reteste `matriz-rc3dif`; `matriz-b26` aprovado. **0 falhas finais** |
| Login / lacunas / d20 | 19/19; 7/7 (33/33), com L03 em 10,2 s (na rc3 levou 3,1 min por causa do F1); 1/1 (5/5) |
| Motores | `ed160b1..536a212`: **0 arquivos alterados** em escala, previsão, capacidade (`planoAlocacao`, cálculos), produto canônico e custo/hora |

Não foram refeitos, porque as interfaces já estavam aprovadas e a rc4 não muda tela: responsividade e temas, PDFs, desempenho, modo privado fora da Capacidade. Os resultados da rc3 continuam válidos (`RC3-FINAL-17-12.md`).

## 4. Observações (sem regressão; nada alterado)

- `previsao_itens_preco_venda` não é legível pelo `service_role`. A rota não lê essa visão (o preço vem do produto), então não afeta.
- Motor da Capacidade, inalterado: no cenário de empate o resumo diz "travado pela capacidade de Rosquear" e, na mesma tela, "sobrou capacidade em Rosquear (130,8 h)". O texto é igual para o admin e para a rota. Fica para revisão de texto no backlog.

## 5. Situação

- **rc4: pronta.** Pendem só o teste físico no tablet e a sua autorização.
- **Publicação:** `PLANO-PUBLICACAO-RC4.md`. A migration F1 vai a PROD na mesma janela, antes do merge.
- **Produção:** inalterada (main `7bbb1f9`).
