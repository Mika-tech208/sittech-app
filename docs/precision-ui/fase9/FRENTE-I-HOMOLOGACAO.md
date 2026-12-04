# Fase 9 / Frente I: ambiente privado de homologação

Data: 04/12/2026, das 19:44 às 20:15.

## 1. Resumo para o Mikael

- **Link de teste:** https://sittech-app-git-homolog-precision-ui-sittech.vercel.app
- O link é **privado**. Só abre para quem estiver logado na Vercel com uma conta do time Sittech. Quem não estiver logado é mandado para o login da Vercel: testamos sem login e recebemos "HTTP 302 → vercel.com/sso-api".
- O app de teste usa **só o banco DEV**, com dados fictícios ou anonimizados. Nada do que for feito ali chega à produção.
- **Usuários e senhas de teste:** estão só no arquivo `C:\dev\Sittech-Homologacao\ACESSO-HOMOLOGACAO.txt`, fora de qualquer repositório.
- **GO** para a homologação visual e de fluxos com a rc1. Ficou de fora um item, explicado no §6: gerar a Escala com 16, 25 e 50 pessoas não é possível sem ligar flags.

### Como entrar pelo tablet (uma vez por aparelho)

1. Abra o link acima no navegador do tablet.
2. Aparece a tela da Vercel. Toque em "Continue with GitHub" (ou no método que você usa na Vercel) e entre com a **sua** conta da Vercel.
3. Aparece a tela de login do Sittech. Use um dos e-mails `...@homologacao.sittech.test` e a senha correspondente do arquivo de acesso. Por exemplo, "Supervisão de Produção" para testar como a supervisora.
4. Para trocar de perfil, use o menu da conta (canto superior direito) → "Sair" e entre com outro e-mail de teste.

Esses e-mails não existem de verdade. Nenhum e-mail é enviado.

## 2. Objetivo

Criar um ambiente isolado de homologação da `release/precision-ui-rc1`, com dados sem informação pessoal real. O ambiente não pode afetar a produção (PROD `qcmottqryawyrghdepel`, Vercel Production, `main`).

## 3. O que foi executado

| # | Passo | Resultado |
|---|---|---|
| 1 | Backup do DEV | `C:\dev\backups-dev\dev-antes-homologacao-20261204-1944\`: `public.dump` (1,2 MB), `auth-dados.dump`, `storage-dados.dump` e `supabase_migrations.dump`. Todos com saída 0. |
| 2 | Migrations da main aplicadas no DEV, uma a uma | 5 da `origin/main` f10e322 (20261201110000 até 20261203120000) e depois a V15-4, de `supabase/pendentes/`. Hash git dos 6 arquivos conferido com f10e322: idêntico. Script: `C:\dev\backups-dev\05-homologacao-aplicar-migrations.ps1`; log: `05-homologacao-migrations.log`. |
| 2b | Alinhamento ao PROD | A primeira impressão de segurança deu 55 diferenças. 31 delas foram corrigidas com `06-homologacao-alinhar-prod.sql`, copiando as definições da cópia local de PROD (`sittech_isolado`): função `obter_trechos_ocorrencia_sem_apontamento` (ausente no DEV, usada na tela Paradas), `obter_paradas_producao`, `escala_trg_parametros`, tabela/funções `escala_antecipacoes` (ledger da antecipação), política `apontamentos_producao_select` e revogação de SELECT do service_role em 4 tabelas de custo (como em PROD). |
| 3 | Dados anonimizados | O schema `public` do DEV foi trocado pelos dados de `sittech_e2e_integ_modelo` (cópia de trabalho `sittech_f9_hom_dados`), numa transação única. Mais: salários, custos de funcionário e custos fixos trocados por valores sintéticos; fotos de produto desligadas (`imagem_path` nulo, porque os arquivos não existem no DEV). Nada de `auth` local foi levado. Scripts: `07-homologacao-preparar-dados-local.sql`, `08a-cabecalho.sql`, `08-homologacao-dados-anonimizados.sql` (dump) e `08b-rodape.sql`. |
| 3b | Funcionários e semanas para a Escala | 36 funcionários sintéticos ("Funcionário Teste 01…36"), totalizando **50 ativos**. 3 semanas de teste copiadas da semana 30/11 (6 itens, 5 dias produtivos), com equipe da semana de 16, 25 e 50 pessoas produtivas (ver §6). |
| 3c | Flags | `escala_parametros` ficou **idêntica ao DEV antes da mudança**: 21 chaves conferidas, 0 diferenças. As chaves do modelo, que espelham PROD (por exemplo `wip_modo` ativo), **não** foram levadas. Só `atualizado_por` foi zerado. Nenhuma flag foi ligada. |
| 4 | Contas de teste | 10 contas criadas via Admin API do DEV (§5). As 2 contas que já existiam no Auth do DEV (ids 822631ca…, a27f42df…) foram **desativadas por banimento**, sem apagar nada. |
| 5 | Branch e Vercel | `homolog/precision-ui` = `release/precision-ui-rc1` (c44e6da). Push só desse branch. Na Vercel, 3 variáveis **Preview restritas ao branch `homolog/precision-ui`**: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` (Config) e `SUPABASE_SERVICE_ROLE_KEY` (Secret). Os valores foram passados por stdin, sem eco. O 1º build (`dpl_HWCGH6MhK5ENGQA526MXPgjTYw5J`) começou antes das variáveis e falhou igual ao diagnóstico. O redeploy `dpl_A2P461Rbi8pG3HErNHJ3iRKoWpJw` ficou **Ready** em 1 min. |
| 6 | Proteção | O projeto já tem Vercel Authentication (`ssoProtection = all_except_custom_domains`). Previews e o alias do branch exigem login na Vercel. **Nenhuma configuração do projeto foi alterada.** |
| 7 | Validação no Preview | §4. |

Não configuramos OPENAI, VAPID/push, CRON_SECRET nem RELATORIO_BASE_URL. Sem elas, o app falha fechado: a Intelligence não responde, o push não envia e as rotas de cron respondem 503. Nenhuma outra variável foi necessária para o build.

## 4. Validação (com o admin de teste e outros perfis)

| Verificação | Resultado |
|---|---|
| Acesso sem login Vercel | 302 → login da Vercel (privado) |
| Requisições do navegador, por host (Performance API, após login e navegação) | `…homolog-precision-ui…vercel.app` 68, `zjwcomwjmhsloyxfypax.supabase.co` 22, `vercel.live` 2, **`qcmottqryawyrghdepel`: 0** |
| Bundles JS carregados (31) | 1 contém o ref do DEV e **0 contêm o ref de PROD** |
| Token de sessão | Emissor `https://zjwcomwjmhsloyxfypax.supabase.co/auth/v1`; chave local `sb-zjwcomwjmhsloyxfypax-auth-token` |
| Login (admin) | OK. A tela Início mostra "Administrador (teste)" e 50 funcionários ativos |
| Login com senha errada | Mensagem "E-mail ou senha incorretos." |
| Logout ("Sair") | Volta ao login e o token é removido do navegador |
| **Criar usuário** (tela Usuários, preset "Supervisão de Produção") | OK. No banco: papel `usuario`, ativo, ligado ao Auth, e-mail confirmado, 3 chaves exatas do preset |
| **Redefinir senha** (ícone de chave, pelo admin) | OK. Senha anterior recusada (400), senha nova aceita. Fica registrado na auditoria: "Redefiniu senha" |
| **Troca de senha pelo próprio usuário** ("Minha conta") | OK, com a mensagem "Senha alterada com sucesso". Senha anterior recusada e senha nova aceita |
| Permissões na tela | "Só Produtos": o menu mostra só Produtos. Supervisão: Início e Dados importados (regra existente); a tela Usuários mostra "Acesso restrito". Admin: tudo |
| Permissões no banco (REST com o token de cada perfil; linhas visíveis) | ver tabela abaixo |
| Expiração de sessão | O token de acesso vale **3.600 s (1 h)** e é renovado sozinho pelo refresh token. Teste feito: sessão revogada no Auth do DEV e token marcado como vencido → ao recarregar, o app voltou à tela de login. Não testamos a espera real de 1 h |

Linhas visíveis por perfil (de 20 produtos, 14 custos fixos, 187 custos de funcionário, 53 funcionários, 6.587 apontamentos, 18 previsões, 15 usuários e 23 faturamentos):

| Perfil | produtos | fixed_costs | funcionario_custos | funcionarios | apontamentos | previsoes | usuarios | faturamentos |
|---|---|---|---|---|---|---|---|---|
| admin | 20 | 14 | 187 | 53 | 6587 | 18 | 15 | 23 |
| financeiro | 20 | 14 | 187 | 53 | (*) | 18 | 1 | 23 |
| supervisão | 20 | 0 | 0 | 0 | 6587 | 18 | 1 | 0 |
| operador 1 e 2 | 20 | 0 | 0 | 0 | 6587 | 18 | 1 | 0 |
| só produtos | 20 | 0 | 0 | 0 | 0 (*) | 18 | 1 | 0 |
| só previsão / só capacidade / sem permissões | 20 | 0 | 0 | 0 | 0 | 18 | 1 | 0 |
| só custo por hora | 20 | 14 | 187 | 53 | 0 | 18 | 1 | 0 |

(*) Com contagem exata (`Prefer: count=exact`), a consulta a `apontamentos_producao` levou cerca de 8 s e às vezes dá erro 500 (tempo-limite) para perfis sem acesso a apontamentos. É a mesma política de PROD; a leitura normal, sem contagem, responde 200. É uma observação de desempenho da política e não foi alterada.

## 5. Contas de teste (sem senhas)

Todas usam o domínio não entregável `homologacao.sittech.test`. As senhas foram geradas aleatoriamente (18 caracteres) e estão só no arquivo de acesso.

| E-mail | Perfil | Chaves |
|---|---|---|
| admin@ | Administrador | (papel admin) |
| financeiro@ | Financeiro | financeiro, custo_hora, produtos, previsao, capacidade |
| supervisao@ | Supervisão de Produção | preset do app: producao_real_apontamento, producao_real_apontamentos_realizados, ausencias_funcionarios |
| operador1@ / operador2@ | Operador | mesmas chaves dos 2 operadores reais (do modelo anonimizado) |
| produtos@, previsao@, capacidade@, custohora@ | Só Produtos / Só Previsão / Só Capacidade / Só Custo por hora | 1 chave cada |
| semperm@ | Sem permissões | nenhuma |
| criado.pela.tela@ | conta criada no teste da tela Usuários (Supervisão) | preset Supervisão |

No banco ainda existem perfis do modelo anonimizado sem login: "Admin E2E 2/3", "Operador Integ" e "Inativo E2E". Eles não estão ligados a nenhuma conta do Auth, então ninguém consegue entrar com eles.

## 6. Escala com 16, 25 e 50 funcionários

| Semana (segunda) | Equipe produtiva (`previsao_equipe_semana`) | Itens |
|---|---|---|
| 07/12/2026 | 16 | 6 (cópia de 30/11) |
| 14/12/2026 | 25 | 6 |
| 21/12/2026 | 50 | 6 (inclui 25/12 como dia produtivo, copiado da semana de origem) |

**Gerar a escala não foi possível sem mexer em flag.** O DEV, assim como PROD, está em **modo manual**: `producao_real_modo`, `replanejamento_modo` e `escala_fechamento_fisico_modo` estão "desligado". Prova:
- `POST /api/escala/gerar` (semana 07/12, admin) → **409**, com a mensagem "Escala automática desativada (modo manual)…". Nenhum dia foi gravado: `escala_producao_dias` ≥ 07/12 continua com 0 linhas.
- `POST /api/escala/simular-cobertura` (só leitura, mesmo motor) nas 3 semanas → 200 "INDICADOR TEMPORARIAMENTE INDISPONÍVEL PARA PRODUTO COM ROTAS ALTERNATIVAS". As semanas são posteriores a `produto_unico_planejamento_desde = 2026-11-09`, como em PROD.

Conforme a instrução, paramos aqui. O que dá para testar no tablet com essas semanas: a Previsão e a "equipe da semana" (16/25/50), as listas de funcionários e os cadastros. Uma Escala gerada pelo motor exige ligar `producao_real_modo` (ou outra chave de comando) no DEV. Isso é decisão do agente principal ou do usuário.

## 7. Isolamento: provas

- Esquema do DEV × PROD (`impressao-seguranca.sql` × `esperado-prod/apos-v15-1-v15-4.txt`): 1.327 linhas esperadas. Ao final, **24 diferenças, todas objetos extras só do DEV, explicados**:
  - 15 `trg|…_rotas`: gatilhos do experimento de rotas, **desligados** desde 30/11 (`tgenabled = D`; as funções foram para `arquivo_rotas`);
  - 6 `exec` + 3 `fn` de `produto_etapa_final`, `rls_auto_enable` e `escala_causas_indisponibilidade_semana`: funções do DEV (migrations 20261105160000/20261106110000, que só o DEV tem, e `rls_auto_enable` da plataforma). O app da rc1 não as chama.
  - Nenhuma diferença a menos em relação a PROD: tudo o que PROD tem, o DEV tem igual. A impressão final está em `C:\dev\backups-dev\dev-impressao-seguranca-apos-alinhamento.txt`.
- Dados pessoais, comparados por hash com `sittech_isolado` (sem expor valores): nomes 64/0 coincidências; primeiros nomes 6/0; e-mails 12/0; salários 53/0; custos de funcionário 187/0; custos fixos 14/0. Varredura em **todas** as colunas de texto/json da base carregada procurando os 31 nomes reais: **0 linhas**.
- Faturamentos, preços de venda e os custos já gravados dentro dos apontamentos vêm da cópia anonimizada (valores da empresa, não pessoais). Eles **não** foram trocados: veja o risco R1.
- Variáveis da Vercel: só 3 novas, restritas ao branch `homolog/precision-ui`. Nenhuma variável de Production ou das outras previews foi alterada.
- Cron do DEV: 34 jobs, todos `active = false` (continua desligado). Os workflows do GitHub só rodam por agendamento a partir da branch padrão, então o push do branch de homologação não os dispara.

## 8. O que não foi validado

- A espera real de 1 h até o token expirar (simulamos a expiração, §4).
- O teste no tablet físico (fica com o usuário).
- Escala gerada pelo motor (§6).
- Fotos de produto: os arquivos de PROD não existem no Storage do DEV, então elas foram desligadas nos dados de teste.
- Push, Intelligence e PDF/e-mail do relatório: as integrações reais foram deixadas de fora de propósito.

## 9. Para a rc2: faixa "AMBIENTE DE TESTE"

Hoje não existe nenhuma marcação visual: o Preview tem a mesma cara da produção. Proposta (não aplicada na rc1):
- uma faixa fixa no topo, "AMBIENTE DE TESTE: dados fictícios", exibida quando `NEXT_PUBLIC_SUPABASE_URL` **não** for o ref de PROD (ou quando `NEXT_PUBLIC_VERCEL_ENV !== "production"`);
- a mesma faixa na tela de login.

Seguir as regras da skill `sittech-marca` (cor de alerta existente, sem mudar o design system).

## 10. Riscos

- **R1:** faturamentos, preços e custos gravados nos apontamentos são valores reais da empresa (não pessoais), vindos da cópia anonimizada. O acesso é restrito ao time da Vercel e às contas de teste. Se for preciso, dá para trocar por valores sintéticos num próximo passo.
- **R2:** o DEV fica alterado (dados e contas). O backup completo permite voltar (§11).
- **R3:** a URL do alias é estável. Quando o agente principal mover o branch para a rc2, o mesmo link passa a mostrar a rc2, depois de um novo deploy automático.
- **R4:** a lentidão de `apontamentos_producao` com contagem exata (§4) deve ser olhada com calma, fora desta frente.

## 11. Encerramento (depois da homologação)

1. **Vercel:** remover as 3 variáveis do branch:
   `npx vercel env rm NEXT_PUBLIC_SUPABASE_URL preview homolog/precision-ui --scope sittech --project sittech-app --yes`
   (repetir para `NEXT_PUBLIC_SUPABASE_ANON_KEY` e `SUPABASE_SERVICE_ROLE_KEY`).
2. **GitHub:** apagar o branch remoto: `git push origin --delete homolog/precision-ui`. Os deployments de Preview ficam inacessíveis sem login e podem ser removidos com `npx vercel rm <url> --scope sittech`.
3. **Contas de teste:** desativar (banir) as 11 contas `@homologacao.sittech.test` pela Admin API do DEV (`ban_duration`). Se o DEV for restaurado (passo 4), as linhas de `public.usuarios` voltam ao estado anterior.
4. **Restaurar o DEV (opcional):** com `pg_restore --clean --if-exists -n public` de `dev-antes-homologacao-20261204-1944\public.dump`, e depois `auth-dados.dump` só se for preciso. Atenção: o `public.dump` é anterior às 6 migrations e ao alinhamento. Restaurar volta o esquema ao estado antigo; para manter o esquema novo, restaure só os dados (`--data-only`, depois de truncar).
5. **Contas antigas do DEV:** reativar as 2 contas banidas (ids 822631ca…, a27f42df…) com `ban_duration = "none"`, se forem necessárias.
6. **Apagar:** `C:\dev\Sittech-Homologacao\ACESSO-HOMOLOGACAO.txt` e o banco local `sittech_f9_hom_dados`.

## 12. Arquivos, branches e commits

- Este documento (commit local em `chore/precision-ui-fase0`).
- Fora do repositório, em `C:\dev\backups-dev\`: backup, scripts 05 a 09, log das migrations e impressão final.
- Fora do repositório: `C:\dev\Sittech-Homologacao\ACESSO-HOMOLOGACAO.txt`, com as credenciais.
- Branch remoto: `homolog/precision-ui` → c44e6da (rc1), **sem commits novos**.
- Banco local de trabalho: `sittech_f9_hom_dados`. Foi mantido para reproduzir a carga; apagar no encerramento.

## 13. GO/NO-GO

**GO** para a homologação da rc1 neste ambiente: isolamento provado, dados sem informação pessoal real, contas por perfil, e login, logout, senhas e permissões validados.
**Pendente (decisão):** ligar ou não a Escala automática no DEV para os cenários de 16, 25 e 50 pessoas. Também entra na rc2 a faixa "AMBIENTE DE TESTE".
