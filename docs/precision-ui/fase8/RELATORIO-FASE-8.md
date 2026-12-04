# Fase 8: refinamento global e prontidão para publicação (relatório executivo, 04/12/2026)

**Nada foi publicado.**
- Produção = main `f10e322` (V15-1 + app V15).
- Não houve deploy, push, merge na main, flag ou migration.
- O banco de produção só foi lido, para o turno de validação.

## 1. Versão candidata e branches (todas locais)
| Item | Branch | Tip |
|---|---|---|
| **Candidata integrada** | `release/precision-ui-rc1` | `c44e6da` (código em `dfd682b`; os 2 commits seguintes são só documentação) |
| A: consistência global | `feat/fase8-a-consistencia` | a9926f6 |
| B: Produtividade | `feat/fase8-b-produtividade` | e406a90 |
| C: Desvios e Validação | `feat/fase8-c-desvios` | 887dc1d |
| D: Máquinas, Usuários e Relatórios | `feat/fase8-d-cadastros-relatorios` | f1e5ef5 |
| E: visualização financeira | `feat/fase8-e-financeiro` | 268c888 |
| Documentação (G, tablet, plano, roadmap, turno) | `chore/precision-ui-fase0` | este commit |

O rc1 contém main `f10e322`, as Fases 2–7 (8 branches) e as frentes A–E da Fase 8.

**Fica de fora, de propósito, para não misturar assuntos:**
- segurança: V15-4, R2, `sec/v15-ajustes` e o grant `escala_wip_modo`;
- correções funcionais da Previsão (2 branches `fix/`);
- o PR só de testes.

## 2. Resultado por frente
| Frente | O que mudou | Prova de preservação | GO/NO-GO (DEV) |
|---|---|---|---|
| A: consistência global | 17 correções seguras de 177 achados: títulos, botões, estados, "—", vírgula decimal nos números da Previsão (PV8) | vitest 14 falhas preexistentes / golden 74/74 / só 1 classe CSS alterada fora de apresentação | **GO** |
| B: Produtividade | Resumo em 4 blocos separados: Produção acabada, Produção processada, Eficiência e Perdas. Mantidos o "acabada = só peça boa da última etapa" e as ressalvas de OEE e disponibilidade | 4 perfis × 28 estados idênticos; rede idêntica | **GO**. Os 3 botões de atalho aguardam a sua aprovação |
| C: Desvios e Validação | Ordem: situação → recurso → comparação → evidência → confiança → ações. Restrição não aparece como gargalo confirmado. "Indisponível" com texto profissional | 83 estados e 254 requisições idênticos; 8 testes novos | **GO** |
| D: Máquinas, Usuários e Relatórios | Linhas compactas (Máquinas 64→48 px, Relatórios 149→54 px). Permissões agrupadas por área, sem marcação automática; preset "Supervisão de Produção" intacto. No tablet, nenhum alvo de toque < 56 px | Conteúdo 32/32; gravações idênticas; payload de permissões idêntico | **GO**. Criar usuário e redefinir senha não foram exercidos (dependem do Auth real) |
| E: financeiro | Custos por categoria em barras horizontais ordenadas. Mês corrente com o selo "Valores parciais". Meta, previsão, realizado e equilíbrio continuam separados, com a origem de cada um | Conteúdo 26/26, gravações 3/3, fase8 45/45, 20 payloads idênticos | **GO**, com 6 itens de decisão (seção 5) |
| F: telas já aprovadas | Só correções comprovadas pela A, como a vírgula decimal na Previsão | Suítes próprias de cada tela no rc1 | **GO** |
| G: segurança (auditoria separada) | 11 itens auditados em `FRENTE-G-SEGURANCA.md`; nada alterado | Leitura de código + PROD só leitura | **NO-GO para publicar** até decidir V15-4, R2 e edição de dias antigos |
| H: homologação integrada | `HOMOLOGACAO-GLOBAL.md` (no rc1) | Ver seção 3 | **GO em DEV** |

## 3. Homologação integrada (rc1)
- **Testes:**
  - vitest: 14 falhas, as mesmas da main, e 2.568 ok;
  - golden 74/74, com `.snap` idênticos aos da main;
  - tsc 0;
  - build 43/43 páginas;
  - eslint: 44 erros contra 46 da main, nenhum novo.
- **Arquivos protegidos:** 728 de 769 idênticos. Os 15 tocados pela Fase 8 diferem só no JSX/apresentação, conferido pela estrutura do código. Escala, `lib`, `hooks`, `app` e `supabase` não mudaram nenhuma linha.
- **Dependências:** `package.json` e lock idênticos à main. O `npm audit` acusa as mesmas 5 vulnerabilidades da main (1 crítica no `next`); atualizar é decisão separada.
- **Perfis e responsivo:**
  - 9 perfis × 25 rotas;
  - 144 combinações de tela × tamanho × tema com 0 estouro horizontal;
  - 0 chamadas externas;
  - nenhum R$ sem permissão Financeiro, fora os casos já conhecidos PV1 e R2.
- **Teclado:** 149 alvos alcançados.
- **Console:** só o `<p>` aninhado da Previsão, que já existe na main.
- **Diferenças e2e explicadas, nenhuma é defeito:**
  - Previsão: vírgula decimal, mudança planejada;
  - Apontamento e Escala: relógio real do servidor, os testes rodaram às 19h;
  - Produção (Fase 7): telas reorganizadas de propósito, com equivalência provada pelos testes das frentes B e C;
  - os demais: ordem de chegada de requisições.
- **Referências de teste:**
  - nenhuma regravada na homologação;
  - a Frente E regravou as referências de payload. Justificativa registrada: ids e horários mudam a cada recriação do banco de teste; o conteúdo comparado continua idêntico.

### Situação dos 28 módulos
| Classe | Qtde | Módulos |
|---|---|---|
| Homologado | 12 | Início, Máquinas, Custo por hora, Modo TV, Funcionários (produção), Desvios, Validação da previsão, Dados importados, Usuários, Minha conta, Intelligence, PDF/verificação |
| Pendente de validação física (tablet) | 5 | Escala, Relatórios, Apontamento, Apontamentos realizados, Faltas e Ausências |
| Pendente de segurança | 5 | Produtos e Previsão (V15-4), Visão geral, Produtividade e Paradas (R2) |
| Pendente de decisão | 6 | Custos mensais, Funcionários (cadastro), Faturamento, Análise, Importar (PV1); Capacidade (tolerância e F1) |
| Bloqueado | 0 | — |

## 4. Segurança (Frente G) e turno de 04/12
- **Turno V15:** completo.
  - 132 lançamentos, para uma média de 131,6.
  - Alertas 0; "permission denied" 0.
  - **Critério técnico da V15-4: atendido.** Ver `seguranca/TURNO-V15-04-12.md` e `PACOTE-AUTORIZACAO-V15-4.md`.
- **Riscos que continuam abertos em produção (não causados pelo redesign):**
  1. **Preço de venda:** qualquer conta logada ainda consegue ler pela API, inclusive os 2 operadores. A V15-4 resolve.
  2. **Custo/hora:** os operadores conseguem ler (R2).
  3. **Edição de dias passados:** os operadores conseguem editar qualquer dia antigo, porque a trava de fechamento físico está desligada no modo manual. Uma alteração direta pela API grava sem histórico.
  4. **Grant ausente:** o `escala_wip_modo` não tem o grant para service_role.
- **Redesign:** não afrouxa nenhuma permissão e não expõe dados novos. Isso foi provado pela matriz de perfis e pela comparação de rede, não só pela tela.

## 5. Decisões que dependem de você (em linguagem simples)
**Segurança (cada uma é uma mudança separada):**
1. **V15-4:** esconder de vez o preço de venda de quem não tem permissão. Recomendo autorizar; o turno passou limpo.
2. **R2:** operadores deixam de ver custo/hora nas telas de Histórico. Recomendo autorizar.
3. **Edição de dias antigos:** limitar quem pode editar dias passados e obrigar o registro de histórico. Recomendo autorizar o desenho da correção.
4. **Grant `escala_wip_modo`:** correção de 1 linha. Recomendo autorizar.

**Telas antigas e perfis:**

5. **PV1:** telas legadas (Custos, Funcionários, Faturamento, Análise, Importar) com bloqueio próprio na tela, além do banco.
6. **Perfil só "Custo por hora":** em Custos mostra "—" (recomendado) ou os valores.
7. **F1:** o perfil só Capacidade não consegue alternar máquina (hoje 0 contas).

**Cálculo (são regras; só mudo com a sua ordem):**

8. **Receita por peça:** passar para média ponderada, porque hoje oscila entre carregamentos.
9. **Desempate final:** definir um critério para itens empatados nas listas.
10. **Tolerância da Capacidade:** no 100% exato aparece "Sobrecarga".

**Interface:**

11. **Exclusões sem confirmação:** 8 botões de excluir sem pedido de confirmação (Produtos, Máquinas, Previsão, Custos, Faturamento, apontamento extra).
12. **Porcentagens com vírgula:** usar "106,1%" no lugar de "106.1%" nas 5 telas restantes.
13. **Atalhos da Produtividade:** aprovar ou não os 3 botões.
14. **Financeiro:**
    - comparar o mês parcial com um mês cheio nos cartões de variação;
    - eixo de margem até −750%;
    - "R$ 0,00" quando não há base;
    - "faltavam" → "faltam";
    - ordem da legenda.

**Publicação:**

15. **Correções da Previsão:** publicar as 2 que já estão prontas ("Analisar cobertura" está quebrado em produção).
16. **Preview de teste:** gerar um endereço temporário de teste para o tablet. Antes é preciso consertar o Preview da Vercel, que falha desde o PR #27.
17. **Testes:** levar à main os 2 commits só de testes que zeram as 14 falhas.

## 6. Documentos entregues
- `fase8/ROTEIRO-TABLET.md`: roteiro simples para quem vai testar, só no ambiente de teste.
- `fase8/PLANO-PUBLICACAO.md`: ordem segura, backup, validação, reversão, smoke e critérios de interrupção. **Não executado.**
- `fase8/ROADMAP-FUTURO.md`: 8 evoluções, sem implementar nenhuma.
- Auditorias e homologação:
  - `fase8/FRENTE-A-AUDITORIA.md`;
  - `fase8/FRENTE-G-SEGURANCA.md`;
  - `HOMOLOGACAO-GLOBAL.md` (no rc1).
- **Matriz de preservação funcional:** `fase7/MATRIZ-PRESERVACAO-FASE7.md` (167 itens), reaplicada pelas frentes. Resultado consolidado na seção 3 de `HOMOLOGACAO-GLOBAL.md`.
- **Evidências:** 37 capturas numeradas e legendadas em `C:\dev\Sittech-Fase8\CONSOLIDADO\`; ZIP `C:\dev\Sittech-Fase8-evidencias.zip` (5 MB). Antes/depois por frente em `C:\dev\Sittech-Fase8\<frente>\`.

## 7. GO / NO-GO
| Frente | Veredito |
|---|---|
| A, B, C, D, E, F | **GO em DEV** (B e E com itens de decisão que não bloqueiam) |
| G: segurança | **NO-GO** até as decisões 1–4 |
| H: homologação integrada | **GO em DEV** |
| **Publicação global do redesign** | **NO-GO por enquanto** |

**Por que NO-GO na publicação global:**
- falta o teste no tablet real (Escala, Apontamento, Operação), que depende do Preview (decisão 16);
- faltam as decisões de segurança 1–4, que vêm antes do redesign na ordem segura;
- faltam as decisões PV1 e de perfis.

Nenhuma regressão foi encontrada. Quando esses três pontos forem resolvidos, o rc1 está pronto para seguir o `PLANO-PUBLICACAO.md`, passo a passo e com autorização em cada passo.
