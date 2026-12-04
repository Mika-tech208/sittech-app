# Fase 8, Frente H: homologação global do rc1 (04/12/2026)

**Alvo:** `release/precision-ui-rc1` @ `dfd682b`. **Base de produção:** `origin/main` @ `f10e322`.
**Ambiente:** só local e isolado. Postgres do WSL (`/tmp:55432`) com cópias de `sittech_e2e_integ_modelo`, PostgREST e gateway locais, `next dev --webpack` e `next start` (build de produção local).
**Restrições respeitadas:**
- nada em PROD;
- nenhum push, merge, deploy, flag ou migration;
- nenhuma referência regravada;
- os servidores iniciados foram encerrados no fim.

**Resultado:** nenhuma regressão do redesign foi encontrada, logo **não houve commit de correção**. Toda diferença observada foi classificada abaixo com a causa.

## 1. Verificações (números reais)

| # | Verificação | Resultado |
|---|---|---|
| 1 | vitest completo | **14 falhas / 2.568 ok / 1 pulado (2.583)**. São as 14 preexistentes de `qualidade/divergencia-testes-unitarios.md`: relatórios 4, evals 2, desvios 1, funcionários 2, validação 4, visão geral 1. Nenhuma nova |
| 2 | golden | **74/74** (6 arquivos). SHA-256 dos `.snap` idênticos aos da main |
| 3 | `tsc --noEmit` (após `next typegen`) | **0 erros** |
| 4 | eslint | **rc1: 44 erros / 41 avisos. main: 46 erros / 43 avisos.** 0 erros novos. 1 aviso novo (`no-unused-vars` no harness `e2e-fase7/gravacoes.e2e.ts`, fora de `src/`) |
| 5 | `next build --webpack` | **exit 0, 43/43 páginas** (o Turbopack recusa `node_modules` em junção) |
| 6 | `package.json` / `package-lock.json` | **idênticos** a `origin/main` |
| 7 | `npm audit --omit=dev` | **5 vulnerabilidades (1 crítica, 4 altas), iguais às da main** porque o lock é idêntico. Crítica: `next` (direta; correção na 16.5.0). Altas: `sharp`, `source-map-js`, `undici`, `zod` (transitivas). Nenhuma introduzida pelo rc1. Atualizar é decisão separada |
| 8 | Arquivos protegidos (769, hash main × rc1) | **728 iguais, 41 diferentes.** 26 vêm das Fases 2–7 (já documentadas). 15 foram tocados pela Fase 8 (`5e6656e..dfd682b`), todos comparados por AST: fora do JSX, o código é **igual**. Mudanças: paleta/eixos de gráfico, `onKeyDown` chamando o mesmo setter, formatadores pt-BR (`fixoBR`, `formatarPercentualBR`), "—", componente `Seta`, 1 comentário. `git diff 5e6656e..HEAD -- src/features/escala src/lib src/hooks src/app supabase src/features/escala-relatorio` = **vazio** |

### e2e no rc1 integrado, contra as referências "antes"

| Suíte (referência) | Resultado | Diferenças e causa |
|---|---|---|
| f8b Produtividade (Frente B) | login 4/4; estado **4/4** (3/4 na 1ª rodada); interação 7/7 | 85 estados. Rede 104/110/110/32 = Frente B. A falha da 1ª rodada foi a receita por peça da Economia, que oscila (`economico.ts:183`, preexistente) |
| f8c Desvios/Validação (Frente C) | login 4/4; semântico **8/8** (83 estados, 254 requisições idênticas); interação 15/15 | — |
| fase8-d Máquinas/Usuários/Relatórios | login 4, estado 7, gravações 17, medidas 11; comparar antes×rc1 **49/50**, antes2×rc1 **4/4** | 1 = ordem de término do POST `/api/escala/processar` no fluxo 04 (o mesmo caso da Frente D) |
| financeiro (Frente E, refs f8-e) | login 6/6, conteúdo 26/26, gravações 3/3; fase8 **45/45** | A 1ª rodada deu 41/45: o hash de `usuario_permissoes` mudou só pela ordem física das linhas, de uma consulta sem ORDER BY. Linhas reordenadas no banco de teste → 45/45 (dado/ambiente) |
| produtos (ref-produtos) | produtos 10/10, roteiro 6/6, refino 8/9 em dev → **9/9 em `next start`** | Foco "Fechar foto" sob StrictMode do dev (já conhecido) |
| previsão (ref-previsao, `next start`) | previsão **8/21**, tabela 9/9, refino 5/5 | As 13 falhas são todas o bloco "dias": "8.72" → "8,72", "43.58" → "43,58", "34.87" → "34,87". É a Frente A PV8 (`fixoBR`), diferença **esperada e documentada**. Nenhum outro texto difere |
| capacidade (refino 988cc99) | login 5/5, refino **19/19** | — |
| navegação | **34/34** (desktop 13, 1366 5, tablet 6, smartphone 10) | — |
| escala (referencia-tip, `next start`) | login 3/3; estado 4/5; ações 6/6; interação 12/12; gravações 8 iguais / 3 diferentes | Relógio real do servidor. O selo "após M2" virou "após T3" (como registrado na Fase 6). O PDF saiu FINAL porque o teste rodou depois de sexta 18:00, o que muda eventos e relatórios. Código da Escala intocado na Fase 8 |
| apontamento (feat-apontamento refino) | login 5/5, estado **10/10** (1ª rodada 1 falha transitória: banco recriado), gravações **9/9**, toque 5/5, paradas 1/1; comparar refino×rc1 **34/40** | As 6 diferenças têm uma causa só. A RPC de abrir ocorrência usa o horário do **servidor**: às 19h ele está fora de qualquer período cadastrado ("Horário … não está dentro de nenhum período cadastrado", 400). Por isso 07 abre 0 ocorrência, e 08–12 herdam "ocorrências abertas" 2 em vez de 3. Ambiente/relógio; `supabase/` intocado na Fase 8. Problema de harness: `comum.ts` grava `flags-*.sql` no rc1 e lê do caminho fixo do worktree `feat-apontamento`. Contornado copiando o arquivo e depois removendo a cópia; o harness não foi alterado |
| fase7 operação | login 4/4, estado 11/11, gravações 12/12, toque 3/3; comparar **63/64** | `12-relatorios`: instante de geração, `urlVerificacao` (vem do `.env` local) e bytes do PDF. Ambiente |
| fase7 cadastros | login 4, estado 5, gravações 20; comparar **66/66** | — |
| e2e-producao (Fase 7 B, refs 988cc99 r1–r5) | login 8/8; estado **13/24**; interação **28/28** | As 11 divergências estão nas 4 telas que a Fase 8 reorganizou de propósito: Produtividade (B), Desvios e Validação (C), Funcionários (A, FP7: o nome virou botão acessível por teclado). São mudança de ordem, "31.6h" → "31,6 h" e botões a mais. A equivalência dessas telas está provada pelos harnesses próprios f8b/f8c, que comparam multiconjuntos sobre a mesma base. Paradas e Visão geral: idênticas |

### Perfis, responsividade, temas, console e teclado (harness desta frente, banco `fase7fin`)

| Verificação | Resultado |
|---|---|
| Matriz de 9 perfis × 25 rotas | admin 25/25 permitidas. Estouro horizontal **0** em todas. Requisições externas **0** |
| Nenhum R$ sem Financeiro | Custos, Faturamento e BI: **0 "R$"** ("—"). Exceções conhecidas: Funcionários (cadastro) pela URL mostra "R$ 0,00" (**PV1**); Paradas mostra "Custo do tempo ocioso" ao perfil Histórico (**R2**). Por regra: só Custo/hora vê salário e custo/hora (F1/F5); só Produtos vê preço (20 R$, custo "—"); Previsão sem Financeiro vê preço (49 R$) |
| Rede financeira sem Financeiro | só `categorias` (nomes). O perfil só Custo/hora recebe `fixed_costs` (O2, aceito) |
| Responsivo 18 telas × 4 viewports (1920, 1366, 768×1024, 390×844) × 2 temas = 144 | estouro horizontal **0/144**. Alvos de toque < 44 px (768/390): Capacidade 22, Faturamento 24, BI 18, Visão geral 7–12 (selo "Estimativa indisponível" 24 px), Previsão 1 (768). Fica como pendência de acabamento, sem impacto funcional |
| Console | 1 erro em 8/8 combinações, só na Previsão: `<p>` aninhado (`ItensPrevistos.tsx:352`), **igual em origin/main** (preexistente). Nas páginas negadas: 400 em `obter_apontado_real_previsao_por_semana` (operador em /previsao) e 403 em `/api/escala/fechamento/postos` (só Capacidade em /producao-real), não comparados com a main |
| Teclado (Tab, 1366, 18 telas) | 149 alvos alcançados. 5 sem anel no próprio botão (Visão geral, linhas de "Situação da semana"): o anel é desenhado de propósito na **linha** (`tr:has(.pxvg-row-btn:focus-visible)`), não é defeito. Os outros são o indicador do `next dev` |

## 2. Regressões

- **Corrigidas:** nenhuma; não houve commit de correção.
- **Só documentadas (comportamento/regra, não alteradas):** nenhuma nova. Seguem as preexistentes PV1, R2, F1, o selo da Capacidade no 100% e os empates instáveis.
- **Problemas de harness/ambiente registrados:**
  - caminho fixo de `flags-*.sql` no `e2e-apontamento/comum.ts`;
  - porta fixa 54321/54323 nos filtros de rede do f8b/f8c;
  - `fotos-sinteticas.mjs` falha se rodar logo após recriar o banco;
  - dependência do relógio real do servidor na Escala e no Apontamento.

## 3. Módulos (25 do menu + Minha conta + Intelligence + Modo TV + PDF/verificação)

| # | Módulo | Classe | Motivo |
|---|---|---|---|
| 1 | Início | Homologado | A+C 26/26, financeiro 45/45, sem R$ sem Financeiro |
| 2 | Custos mensais | Pendente de decisão | Decisão 2 (perfil só Custo/hora: "—" ou valores) e PV1 (botões de editar/excluir visíveis, bloqueio só no banco) |
| 3 | Funcionários (cadastro) | Pendente de decisão | PV1: "R$ 0,00" pela URL legada para quem não tem permissão |
| 4 | Produtos | Pendente de segurança | e2e 10/10 + 6/6 + 9/9. Aguarda V15-4 / E1-E2 (`sec/v15-ajustes`) |
| 5 | Máquinas | Homologado | fase8-d 49/50 (diferença de ordem de término) + 4/4 |
| 6 | Custo por hora | Homologado | financeiro 45/45; salário visível só por regra (F5) |
| 7 | Faturamento mensal | Pendente de decisão | PV1 (bloqueio próprio na tela legada); alvos < 44 px no toque |
| 8 | Análise de faturamento | Pendente de decisão | PV1 |
| 9 | Previsão semanal | Pendente de segurança | Só a diferença PV8 (vírgula decimal), esperada. Aguarda V15-4 / E1-E2 |
| 10 | Capacidade semanal | Pendente de decisão | refino 19/19. Decisão 3 (tolerância no 100%) e F1 (perfil só Capacidade) |
| 11 | Escala de Produção | Pendente de validação física (tablet) | e2e ok fora das diferenças de relógio |
| 12 | Modo TV | Homologado | Código intocado; abre para os perfis com acesso |
| 13 | Relatórios | Pendente de validação física (tablet) | fase8-d ok; uso no chão de fábrica |
| 14 | Apontamento | Pendente de validação física (tablet) | 34/40, as 6 diferenças por relógio do servidor; toque 5/5 |
| 15 | Apontamentos realizados | Pendente de validação física (tablet) | Retratos idênticos; reabertura 9/9 |
| 16 | Visão geral | Pendente de segurança | Estado idêntico; R2 (custo para Histórico sem Financeiro) |
| 17 | Produtividade | Pendente de segurança | f8b 4/4 + 7/7; R2 |
| 18 | Funcionários (produção) | Homologado | Diferenças só de acessibilidade (FP7) e pt-BR; interação 28/28 |
| 19 | Desvios | Homologado | f8c 8/8, 15/15 |
| 20 | Paradas | Pendente de segurança | Estado idêntico; R2 ("Custo do tempo ocioso" ao Histórico) |
| 21 | Validação da previsão | Homologado | f8c 8/8 |
| 22 | Faltas e Ausências | Pendente de validação física (tablet) | fase7 operação ok; uso em tablet |
| 23 | Dados importados | Homologado | matriz e navegação ok |
| 24 | Usuários | Homologado | fase8-d ok (criar usuário e redefinir senha dependem do Auth real, não exercidos) |
| 25 | Importar dados | Pendente de decisão | PV1 |
| — | Minha conta | Homologado | fase8-d ok |
| — | Sittech Intelligence | Homologado | Sem alteração; 0 requisições externas |
| — | PDF / verificação | Homologado | Código intocado; PDF gerado e verificado (diferenças só de instante, URL e bytes) |

**Contagem:**

| Classe | Quantidade |
|---|---|
| Homologado | 12 |
| Pendente de validação física (tablet) | 5 |
| Pendente de segurança | 5 |
| Pendente de decisão | 6 |
| Bloqueado | 0 |

## 4. Evidências

- **37 imagens numeradas (01–37)** em `C:\dev\Sittech-Fase8\CONSOLIDADO\`, com `LEIA-ME.txt` de legendas. ZIP: `C:\dev\Sittech-Fase8-evidencias.zip` (37 PNG + LEIA-ME), sem scripts e sem arquivos de ambiente.
- Saídas brutas (matriz, responsivo, teclado, logs) ficaram no scratchpad da sessão. Não fazem parte do repositório.
