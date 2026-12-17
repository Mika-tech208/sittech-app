# rc3 definitiva: bateria final sobre a versão consolidada (17/12/2026)

> **Atualização (17/12/2026, tarde):** o F1 descrito aqui foi corrigido na **rc4 `536a212`** (`RC4-FINAL-17-12.md`). A causa real tinha uma quarta tabela (`funcionario_custos`), descoberta só no Supabase hospedado; por isso a opção (a) foi aplicada com leitura **por coluna**, não da tabela inteira. Esta rc3 fica preservada sem alteração como referência histórica (tag `precision-ui-rc3`).

**Candidata:** `release/precision-ui-rc3` **`ed160b1`**. É a main de produção `7bbb1f9` (Next 16.4.6, D3, R2, V15, PV1, B3, aviso de nova versão, mensagem de acesso, testes e lint) mais o redesign e as mudanças aprovadas só para a rc (D4, D5, margem opção A, A3, perf, modo privado, tabela de Economia).

**Como foi rodada:**
- Tudo rodou sobre esse commit, com `npm ci` próprio. Nenhum resultado de branch anterior foi reaproveitado.
- Ambiente local e isolado: Postgres do WSL, bancos recriados do zero com V15-4 → R2 → B3 → D3, como em PROD.
- Nenhuma chamada a PROD, salvo três leituras só de leitura: a impressão de segurança, os privilégios do F1 e a contagem de contas.

**Evidências:** `C:\dev\Sittech-Fase10\rc3-final-1712\`:
- `unit\`: vitest, tsc, eslint, audit, SQL;
- `RELATORIO-E2E-RC3-FINAL.md`: e2e completo, com a tabela dos 187 itens e dos 28 módulos;
- `a3\`, `responsivo\`, `pdfs\` e as medições de desempenho.

## 1. Resultado em uma linha

**Uma regressão real foi encontrada (F1, §3). Ela bloqueia a publicação da rc3 até haver decisão.** Fora o F1 não há falha final e não há regressão. A publicação geral continua dependendo também do tablet físico e da sua autorização.

## 2. Resultados por bloco

| Bloco | Resultado |
|---|---|
| Testes unitários (vitest completo) | **210 arquivos, 2.679 testes: 2.678 ok, 0 falhas, 1 pulado.** O pulado é o de propósito, "grava o HTML para captura", que só roda com `E2E_FIXTURE_HTML`. |
| Golden master | `golden.test.ts` **31/31**. Escala completa (`src/lib/escala` + `src/features/escala`) **1.479/1.479**. |
| TypeScript (`tsc --noEmit`) | **0 erros** |
| Lint | **35 erros e 40 avisos em 45 arquivos.** É a mesma linha de base da rc3 de 11/12, sem problema novo. Os 35 restantes não são seguros sem mudar comportamento. |
| Build | `next build` (Turbopack, Next 16.4.6) com exit 0, **44/44 páginas**. Na Vercel, o Preview de homologação também ficou pronto. |
| Auditoria de dependências | **Produção:** 3 alertas "high" transitivos (source-map-js via postcss/next; undici e zod via openai). **Total com dev:** 16. O alerta crítico do Next e o alto do sharp foram resolvidos. Fica no backlog T-6, sem atualização geral. |
| Segurança do banco (SQL) | **D3:** 197/197 na base PROD e 197/197 na base PROD+R2. **Ordem com a R2:** 5/5. **Ciclo aplicar/reverter/reaplicar:** 21/21 em cada base. **B3:** 11/11. O teste 01 da D3 falha se rodado com a data de hoje, por depender da data real (T-12). Com a referência fixada em 11/12, numa cópia fora do repositório, passa inteiro. Não alterei o teste. |
| Impressão de segurança de PROD | 1.352 itens, **0 diferenças** contra a de 16/12 depois da D3 |
| Matriz (187 itens) | **167 originais:** 153 testados e aprovados (B26 agora aprovado com a R2), 7 duplicados, 4 dependem de negócio, 2 de validação física, 1 não aplicável. **0 pendentes e 0 falhas finais.** **Itens 168–187:** 16 aprovados, 1 físico, 2 de negócio, 1 de segurança. **Verificações:** 218, das quais 208 aprovadas de primeira. As outras 10 foram refeitas e aprovadas: 5 por expectativa do estado antigo (B11, C35, E10, E13, T1, que refletem mudanças aprovadas já em PROD; refeitas em arquivo novo, sem tocar nos originais) e 5 do D20 por configuração do gateway local. |
| APIs | Sonda HTTP de 43 rotas × 5 perfis no Next 16.4.6: 0 diferenças contra a versão anterior (PUBLICACOES-17-12 §3). Na rc3, todas as rotas protegidas recusam quem não tem permissão. Exceção: F1 (500 em `/api/capacidade/alocacao` para não admin). |
| Matriz de permissões | 19 perfis × 25 rotas = 475 cargas. As 24 rotas protegidas negam **100 %** de quem não tem a permissão. "Dados importados" abre para todos por desenho: é uma página informativa, sem dados. |
| 28 módulos | **Admin:** 25/25 rotas abrem, sem erro de console e sem 5xx. **Perfil típico:** abre o seu módulo. **Ressalva única:** Capacidade para não admin (F1). |
| Responsividade e temas | 9 telas × 4 tamanhos (1440×900, 1024×768, 768×1024, 390×844) × claro/escuro = **72 capturas**. 0 rolagem horizontal, 0 erro de console, 0 requisição externa. |
| Modo privado | 41 telas com o modo ligado: **nenhum valor monetário visível** e os eixos "k" ocultos. |
| PDFs | Revezamento executado (11 págs.) e Escala planejada (2 págs.): PDF válido, SHA-256 igual ao registrado, hash impresso, QR vetorial. A verificação diz "idêntico" para o original e "DIFERENTE" para o alterado (2/2). |
| Preservação dos motores | **Escala e Previsão:** 0 arquivos de lógica alterados (só telas e CSS). O resto da lógica alterada corresponde só ao que foi aprovado (A3, D4, D5, opção A, modo privado, refinos). **Sem diferença não explicada.** |
| Desempenho (rc3 × produção, 3 repetições) | **Carga total das 23 telas:** rc3 **mais rápida**, −3,4 % (CPU 1×) e −8,3 % (CPU 4×). **Clique no menu:** −4,8 % e +3,8 %. **Produtos:** continua mais lenta, +15 % e +29 % (backlog T-2 a T-4). **Chamadas ao banco:** idênticas, 529 = 529. |

## 3. F1: Capacidade quebra para perfis não administradores (regressão da rc3)

**Sintoma.** Para perfis com Capacidade que não são admin, `POST /api/capacidade/alocacao` (a rota da A3, que só existe na rc3) devolve **500**. A tela mostra "Não foi possível calcular a alocação agora." e a alocação não aparece. O admin não é afetado, porque calcula na própria tela.

**Causa.** A rota lê os cadastros com a chave de serviço (`service_role`). Essa chave **não tem permissão de leitura** em `categorias`, `configuracoes_empresa`, `fixed_costs` e `variable_entries`. Isso vem da migration versionada `20260902111835_formalizar_seguranca_dev.sql`.

**PROD, conferido por leitura só de leitura em 17/12:**
- `service_role` sem SELECT nessas 4 tabelas, igual ao banco local;
- **0 contas ativas não admin com Capacidade hoje** (há 3 admin e 2 usuários).
- Se a rc3 fosse publicada hoje, ninguém seria afetado de imediato. Mas qualquer conta que receber esse perfil verá o erro.

**Por que o teste de 11/12 não pegou.** O ambiente local daquele dia não tinha essa restrição de privilégio.

**Opções (decisão sua; nada foi alterado):**

| Opção | O que é | Risco | Recomendação |
|---|---|---|---|
| (a) | Migration pequena dando SELECT nessas 4 tabelas à `service_role` (só o servidor usa essa chave; ela já lê produtos, máquinas, previsões e funcionários) | baixo; mudança de banco, com reversão simples | **recomendada**, aplicada numa janela própria e testada antes no banco isolado e na homologação |
| (b) | Função própria no banco (SECURITY DEFINER) para a rota | médio (código novo) | só se (a) não for aceita |
| (c) | Tirar a A3 da rc3 (voltar à prioridade neutra para não admin) | perde a mudança aprovada | não recomendada |

Depois da correção, reteste: L03, `a3-capacidade` e a varredura do perfil Capacidade.

## 4. Homologação privada atualizada para a rc3

**Banco de teste (DEV `zjwcomwjmhsloyxfypax`):**
- backup antes em `C:\dev\backups-dev\dev-antes-rc3-homologacao-20261217` (public.dump 5,0 MB e dados do Auth);
- aplicadas R2 → B3 → D3 com `05-homologacao-aplicar-migrations.ps1` (mesmos arquivos de PROD; SHA da D3 54774b9f…), com sucesso;
- DEV agora tem o mesmo nível de segurança de PROD.

**Branches:** `homolog/precision-ui` e `release/precision-ui-rc3` atualizadas para `ed160b1` (avanço normal, sem forçar).
- O Preview de homologação ficou **pronto**.
- O Preview da branch `release/precision-ui-rc3` falha no build, como esperado: essa branch não tem chaves.

**Conferido no Preview, com o admin de teste:**
- Início, Relatórios (lista e "Baixar PDF", o que prova que a rota de servidor funciona), Escala, Capacidade e Previsão;
- 0 erros de console;
- **0 requisições a PROD**: só o DEV e a Vercel.

Credenciais e cenários (escalas 16/25/50 pessoas) continuam os mesmos. O perfil Capacidade não admin também verá o F1 na homologação.

## 5. O que NÃO foi testado

- Tablet e celular **reais**: E15, D34, L08 e os 5 módulos operacionais (Escala, Apontamento, Apontamentos realizados, Faltas e Ausências, Relatórios).
- Desempenho com 5 repetições e com o banco de volume (rodado com 3).
- D20 com o login real do Supabase (feito em 11/12 no Preview; hoje só com Auth emulado).
- L15 (motor gerando grade), L17 (antecipação com flags), L20 (Intelligence com chave real) e push real.
