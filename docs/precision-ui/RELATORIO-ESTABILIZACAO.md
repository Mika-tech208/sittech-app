# Sittech Gestão — Estabilização técnica (02/12/2026)

Nada foi publicado: sem push, merge, deploy ou migration, e nenhuma alteração ou flag em produção. Detalhes técnicos nos documentos citados.

## 1. Custos mensais — corrigido no ambiente isolado

- **Correção:** 3 linhas removidas em `SittechApp.tsx`, na branch `fix/custos-mensais` (commit `b787347`).
- **O que ficou de fora:** o patch preparado na Fase 1 também passaria a exibir o aviso "Nome repetido" em Funcionários, onde ele nunca funcionou. Isso seria comportamento novo e ficou fora, como decisão separada.
- **Validação na tela real (Playwright, banco anonimizado):**
  - a aba abre sem erro;
  - os 14 custos fixos aparecem e o total bate com o banco;
  - a edição de um custo fixo é gravada e atualiza o total;
  - o custo pontual é gravado e somado;
  - o perfil sem Financeiro não recebe os dados.
- **Sem regressão:** golden 72/72; o teste que reproduzia o defeito agora comprova a correção.

## 2. Inconsistências de permissão na interface — corrigidas no ambiente isolado

Branch `fix/permissoes-ui-apontamento`, com um commit para cada correção:

| Correção | Commit | Quem vê | Teste |
|---|---|---|---|
| **Excluir apontamento** | `774b60c` | admin ou `producao_real_historico` | ✅ Supervisão não vê o botão, e a RPC chamada direto continua recusando ✅. O admin vê, exclui, e o histórico é gravado ✅ |
| **Reabrir período** | `d90b722` | admin ou `escala_fechamento` | Sem a permissão, aparece uma orientação no lugar do formulário. A recusa do servidor (403) foi confirmada para sem permissão e para supervisão sem `escala_fechamento` ✅. A tela de reabrir com um período CONFIRMADO **não foi testada**: nenhum fechamento chegou a CONFIRMADO com os dados atuais (item 5) |

Nenhuma permissão do banco ou do servidor foi alterada.

## 3. Segurança — etapa 0 em PROD (somente leitura)

PROD e a cópia são **idênticos nos 903 itens de segurança**: políticas, privilégios por tabela e por função, views e RLS. As 15 vulnerabilidades estão presentes em PROD.

Hoje a exposição real se limita às 2 contas operacionais: não há contas inativas nem contas de login sem cadastro.

**Correção da análise anterior:** as 23 exclusões de 04–05/11 **têm histórico**. Todas passaram pela função oficial; a 1ª verificação buscava pela chave que vira nula ao apagar.

**Ação sua:** conferir se o cadastro público está desligado no Supabase de produção (*Authentication → Sign In / Providers → "Allow new users to sign up"*).

**Ordem recomendada:** 1 → 2 → 3. A etapa 3 só depois de publicadas as correções da interface (item 2). Riscos, testes e reversão de cada etapa estão em `seguranca/etapa0-resultado.md`.

## 4. V15 (preço de venda)

**Recomendação: alternativa A1.** O preço passa a ser congelado dentro das funções de lançamento, que ficam protegidas (`SECURITY DEFINER`, com checagem da permissão). Depois disso, revoga-se a leitura direta do preço para quem não tem Financeiro.

Motivos:
- melhor equilíbrio entre menor privilégio, integridade e compatibilidade com o apontamento;
- regra em um só lugar.

Vai em PR próprio de segurança, depois da etapa 3, validado pelo golden e pelo Playwright. Detalhes em `estabilizacao-alteracoes-integracao-v15.md` §3.

## 5. Motores com flags ligadas só na cópia local

O isolamento foi comprovado e os valores originais foram registrados e restaurados (4 de 4).

| Verificação | Resultado |
|---|---|
| Gerar escala | ✅ 208 alocações |
| Sem permissão | 403 ✅ |
| Regerar com fechamento físico ativo | Bloqueado por regra |
| Períodos já iniciados | Idênticos ✅ |
| Fechamento físico (06/11 T2) | Abre ✅; recusa sem apontamentos ✅; grava a contagem ✅ |
| Recálculo do fechamento | O planejador não encontrou plano viável com as pessoas disponíveis, com os dados de hoje. O sistema **protegeu**: não gravou plano inválido e deixou o reenvio. **Não é defeito comprovado** |
| Reabertura | Permissões corretas ✅. Reabertura de período CONFIRMADO não testável com os dados atuais |

Detalhe em `motores-flags-locais.md`.

## 6. Os 14 testes que falhavam

- **13 corrigidos**, alterando só os próprios testes (commit `d235df5`).
- **1 mantido reprovado de propósito:** a validação da Previsão, caso 14. Ele aponta um **possível defeito real**: `Math.floor` transforma 624,999… em 624 no "Possível". Corrigir depende da sua decisão.

## 7. Os 46 erros de lint

| Gravidade | Quantidade |
|---|---|
| Alto | **0** |
| Médio | 18 |
| Baixo | 28 |

Nenhuma correção em massa. Três itens médios a tratar isoladamente, antes da tela correspondente: CoberturaEquipe:145, EscalaProducaoPage:96 e useEscalaTv. Detalhe em `qualidade/lint-classificacao.md`.

## 8. Resultado final dos testes

| Verificação | Resultado |
|---|---|
| Testes unitários | **2.560 de 2.561** (a única falha é o caso 14) |
| Design system | 164/164 |
| Golden + linha de base | 105/105 |
| Playwright | **32/32** em 2 rodadas consecutivas com o banco recriado (3 pulados de propósito) |
| Build | ✅ aprovado |
| Typecheck | 0 erros |

Arquivos protegidos:
- **745 de 755** com hash idêntico.
- **10 alterados por correção autorizada:** 4 de código e 6 de teste, com hash antes e depois documentados.
- Os **14 do adendo** estão idênticos.
- O manifesto original não foi tocado.

## 9. Commits separados (todos locais)

**Para publicação futura** (a partir de `a414a62`, com só o código da correção):
- `fix/custos-mensais`: `b787347`;
- `fix/permissoes-ui-apontamento`: `774b60c` e `d90b722`.

**Só para trabalho e testes** (branch `chore/precision-ui-fase0`, nunca publicar dela):

| Commit | Conteúdo |
|---|---|
| `681a4e0`, `0ea04f4`, `fd2d315` | Cópias das correções, para teste |
| `6b405a8` | Ajustes do design system |
| `d235df5` | Testes corrigidos |
| `77b1917` | Linha de base |
| `9bffb37` | Testes de interface e motores |
| `0807606` | Segurança, etapa 0 |
| `35032ce` | Documentação |

## 10. Autorizações necessárias

1. Publicar `fix/custos-mensais` (PR → Preview → produção).
2. Publicar `fix/permissoes-ui-apontamento`.
3. Conferir o cadastro público no Supabase (ação sua, só leitura).
4. Segurança: etapa 1, depois 2, depois 3 (cada uma com PR e migration revisada).
5. Decidir o `Math.floor` do "Possível" (624 × 625) e o aviso "Nome repetido" em Funcionários.
6. Iniciar a Fase 2 (piloto visual em DEV).

## 11. Recomendação

- **Publicar as correções 1 e 2: GO.** As mudanças são mínimas, estão isoladas em branches próprias e foram testadas na tela, no servidor e no golden, sem tocar banco nem motor. Recomendo publicar Custos mensais primeiro, por ser bug ativo, e permissões em seguida, com rollback instantâneo da Vercel disponível.
- **Segurança: GO para a etapa 1** depois de conferido o cadastro público. A etapa 3 vem só depois das correções de interface publicadas.
- **Piloto visual (Fase 2, Visão geral em DEV): GO condicionado.** Pode começar em DEV assim que as correções 1 e 2 estiverem publicadas. A etapa 3 de segurança deve ser implantada antes de o piloto ir para produção.
