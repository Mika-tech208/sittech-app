# Fase 9 — Consolidação, segurança, homologação e preparação para produção (relatório executivo, 07/12/2026)

## 1. Resumo executivo
| Tema | Situação |
|---|---|
| **Produção** | App = main `f10e322` (sem mudança de app). Banco: **V15-4 aplicada em 04/12 às 19:36**. Turno de 07/12 normal, com 0 alertas. |
| **Versão candidata** | `release/precision-ui-rc2` @ `7126828`: rc1 + refinos + todas as correções aprovadas + Next 16.4.6. A rc1 foi preservada como histórico. |
| **Segurança** | Preço de venda fechado também na API e no banco (V15-4). Prontos, aguardando publicação: R2, telas sem "R$ 0,00", telas legadas protegidas, grant da Escala e Next. Auditoria histórica projetada e testada, aguardando decisão. |
| **Estabilidade** | vitest **2.625 ok / 0 falhas** (antes: 14 falhas); golden 74/74; tsc 0; build 43/43; `npm audit` sem nenhuma crítica (3 altas transitivas, sem uso exposto). |
| **Funcionalidades** | Matriz de preservação: 124 itens verificáveis (de 167), todos preservados; nenhum módulo sumiu; motores sem alteração. |
| **Homologação** | Automática: **GO**. Ambiente de teste isolado no ar. Física no tablet: **pendente, com você**. |
| **Prontidão** | Publicações independentes (segurança, Previsão, Next, testes): **GO técnico**, cada uma com sua autorização. **Redesign: NO-GO** até o tablet, o R2 e as decisões abaixo. |

## 2. Resultado por frente
| Frente | O que foi feito | Testes / resultado | Branch @ commit | GO/NO-GO |
|---|---|---|---|---|
| **A — V15-4** | Aplicada em PROD depois dos 12 critérios: operação encerrada, banco igual ao esperado, backup, scripts conferidos. | Impressão com 0 diferenças; operador recebe 42501 ao ler o preço; preços congelados com hash idêntico; 9 telas de admin sem erro; logs limpos; turno 07/12 ok. Registro em `seguranca/APLICACAO-V15-4-04-12.md` e `TURNO-V15-4-07-12.md` | aplicada; registro git em `chore/v15-4-registrada` 55a7440 | ✅ **Publicada** |
| **B — demais proteções** | **R2** revalidado sobre a V15-4. **B2:** sem "R$ 0,00", margem 100% ou equilíbrio zerado. **B3:** grant WIP. **B4/PV1:** telas legadas. **B5:** análise do perfil só Custo/hora. **B6:** análise do perfil só Capacidade. | R2: 41/41, 60/60 e 66/66 (novo, sobre V15-4); 1.296 chamadas diretas à API (24 identidades); 350 telas, 0 respostas 5xx | `sec/r2-custos-historico` 7c83c9c, `sec/v15-ajustes` bf65f6a, `sec/wip-modo-service-role` 7195bbd, `sec/pv1-telas-legadas` 47f18ed | GO técnico (R2 e B3: decisão D1/D2; B6: não liberar) |
| **C — alterações históricas** | Diagnóstico completo. A alteração direta pela API não fica sem histórico (existe `registro_versoes` desde 26/10), mas fica sem motivo nem origem. Proposta: escrita direta fechada, trilha completa e imutável, view de auditoria. | PROD, 60 dias: **0 alterações diretas, 0 autores forjados, 0 edições de dia passado por operador**. Proposta: 117/117 testes SQL como os operadores reais; HTTP 204→403 na escrita direta; tela continua 200 | `analise/fase9-auditoria-historica` 817f6e5 (proposta, não aplicada) | Decisão D3 |
| **D — qualidade** | **D1** Next: 3 avisos críticos exigem recursos que o app não usa, logo **sem exposição efetiva**; atualizado para 16.4.6. **D2:** 14 falhas = 4 de ambiente + 10 de expectativa ou fixture; **0 defeitos reais**. **D3:** 11 erros de lint corrigidos sem mudar o JS compilado. **D5:** 41 protegidos classificados; 0 mudanças de motor. | Next: e2e A/B 32/32 iguais; testes 2.317/2.317; lint 46→35 | `sec/next-atualizacao` 420303e, `chore/testes-14-falhas` 700e6d2, `chore/lint-seguro` ecdab58 | GO |
| **E — Previsão** | **E1:** "Analisar cobertura" nunca derruba a tela (7/9 casos quebravam na main; +3 casos de rede). **E2:** semana que falha mostra "indisponível", nunca zero; corrigido também o Previsto que trocava sozinho. **D4:** `<p>` aninhado corrigido. | E1 11/11 com V15-1 e V15-4; resposta da cobertura com **SHA idêntico** nas semanas que já funcionavam; E2 6/6 falhas injetadas; tela 45/45 idêntica sem falha; D4 com 0 erros de console | `fix/previsao-analisar-cobertura` a1f82ad, `fix/previsao-historico-semanal` c772a01, `fix/previsao-p-aninhado` bc0d019 | GO (E1 corrige defeito ativo em PROD) |
| **F — cálculos** | **F1:** a receita por peça pega o preço do 1º apontamento devolvido sem ordem (erro de até −20% a +23% em 3 produtos). **F3:** o selo "Sobrecarga" no 100% é resíduo de 6×10⁻¹² s. **F2:** 56 desempates determinísticos e 18 dependentes da ordem do banco (Capacidade e Previsão ativos). | 6 casos de teste F3 e teste F1 documentando o comportamento atual | `analise/fase9-auditoria-historica` (testes) | Decisões D4–D6 |
| **G — refinos** | **G1:** confirmação nas 8 exclusões. **G2:** vírgula decimal. **G3:** 3 atalhos. **G4:** toque 44 px. **F2:** desempate nas listas visuais. | Gravações idênticas (21/21, 17/17); confirmação 5/5; toque < 44 px: Capacidade 17→0, Faturamento 25→0, BI 22→0 | `feat/fase9-refinos` cd397ba | GO |
| **H — financeiro** | Mês parcial identificado; legendas padronizadas sem cortar valores (margem até −750% preservada); "—" com motivo no lugar de "R$ 0,00" sem base; "faltam/faltavam" conforme o contexto. | Diferenças só nas pretendidas; cálculos iguais | idem | GO |
| **I — homologação** | Preview corrigido: a causa eram as chaves do banco só em 4 branches antigas. Ambiente isolado: DEV com esquema igual ao de PROD, dados anonimizados e **valores em R$ sintéticos** (0 de 27.659 coincidem com os reais); 10 contas de teste; faixa "AMBIENTE DE TESTE". | **0 chamadas a PROD**; login, logout, troca de senha, criar usuário e redefinir senha validados; sessão expirada volta ao login | `homolog/precision-ui` = rc2 7126828 | GO |
| **J — tablet** | Checklist simples, 6 blocos (`fase9/ROTEIRO-FABRICA.md`). | — | — | ⏳ depende de você |
| **K — rc2** | 11 integrações; B2/B4/PV1 portados à mão sem perder nenhuma proteção; golden atualizado só na vírgula (4 linhas, números idênticos, justificado). Matriz de rastreabilidade em `FRENTE-K-L-M-RC2.md` §1. | — | `release/precision-ui-rc2` 7126828 | GO |
| **L — homologação global** | Unitários, golden, tsc, build, lint, audit, protegidos, API por perfil nos estados com e sem R2/grant, responsivo (54 medições), matriz de preservação. | Ver §1; 0 rolagem lateral; 0 erro de console | — | GO (exceto validação física) |
| **M — desempenho** | main × rc2 no mesmo banco, CPU normal e 4× mais lenta, com volume grande. | Total +10% (5,8 s → 6,4 s); **Produtos ~2× mais lenta** (143→276 ms); salvar apontamento igual ou melhor; com volume, +4%. Nada otimizado. | — | GO com ressalva (Produtos) |
| **N — publicação** | Plano atualizado com 13 passos, ordem justificada e critérios de GO (`fase9/PLANO-PUBLICACAO-FASE9.md`); roadmap atualizado. | — | — | — |

Não foram executados nesta fase:
- e2e completos de Produtos, Previsão, Capacidade, Escala e Apontamento sobre a rc2 (valem os resultados por frente);
- PDF aberto no navegador;
- tema escuro na rodada de responsividade;
- o tablet real.

## 3. Os 28 módulos
| Situação | Módulos |
|---|---|
| **GO** (visual aprovado, funcional homologado, segurança ok) | Início, Custos mensais, Funcionários (cadastro), Produtos*, Máquinas, Custo por hora, Faturamento, Análise, Previsão, Capacidade, Modo TV, Validação da previsão, Dados importados, Usuários, Importar, Minha conta, Intelligence, PDF/verificação (18) |
| **GO, segurança completa só com o R2** | Visão geral, Produtividade, Funcionários (produção), Desvios, Paradas (5) |
| **NO-GO até o tablet** | Escala, Apontamento, Apontamentos realizados, Faltas e Ausências, Relatórios (5) |

\* Produtos ficou mais lenta (+130 a +350 ms), sem erro.

Todos têm aprovação visual. A tabela completa, com as colunas por critério, está em `FRENTE-K-L-M-RC2.md`.

## 4. Segurança
- **Resolvida (em PROD):** V15-4. Preço de venda fora da API e do banco para quem não tem permissão.
- **Pronta, não publicada:**
  - R2: custos visíveis aos 2 operadores pela API. Hoje um operador ainda recebe valores de custo pela rede em telas de histórico;
  - B2: números falsos em telas sem permissão;
  - B4: telas legadas abertas por URL;
  - grant WIP;
  - Next.
- **Risco residual:**
  - escrita direta em `apontamentos_producao` aceita pela API (sem uso detectado em 60 dias; a proposta C fecha);
  - o perfil só Custo/hora pode gravar custos fixos (0 contas);
  - o histórico com motivo é legível por qualquer usuário ativo.
- **Acessos em PROD hoje:** 5 contas, sendo 3 admin e 2 operadores sem nenhuma chave financeira.
- **Integridade financeira:** preços congelados intactos (hash idêntico antes × depois da V15-4).
- **Next.js:** sem exposição efetiva. Atualização pronta; publicar nos próximos dias, passando por um Preview antes.

## 5. Publicações
| O quê | Quando | Commit / deploy | Banco | Backup | Testes | Reversão |
|---|---|---|---|---|---|---|
| **V15-4** | 04/12, 19:36:20–19:36:21 | app inalterado (f10e322) | revogação de SELECT em 9 colunas | `C:\dev\backups-prod\antes-v15-4-preco-20261204-*` | impressão 0 dif.; smoke; hashes; telas; turno 07/12 | `supabase/rollbacks/20261203120100_…` (testada) |
| Homologação (não é produção) | 04/12 e 07/12 | Preview `homolog/precision-ui` 7126828 | DEV (backups em `C:\dev\backups-dev\dev-antes-homologacao-*` e `dev-antes-sinteticos-*`) | — | isolamento 0 chamadas a PROD | `FRENTE-I` §11 |

**Nada mais foi publicado.**
- O redesign, o R2, os ajustes, o PV1, o grant, as correções, o Next e os testes estão só em branches locais.
- O único push foi o da branch de homologação, para gerar o Preview.

## 6. Decisões que dependem de você
| # | Decisão | Impacto | Recomendação | Se não decidir |
|---|---|---|---|---|
| D1 | **Publicar o R2** (proteção do custo/hora) | Os 2 operadores deixam de conseguir ler custos pela API, sem perder nada do trabalho (60/60 provas). Quem vê histórico sem Financeiro (hoje 0 contas) perde o impacto econômico em Desvios. | **Sim**, numa noite desta semana | Custos continuam legíveis pelos operadores via API |
| D2 | **Publicar o grant da Escala** | O bloco "Estoque intermediário" volta a aparecer na Previsão; em PROD mostrará "Nenhum par…", porque há 0 controles. | **Sim** | Continua o erro diário de permissão nos logs e o bloco segue oculto |
| D3 | **Autorizar a auditoria das alterações históricas** | Escrita direta pela API passa a ser recusada; toda alteração registra quem, quando, antes e depois, motivo e origem; a trilha fica imutável. As telas não mudam. Junto: motivo obrigatório na exclusão; auditoria e histórico visíveis só a admin; **não** bloquear edição de dia passado agora (só auditar). | **Sim**, com esses padrões | A brecha de alteração direta segue aberta (sem uso até hoje) |
| D4 | **Receita por peça** = média ponderada pelos preços congelados das peças boas da última etapa | Corrige uma variação de até ±23% entre recarregamentos; é a receita exata. | **Sim** | O número continua mudando a cada carregamento |
| D5 | **Capacidade no 100% exato** mostra "no limite" em vez de "Sobrecarga" (só na tela; o motor não muda) | Remove um falso alarme; sobrecarga real a partir de 0,7 s continua aparecendo. | **Sim** | O falso alarme continua |
| D6 | **Ordem fixa nas consultas dos motores** (Capacidade e Previsão em empate) | O resultado em empate fica sempre o mesmo; fora do empate, nada muda. | **Sim** | Em empate, quem fica com déficit pode variar |
| D7 | **Escala com 16, 25 e 50 pessoas no ambiente de teste** exige ligar o modo de geração **só no DEV** | Permite testar a Escala cheia no tablet; produção não é afetada (em PROD a Escala está em modo manual). | **Sim, só no DEV** | O tablet testa a Escala só no modo manual (sem escala gerada) |
| D8 | Perfis só Custo/hora e só Capacidade (0 contas hoje) | Só Custo/hora: restringir a gravação de custos fixos. Só Capacidade: não liberar a alteração de disponibilidade (ela dispara eventos da Escala). | Restringir e não liberar | Nenhum impacto até alguém receber esses perfis |

Itens que decidi tecnicamente, sem precisar de você:
- ordem das publicações (Previsão antes do R2);
- Next 16.4.6 em vez de 16.5;
- golden atualizado só na vírgula;
- `mapa.ts` aceito por equivalência provada em 34/34 testes de navegação;
- ocultação de R$ no Início como regra já aprovada da V15.

## 7. Próximos passos
1. Cada publicação independente com a sua autorização, na ordem do plano. A primeira sugerida: as **correções da Previsão** (defeito ativo).
2. Teste no tablet (`ROTEIRO-FABRICA.md`) no ambiente de teste.
3. Rebasear a rc2 na main publicada, repetir a homologação automática e publicar o redesign com autorização final.
