# Fase 10 — Matriz de preservação (167 itens) e investigação de desempenho

> **Atualização de 17/12/2026:** a matriz (agora 187 itens) foi reexecutada sobre a rc3 `ed160b1` (`RC3-FINAL-17-12.md`) e sobre a **rc4 `536a212`** (`RC4-FINAL-17-12.md`). Esta página guarda a rodada original da rc2 como referência.

Candidata avaliada: `release/precision-ui-rc2` @ `7126828` (sem alteração nela).
Comparação de desempenho: `main` @ `f10e322`.
Ambiente: banco local anonimizado (`sittech_f10_mat_a` = modelo + V15-4 + perfis de teste), build de produção (`next start`), portas 3105/3106/54326/54337.
Nada foi feito em PROD, DEV ou Preview. Nada foi enviado ao GitHub.

## 1. Resumo para decisão

**Matriz (item 4):** os 167 itens foram exercidos na tela (ou, em 3 casos, por varredura/teste unitário). Nenhum item falhou na rodada final. Revisão de 11/12 (tarde): C35 corrigido, D20 testado, matriz ampliada para 187 itens.

| Classificação (167 itens originais) | Itens |
|---|---|
| Testado e aprovado | 152 — inclui C35 (aprovado depois da correção, §1.1) e D20 (Auth emulado, §1.2) |
| Duplicado (com referência ao teste equivalente) | 7 — B13, B20, B35 (= B1); C21, C31, D8, D23 (= C1). Cada um também foi exercido no seu próprio teste. |
| Dependente de autorização de negócio | 4 — A15, B12, D7, E23 |
| Dependente de segurança | 1 — B26 (resolvido pelo R2; retestar quando o R2 for aplicado) |
| Dependente de validação física (tablet) | 2 — E15 (medidas de toque), D34 (notificação push real) |
| Não aplicável | 1 — E30 (fora do redesign por definição; mesmo assim exercida) |
| Testável e pendente | 0 |
| **Total** | **167** |

**Matriz atualizada (187 itens):** as 16 funcionalidades do inventário ORIGINAL da Fase 0 que não estavam na matriz foram exercidas e aprovadas. Elas passam a ser os itens 168–183 (§4.1). Os itens 184–187 registram 4 funcionalidades do inventário que não puderam ser executadas aqui: L08 (física), L15 e L17 (negócio) e L20 (segurança).

**Desempenho (item 5):** a rc2 é mais lenta que a main por três motivos medidos:
1. o menu pré-carrega ~18 rotas a cada tela;
2. a fonte Archivo (304 KB) e o CSS em 9 arquivos são carregados em toda tela;
3. as telas têm muito mais elementos (Produtos: 3.440 contra 499).

Banco e servidor **não** são a causa: as chamadas de dados são idênticas (529 = 529) e o tempo de resposta do servidor é igual.

Uma otimização segura foi aplicada na branch local `perf/rc2-seguro` (commit `0933deb`; aprovada para a rc3, conforme a coordenação): desliga o pré-carregamento automático do menu.
- Resultado: **−11 % no total com CPU normal e −19 % com CPU 4× mais lenta (simula tablet)**.
- O texto das 23 telas e as chamadas de dados continuam idênticos.
- Ela recupera cerca de 58 % (CPU 1×) e 84 % (CPU 4×) da diferença para a main.
- O resto exige mudanças estruturais, registradas no backlog técnico (§5.5) e não aplicadas.

**Navegação depois do perf (pedido de 11/12):** o clique no menu nos 9 módulos mais usados ficou igual ao da rc2: soma +0,2 % com CPU 1× e +0,6 % com CPU 4×. O Apontamento ficou mais rápido. Não houve piora significativa (§5.4).

### 1.1 C35 — modo privado (corrigido)
**Decisão (11/12):** a `fix/modo-privado-eixos` (`2453616`) foi aprovada como correção de segurança e entra na rc3. A branch está pronta, local e sem push.
- **Problema (igual na main `f10e322`):** no modo privado ainda apareciam:
  - os eixos dos gráficos em milhares ("65k", "130k"): 1 gráfico no Início e 3 na Análise de faturamento;
  - o lucro/hora da Capacidade (texto montado fora do `formatBRL`);
  - os custos extras no modal de exclusão/unificação de funcionário (mesmo motivo).
- **Correção:** branch local `fix/modo-privado-eixos` sobre a rc2, commit `2453616`, 4 arquivos.
  - No modo privado esses pontos mostram "••••" / "R$ ••••".
  - A escala do gráfico, os dados e as fórmulas não mudam.
- **Provas:**
  - Varredura com o modo privado ligado (admin, financeiro e só-financeiro × 24 telas, abas, rótulos SVG e tooltips com o mouse): nenhum valor visível. Na rc2 eram 24 marcas de eixo.
  - Com o modo privado desligado, o texto das 23 telas é idêntico ao da rc2.
  - Testes unitários: 2.625 aprovados.
- **Perfis sem Financeiro:** a varredura de 8 perfis (sem modo privado) não achou valor em gráfico, eixo ou tooltip. Os R$ que aparecem em texto seguem as permissões de cada perfil, iguais às da main:
  - preço para quem tem Produtos/Previsão;
  - custos para Custo por hora/Funcionários;
  - custo ocioso para Histórico (B26/R2).
- **Observação (igual na main):** depois de ligar o modo privado no Início e navegar pelo menu, os valores continuam ocultos, mas o botão da nova tela volta a dizer "Ocultar valores". O indicador fica incoerente; não há vazamento.

### 1.2 D20 — criação real de usuário
- **Onde rodou:** ambiente isolado local.
- **O que é real e o que é emulado:**
  - Não há GoTrue/Docker no PC.
  - Por isso o "admin" do Auth foi emulado no gateway local de testes (cria/atualiza/apaga a conta em `auth.users` do banco local).
  - Todo o resto é a aplicação real: rota `/api/admin/usuarios`, perfil, permissões, auditoria, login e redefinição de senha.
- **Resultado (5 verificações):**
  - criação pela tela → HTTP 201, perfil e permissão gravados, conta criada e auditoria "Criou usuário";
  - e-mail repetido recusado na tela e na API (400);
  - o novo usuário entra com a senha inicial e só acessa o que a permissão dá;
  - redefinir senha → 200, e o login com a nova senha funciona;
  - desativar pela tela funciona; depois a conta foi apagada e as contagens voltaram a 22/22.
- **Não executado:** o teste com o GoTrue real no DEV (conta `@homologacao.sittech.test`). Criar conta no DEV exige confirmação direta do usuário, e o escopo desta fase era "nada em DEV". Fica para quando o usuário autorizar diretamente.
- **Atualização 11/12 (noite):** a instrução do usuário, repassada pela coordenação, foi "testar a criação real de usuário exclusivamente no ambiente isolado, utilizando uma conta controlada. Não criar usuários de teste em produção." O teste acima já cumpre isso:
  - ambiente isolado local;
  - uma conta controlada, apagada no fim;
  - zero contato com PROD.
- **Atualização 11/12 (noite) — D20 com o Auth real, autorizada por escrito pelo Mikael:** uma conta controlada `d20-teste@homologacao.sittech.test` (só permissão Previsão) criada pela tela de Usuários no Preview de homologação (banco DEV). Resultados:
  - cadastro pela tela OK; auditoria "Criou usuário";
  - login real OK; Previsão abre; Produtos, Custo por hora e Capacidade mostram "Acesso restrito";
  - API de administração chamada com o token desse usuário: **403** (bloqueio real, não só visual);
  - redefinir senha pelo admin: auditoria "Redefiniu senha"; senha antiga recusada ("E-mail ou senha incorretos"), nova aceita;
  - desativar: marcado "Inativo", auditoria "Desativou usuário"; a sessão aberta foi derrubada ao recarregar;
  - remoção no fim (DEV, 1 transação): perfil, permissões e conta de autenticação apagados; 0 identidades, 0 tokens, 0 sessões órfãs. Ficaram só as 3 linhas de auditoria (registro legítimo e imutável do teste);
  - nenhum e-mail enviado (a criação usa confirmação automática, a redefinição é direta).
  - Observação de UX (sem mudança): ao entrar com conta desativada, a mensagem é "Não encontramos um perfil vinculado a essa conta." — correta no efeito, pouco clara no texto.

### 1.3 B26
Fica resolvido pelo R2 (aprovado; aplicação prevista para 15/12, a coordenação avisa). Retestar assim que o R2 for aplicado: o perfil só Histórico não deve ver "Custo ocioso" em Paradas (hoje vê, por exemplo, 1 valor na semana de teste).

**Retestado em 16/12/2026 08:58 — CONCLUÍDO.** Banco local = matriz + R2 + B3 (= PROD de 16/12), app = main 5bdcf7f (em PROD). Em Paradas, o perfil só Histórico recebe `custo_hora_operacao_vigente` nulo nas 2 linhas da RPC e o cartão "Custo do tempo ocioso" mostra **N/A** (não zero); o admin continua vendo **R$ 19,03** (2/2 linhas com custo). Capacidade perdida (443 peças) igual nos dois perfis. Teste: `docs/precision-ui/fase10/b26/matriz-b26.e2e.ts` (1/1 aprovado). Em PROD não há usuário só com Histórico; a regra do banco foi conferida no smoke da R2 de 15/12 (não admin: 42501 nas colunas de custo).

## 2. Como foi testado

- 199 verificações automatizadas (Playwright) em 19 perfis de teste, com banco recriado do zero antes da rodada final; cada verificação grava a evidência em `e2e-f10/resultados/itens-consolidado.json` (pasta de trabalho local, não versionada).
- Varredura de 19 perfis × 25 rotas: nenhuma chamada a endereço externo; os erros de console encontrados (400 em `obter_apontado_real_previsao_por_semana` para quem não tem Previsão e 403 em `/api/escala/fechamento/postos`) existem igualmente na main.
- Testes unitários da rc2: 203 arquivos, 2.625 testes aprovados, 1 ignorado.
- Onde a regra depende de flags desligadas em PROD (fechamento físico, reabertura), as flags foram ligadas **só no banco local** e restauradas com verificação.
- Testes com horário real (atraso em aberto, desativação de funcionário) rodaram com o relógio real; os demais com o relógio fixo em 01/12/2026 10:30.

### Comportamentos encontrados que são iguais na main (não são regressão da rc2)
- Custo por hora: "Horas produtivas do grupo" aparece sem formatação (ex.: `2684.7333333333336h/mês`).
- Modo privado: eixos dos gráficos em "k" visíveis (C35) — também na main; **corrigido** na `fix/modo-privado-eixos` (§1.1).
- Usuário inativo vê "Não encontramos um perfil vinculado a essa conta." (o banco esconde o próprio perfil inativo), não a frase de "usuário desativado".
- Mensagens de erro do formulário de usuário (senha curta, último administrador) só aparecem com o formulário aberto.
- Intelligence: Esc com o cursor no campo de pergunta não fecha o painel; com o foco fora, fecha.
- Capacidade: o perfil SÓ Capacidade vê o interruptor de máquina habilitado, mas o banco recusa a gravação e a tela avisa "Não foi possível salvar a previsão dessa semana." (perfil com Previsão grava normalmente).
- Perfil Produtos vê o preço ("Valor recebido"); a main mostrava também "custo R$ 0,00 · margem 100%" nas rotas — a rc2 não mostra custo/margem (melhora já prevista).
- Início com dados (20 a 22 chamadas): a tela às vezes refaz 2 leituras (previsões e máquinas indisponíveis) — acontece nas duas versões.

## 3. Funcionalidades do inventário original que faltavam na matriz

| ID | Funcionalidade (inventário Fase 0) | Resultado na rc2 |
|---|---|---|
| L01 | Produtos: cabeçalho por lucro/hora, aviso para quem não vê custo, formulário (foto inválida recusada), criar com "12,5", pausar/retomar, excluir com confirmação | aprovado (3 verificações) |
| L02 | Previsão semanal: cards, navegação de semana, meta de faturamento (erro com margem > 91 %), novo item grava, simulação não grava, "Exportar PDF" baixa `programacao-{semana}.html`, WIP/cobertura no estado atual | aprovado (7) |
| L03 | Capacidade semanal: semana, máquinas da semana, Parada aberta trava o interruptor, navegação, interruptor grava e volta (0 → 1 → 0) | aprovado (3) |
| L04 | Escala: estado vazio, "Gerar escala" devolve 409 "modo manual" (igual PROD), recursos, GERAR PDF | aprovado (4) |
| L05 | Modo TV sem R$ e mensagem para perfil sem acesso | aprovado |
| L06 | Apontamento: 22 máquinas, outro período, registrar produção, sem produção, encerrar e abrir parada | aprovado (5) |
| L07 | Visão geral industrial: 6 atalhos; "Ver produtividade" leva as datas na URL; nada grava | aprovado |
| L09 | Sittech Intelligence: só com Histórico; Ctrl+K; sugestões; sem chave → "temporariamente indisponível" | aprovado (ver Esc acima) |
| L10 | Menu lateral recolhe/expande (lembra) e gaveta no celular | aprovado |
| L11 | Endereços antigos `?aba=` | aprovado |
| L12 | Páginas `/dev/*` devolvem 404 em produção | aprovado (5 × 404) |
| L13 | PWA (manifest e service worker só com push) | aprovado |
| L14 | Sair volta ao login | aprovado |
| L16 | Fechamento físico / FECHAR PERÍODO ausentes com o modo manual (igual PROD) | aprovado |
| L18 | Página pública de verificação: PDF íntegro "idêntico", alterado "DIFERENTE" | aprovado |
| L19 | APIs de push, Escala e Intelligence recusam sem login (401/403) | aprovado (8 APIs) |
| L08 | Notificação push real de ocorrência no aparelho | **não executado** — validação física (aparelho + chave VAPID) |
| L15 | Escala com grade gerada pelo motor | **não executado** — motor desligado (modo manual, igual PROD); depende de autorização de negócio |
| L17 | Antecipação / funcionários necessários com flags ligadas | **não executado** — flags desligadas por decisão; fora desta fase |
| L20 | Intelligence respondendo com chave real | **não executado** — exige chave externa; não configurada por regra de segurança |

## 4. Tabela completa da matriz (167 itens originais + 20 acrescentados = 187)

### 4.0 Itens originais (1–167)

Legenda: "Testado e aprovado" = a funcionalidade foi exercida na rc2 e o resultado conferiu (tela e, quando grava, banco). Mudanças já aprovadas da rc2 aparecem na evidência: G1 (confirmação ao excluir), PV1 (páginas antigas bloqueadas sem permissão), B2 ("—" sem custo pessoal), H4 (texto do ponto de equilíbrio), G2 (vírgula decimal).

| Item | Funcionalidade (matriz Fase 7) | Classificação | Evidência na rc2 |
|---|---|---|---|
| T1 | Login / recuperação de senha / LoginScreen em modo "Carregando…" enquanto os hooks carregam | Testado e aprovado | 2 verificação(ões) ✓ — sem link "Esqueci minha senha" (D18 preservado): true; inativo vê: "Não encontramos um perfil vinculado a essa conta." |
| T2 | AcessoNegado com "Acesso restrito" / "Você não tem permissão para acessar esta área." quando fa… | Testado e aprovado | 1 verificação(ões) ✓ — AcessoNegado: 'Acesso restrito' + 'Você não tem permissão para acessar esta área.' (sem permissões em /produtos, /maquinas, /custo-hora) |
| T3 | Modo privado: todo valor de formatBRL vira "R$ ••••"; quantidades e % não mascaram; sem persist… | Testado e aprovado | 1 verificação(ões) ✓ — R$ antes 15, depois 0 numéricos; eixo do gráfico com milhares (ex.: "65k") visível no modo privado: 3 marcas |
| T4 | Tema claro/escuro (localStorage.sittech-theme, padrão escuro, sem flash) | Testado e aprovado | 1 verificação(ões) ✓ — tema: padrão escuro, troca grava localStorage.sittech-theme, script anti-flash no <head> |
| T5 | Card "Meta semanal" do menu só com financeiro (valor = previsto da semana se > 0, senão meta pe… | Testado e aprovado | varredura 19 perfis × 25 rotas: card 'Meta semanal R$' só em admin/financeiro/só-financeiro (24 rotas cada) |
| T6 | Trilha/título da página e chave abaAtiva repassada ao menu | Testado e aprovado | 1 verificação(ões) ✓ — trilha/título por página e item ativo do menu (aria-current=page) |
| T7 | Nunca mostrar "R$ 0,00" no lugar de valor oculto: usar AvisoPrecoOculto / "—" (regra V15) | Testado e aprovado | varredura: 'R$ 0,00' só em zeros reais (Realizado legado 0; custo 2016 = 0); oculto aparece como aviso/'—' |
| T8 | Preço de venda lido **só** via src/lib/precoVenda.ts (views); item com precoOculto nunca grava … | Testado e aprovado | 1 verificação(ões) ✓ — 10 leituras pelas views, 0 diretas (V15-4 aplicada no banco local: leitura direta daria 403) |
| T9 | Leitura sequencial dos hooks no monólito (tela só sai de "Carregando…" quando todos terminam) | Testado e aprovado | 1 verificação(ões) ✓ — tela fica em 'Carregando…' enquanto um hook (faturamentos) não termina; auditoria não segura a tela (igual na main) |
| A1 | Rota / (aba inicio) e redirecionamento para /producao-real de quem não tem financeiro e tem pro… | Testado e aprovado | 1 verificação(ões) ✓ — rota /: sem financeiro e com apontamento → redireciona para /producao-real (operador e supervisão); com financeiro fica |
| A2 | Gate do painel financeiro = podeVerPainelFinanceiro (admin ou financeiro) — mesma regra do card… | Testado e aprovado | 1 verificação(ões) ✓ — gate do painel financeiro = admin ou financeiro (soFinanceiro vê; produtos/previsão não) |
| A3 | Sem Financeiro: AvisoPrecoOculto + "Funcionários ativos" + "Produtos cadastrados"; nenhum R$, n… | Testado e aprovado | 1 verificação(ões) ✓ — produtos: func ativos '—'; previsao: func ativos '—'; semperm: func ativos '—'; custohora: func ativos '17' |
| A4 | Saudação "Bem-vindo de volta, {nome}." | Testado e aprovado | 1 verificação(ões) ✓ — saudação 'Bem-vindo de volta, {nome}.' |
| A5 | Lucro líquido do mês com cor por margem (<0 vermelho, <20% amarelo, ≥20% verde), margem % e var… | Testado e aprovado | 1 verificação(ões) ✓ — lucro R$ x, margem conferida |
| A6 | Faturamento bruto do mês + variação vs mês anterior | Testado e aprovado | 1 verificação(ões) ✓ — faturamento bruto do mês + variação vs mês anterior |
| A7 | Imposto = 9% do bruto | Testado e aprovado | 1 verificação(ões) ✓ — R$ x |
| A8 | Custo total ("fixos e pessoal") = custo func. + custo fixo **do snapshot do mês** (faturamentos… | Testado e aprovado | 1 verificação(ões) ✓ — R$ x |
| A9 | Ponto de equilíbrio/mês = (fixos ativos + funcionários ativos atuais)/0,91; textos "atingido" /… | Testado e aprovado | 1 verificação(ões) ✓ — R$ x |
| A10 | Meta semanal = previsto da semana (se > 0) senão custo/(1−0,09−0,20)/(52/12); legendas distinta… | Testado e aprovado | 2 verificação(ões) ✓ — R$ x |
| A11 | Gráfico "Tendência dos últimos meses" (6 meses, bruto e lucro) | Testado e aprovado | 1 verificação(ões) ✓ — gráfico 'Tendência dos últimos meses' com 6 meses (Jul/26…Dez/26), bruto e lucro |
| A12 | Semana atual: Previsto, Realizado (itens realizados manuais legados), Ponto de equilíbrio seman… | Testado e aprovado | 1 verificação(ões) ✓ — R$ x |
| A13 | Outros indicadores: Funcionários ativos, Custo total funcionários, Custo/hora empresa, Produtos… | Testado e aprovado | 1 verificação(ões) ✓ — func 17, produtos 16, custo/hora R$ x igual ao da tela Custo por hora |
| A14 | Estados vazios: "sem dados lançados"; "Ainda não tem faturamento lançado pra {mês}. Lance na ab… | Testado e aprovado | 1 verificação(ões) ✓ — listas vazias simuladas no navegador) — sem dados lançados: true |
| A15 | Separar o nome do Início ("Visão geral" no cabeçalho, D13) do módulo Visão geral industrial — *… | Autorização de negócio | 1 verificação(ões) ✓ — nome do Início: cabeçalho 'Início' (trilha Gestão e inteligência / Início), distinto de 'Visão geral' industrial; rota / mantida · nome 'Início' × 'Visão geral' — decisão pendente; rc2 mostra 'Início' |
| B1 | Gate producao_real_historico | Testado e aprovado | 1 verificação(ões) ✓ — gate producao_real_historico: hist/admin abrem; supervisão e sem permissão veem Acesso restrito |
| B2 | Parâmetros de URL dataInicial (padrão hoje−6), dataFinal (hoje), produtoId, maquinaId, operacao… | Testado e aprovado | 1 verificação(ões) ✓ — URL dataInicial/dataFinal lidas na montagem (campos e RPC) |
| B3 | Filtros: Data inicial, Data final, Período, Máquina, Produto, Operação, Funcionário; "Filtrar"/… | Testado e aprovado | 1 verificação(ões) ✓ — filtros Data inicial/final, Período, Máquina, Produto, Operação, Funcionário; Filtrar/Limpar; Limpar volta à URL (D11) |
| B4 | Busca automática inicial pelas RPCs obter_indicadores_producao + obter_paradas_producao com os … | Testado e aprovado | 1 verificação(ões) ✓ — p_data_final,p_data_inicial,p_funcionario_id,p_maquina_id,p_operacao_id,p_periodo_id,p_produto_id |
| B5 | 8 abas: Resumo geral · Evolução diária · Máquinas · Produtos · Operações · Funcionários · Paret… | Testado e aprovado | 1 verificação(ões) ✓ — 8 abas na ordem |
| B6 | Resumo: Produção acabada (última etapa) e por produto, Produção processada, Refugo, Qualidade, … | Testado e aprovado | 1 verificação(ões) ✓ — Resumo: produção acabada, processada, refugo, qualidade, performance, disponibilidade, OEE, paradas, capacidade perdida, períodos, sem produção |
| B7 | Percentuais agregados = Σ numerador / Σ denominador (nunca média de %) | Testado e aprovado | 1 verificação(ões) ✓ — percentuais agregados Σnum/Σden: OEE do resumo ≠ média simples das máquinas (conferido na tela) + testes unitários |
| B8 | Tabelas por grupo: colunas rótulo, Prod. acabada, Performance, Disponib., Qualidade, OEE, Parad… | Testado e aprovado | 1 verificação(ões) ✓ — 22 máquinas em ordem alfabética |
| B9 | Pareto: manuais + automáticas; clique mostra máquinas por minutos desc | Testado e aprovado | 1 verificação(ões) ✓ — Manutenção → 3 máquinas, minutos em ordem decrescente (99, 98, 15) |
| B10 | Economia: Custo operacional total, Custo médio/peça produzida, Custo médio/peça boa, Custo do t… | Testado e aprovado | 1 verificação(ões) ✓ — Economia: custo operacional total, custo médio/peça produzida e boa, custo do tempo parado, impacto do refugo |
| B11 | Economia por produto + "Possível restrição operacional (estimativa)"; colunas Receita/peça, Mar… | Testado e aprovado | 1 verificação(ões) ✓ — hist: sem Receita/Margem; com custo operacional (R2 não aplicado) |
| B12 | Título da página "Indicadores de Produção" × menu "Produtividade" (D6) — manter ou decidir | Autorização de negócio | 1 verificação(ões) ✓ — título 'Indicadores de Produção' × menu 'Produtividade' (D6 mantido) · título 'Indicadores de Produção' × menu 'Produtividade' mantido (D6) — decidir |
| B13 | Gate producao_real_historico | Duplicado | 1 verificação(ões) ✓ — gate producao_real_historico · repete B1 (mesmo gate); exercido também |
| B14 | Janela estrutural (~56 dias) numa única busca; recorte client-side | Testado e aprovado | 1 verificação(ões) ✓ — 56 dias, 1 chamada(s) |
| B15 | Filtros client-side: Tipo (Todos, Produtividade, Paradas, Qualidade, Sem produção, Economia, Fl… | Testado e aprovado | 1 verificação(ões) ✓ — filtros client-side Tipo/Severidade/Produto/Máquina |
| B16 | Ordenação: severidade → recência (operacional primeiro) → impacto em R$ → persistência | Testado e aprovado | 1 verificação(ões) ✓ — 55 desvios; crítico 14, atenção 24, informativo 17 — em ordem de severidade |
| B17 | Cards de resumo + "Fila de atenção" expansível; vazio "Nenhum desvio identificado no filtro atu… | Testado e aprovado | 1 verificação(ões) ✓ — cards de resumo + 'Fila de atenção' expansível |
| B18 | Detalhe: "Ver na Produtividade" / "Ver em Paradas" / "Ver em Funcionários" propagando dataInici… | Testado e aprovado | 1 verificação(ões) ✓ — botões: Ver em Paradas, Ver em Funcionários; destino: /producao-real/paradas?dataInicial=2026-11-30&dataFinal=2026-12-01&maquinaId=<id> |
| B19 | Desvio margem_deteriorou (incidente e efeito) só para quem vê preço | Testado e aprovado | 1 verificação(ões) ✓ — admin menciona margem: true; hist: não |
| B20 | Gate producao_real_historico | Duplicado | 1 verificação(ões) ✓ — gate producao_real_historico · repete B1; exercido também |
| B21 | URL dataInicial (padrão hoje−13), dataFinal, produtoId, maquinaId, operacaoId | Testado e aprovado | 1 verificação(ões) ✓ — padrão 18/11–01/12 (hoje−13) |
| B22 | Filtros server-side (datas, Período, Máquina, Produto, Operação, Funcionário) + Origem (Manual/… | Testado e aprovado | 1 verificação(ões) ✓ — filtros server-side + Origem (Manual/Ocorrência) client-side; Limpar zera a origem e volta à URL |
| B23 | RPCs obter_indicadores_producao, obter_paradas_producao, obter_trechos_ocorrencia_sem_apontamen… | Testado e aprovado | 1 verificação(ões) ✓ — RPCs obter_indicadores_producao, obter_paradas_producao, obter_trechos_ocorrencia_sem_apontamento |
| B24 | 7 abas: Resumo · Pareto · Evolução e tendência · Recorrência · Por máquina/operação/produto · S… | Testado e aprovado | 1 verificação(ões) ✓ — 7 abas |
| B25 | Detalhado: Data, Período, Máquina, Produto, Motivo, Origem, Minutos, Custo ocioso, Cap. perdida… | Testado e aprovado | 1 verificação(ões) ✓ — 0 linhas, minutos em ordem decrescente |
| B26 | "Custo ocioso" visível a producao_real_historico (R2) | Segurança | 1 verificação(ões) ✓ — comportamento atual) · custo ocioso (R$) visível ao perfil só Histórico — resolvido pelo R2 (aprovado); RETESTAR quando o R2 for aplicado |
| B27 | "Valor não realizado", "Impacto econômico estimado", valor por trecho e impactoEconomico do Res… | Testado e aprovado | 1 verificação(ões) ✓ — 'Valor não realizado' e impacto econômico só para quem vê preço (admin sim, hist não) |
| B28 | Impacto econômico estimado separado do resumo; marcado parcial quando faltam dados; nunca apres… | Testado e aprovado | 1 verificação(ões) ✓ — impacto econômico separado, marcado como estimativa/parcial, nunca como faturamento real |
| B29 | Gate previsao **e** producao_real_historico (menu e página) | Testado e aprovado | 1 verificação(ões) ✓ — gate previsao E producao_real_historico (menu e página): histprev abre; hist e previsão não |
| B30 | Semana atual (sem seletor); histórico dos últimos 14 dias | Testado e aprovado | 1 verificação(ões) ✓ — janela 15 dias (2026-11-17…2026-12-01) |
| B31 | Texto "Com o que já produzimos e a capacidade que ainda resta, vamos cumprir a previsão desta s… | Testado e aprovado | 1 verificação(ões) ✓ — texto explicativo exato |
| B32 | Estados: Concluído, No ritmo, Atenção, Inviável teoricamente, Sem estimativa, Indicador indispo… | Testado e aprovado | 1 verificação(ões) ✓ — estados Concluído, No ritmo, Atenção, Inviável teoricamente, Sem estimativa, Indicador indisponível |
| B33 | Capacidade provável com pecasInteiras (não perder peça por arredondamento) | Testado e aprovado | teste unitário pecasInteiras.test.ts (vitest: 2.625 testes OK) |
| B34 | Abas "Produtos programados" e "Recursos e evidências"; nada grava | Testado e aprovado | 1 verificação(ões) ✓ — abas 'Produtos programados' e 'Recursos e evidências'; nada grava |
| B35 | Gate producao_real_historico | Duplicado | 1 verificação(ões) ✓ — gate producao_real_historico · repete B1; exercido também |
| B36 | Dados da janela operacional até hoje (sem filtro de data na UI) | Testado e aprovado | 1 verificação(ões) ✓ — 2026-11-23…2026-12-01 |
| B37 | URL produtoId, maquinaId, operacaoId → aviso "Filtrado a partir de um desvio (contexto preserva… | Testado e aprovado | 1 verificação(ões) ✓ — URL produtoId/maquinaId/operacaoId → aviso 'Filtrado a partir de um desvio (contexto preservado).' |
| B38 | Abas Merecem atenção · Destaques positivos · Lista de funcionários (alfabética); cards de resum… | Testado e aprovado | 1 verificação(ões) ✓ — 0 funcionários em ordem alfabética |
| B39 | Amostra mínima 5 períodos / 100 min (funcionário) e 3 / 60 min (par); comparação contextualizad… | Testado e aprovado | 1 verificação(ões) ✓ — amostra mínima e comparação contextualizada (texto 'não é ranking'/amostra) |
| B40 | Linha de margem no detalhe só para quem vê preço | Testado e aprovado | 1 verificação(ões) ✓ — linha de margem no detalhe só para quem vê preço |
| B41 | Rótulo do menu "Funcionários (produção)" (integração) — não confundir com o cadastro | Testado e aprovado | 1 verificação(ões) ✓ — rótulo do menu 'Funcionários (produção)' distinto do cadastro 'Funcionários' |
| C1 | Menu só com financeiro; **a página não tem gate** (D8) — se a Frente colocar AcessoNegado, usar… | Testado e aprovado | 1 verificação(ões) ✓ — soFinanceiro: abre; semperm: bloqueado; custohora: bloqueado; produtos: bloqueado |
| C2 | Navegação de mês ‹ {Mês Ano} › | Testado e aprovado | 1 verificação(ões) ✓ — navegação ‹ {Mês Ano} › |
| C3 | "Total do mês" = fixo ativo + pontual do mês; "fixo R$ · pontual R$" | Testado e aprovado | 1 verificação(ões) ✓ — Total do mês = fixo ativo + pontual; 'fixo R$ · pontual R$' |
| C4 | Custo fixo: Descrição ("Ex: Aluguel do galpão"), Categoria (select + "+ Criar nova categoria…")… | Testado e aprovado | 1 verificação(ões) ✓ — custo fixo: campos, categoria, '+ Novo custo fixo', 'Adicionar fixo', 'Cancelar'; grava em fixed_costs |
| C5 | Por linha fixa: Pausar/Retomar (⏸/▶, "Pausar (não conta mais nos totais)", otimista), Editar (✎… | Testado e aprovado | 1 verificação(ões) ✓ — G1) |
| C6 | Custo pontual: placeholder "Ex: Conserto da fresadora"; "Adicionar"/"Salvar alterações"; Editar… | Testado e aprovado | 1 verificação(ões) ✓ — custo pontual: placeholder, categoria nova, Adicionar/Salvar alterações, Editar, Excluir |
| C7 | Validação: descrição e valor obrigatórios (sem mensagem); trava de duplo envio | Testado e aprovado | 1 verificação(ões) ✓ — validação: vazio não grava; clique duplo grava uma vez |
| C8 | Ordenação: fixos por created_at; pontuais por maior valor; categorias por maior total | Testado e aprovado | 1 verificação(ões) ✓ — ordenação: fixos por created_at; pontuais por maior valor; categorias por maior total |
| C9 | Estados: "Carregando…", "Nenhum custo fixo cadastrado ainda.", "Nenhum custo pontual em {mês}."… | Testado e aprovado | 1 verificação(ões) ✓ — estados: badge 'pausado'; 'Nenhum custo pontual em {mês}.' e 'Sem dados neste mês.' (mês sem lançamentos) |
| C10 | Erros: "Não foi possível carregar os custos.", "…categoria não encontrada.", "Não foi possível … | Testado e aprovado | 1 verificação(ões) ✓ — erro de carga: 'Não foi possível carregar os custos.' (fixed_costs devolvendo 500) |
| C11 | Mês gravado como AAAA-MM-01 em variable_entries; categoria resolvida por nome | Testado e aprovado | 1 verificação(ões) ✓ — mês gravado como AAAA-MM-01; categoria resolvida por nome |
| C12 | Pontuais **não** entram no custo/hora | Testado e aprovado | 1 verificação(ões) ✓ — R$ x = R$ x (iguais) |
| C13 | Lista renderiza com custo fixo cadastrado (D1 corrigido em #30 — teste de regressão) | Testado e aprovado | 1 verificação(ões) ✓ — lista renderiza com custo fixo cadastrado (D1 corrigido em #30) |
| C14 | Gate custo_hora | Testado e aprovado | 1 verificação(ões) ✓ — gate custo_hora: custohora abre; financeiro-só e sem permissão: Acesso restrito |
| C15 | Períodos de trabalho (início/fim type=time, grava a cada mudança em periodos) | Testado e aprovado | 1 verificação(ões) ✓ — períodos: início/fim type=time gravam a cada mudança em periodos |
| C16 | Dias úteis no mês (grava a cada tecla em configuracoes_empresa, D19) | Testado e aprovado | 1 verificação(ões) ✓ — dias úteis gravam a cada tecla em configuracoes_empresa |
| C17 | Indicadores: Horas produtivas/dia, Duração média do período, Horas por funcionário/mês, Funcion… | Testado e aprovado | 1 verificação(ões) ✓ — custo/hora R$ x = (custo func. + fixos) ÷ (h/dia × dias úteis × funcionários) — conferido |
| C18 | Custo por operação: ativos, média mensal/hora, total do grupo, horas do grupo, cada funcionário… | Testado e aprovado | 1 verificação(ões) ✓ — formato horas do grupo: '2684.7333333333336h/mês' |
| C19 | Fórmulas: custo mensal = salário + Σ extras; custo/hora individual = mensal/(horas/dia × dias ú… | Testado e aprovado | 1 verificação(ões) ✓ — R$ x |
| C20 | Estados/erros: "Sem funcionários cadastrados.", "Não foi possível salvar o período.", "Não foi … | Testado e aprovado | 1 verificação(ões) ✓ — estados/erros: 'Não foi possível salvar o período.' (periodos PATCH 500) |
| C21 | Menu só financeiro; página sem gate (D8) — idem C1 | Duplicado | 1 verificação(ões) ✓ — menu só financeiro; rc2 (PV1) bloqueia sem permissão · idem C1; exercido também |
| C22 | Navegação ‹ › de mês; clique numa linha do histórico troca o mês | Testado e aprovado | 1 verificação(ões) ✓ — navegação ‹ › e clique numa linha do histórico troca o mês |
| C23 | Cabeçalho "Lucro líquido do mês" (cor por margem) + "% · bruto R$" | Testado e aprovado | 1 verificação(ões) ✓ — cabeçalho 'Lucro líquido do mês' + '% · bruto R$' |
| C24 | Lançamentos: Data (DatePicker), Valor, Descrição opcional ("Ex: NF 1234 - Cliente X"); "+ Novo … | Testado e aprovado | 1 verificação(ões) ✓ — G1) |
| C25 | Data e valor obrigatórios; trava de duplo envio; **chave de idempotência por tentativa** (upser… | Testado e aprovado | 1 verificação(ões) ✓ — data e valor obrigatórios; duplo clique grava 1; chave de idempotência por tentativa |
| C26 | Custos do mês (snapshot): Nº de funcionários, Custo funcionários total, Custo fixo total — cada… | Testado e aprovado | 1 verificação(ões) ✓ — após preencher, valores atuais do sistema gravados; depois restaurados |
| C27 | Resultado: Faturamento bruto, Imposto (9%), Custo total, Lucro líquido e % | Testado e aprovado | 1 verificação(ões) ✓ — resultado: bruto, imposto 9%, custo total, lucro e % |
| C28 | Histórico mensal: Mês, Bruto, Custo total, Lucro, % (mês crescente; só meses com receita ou cus… | Testado e aprovado | 1 verificação(ões) ✓ — 24 meses, de Outubro de 2016 a Dezembro de 2026 |
| C29 | Estados: "Nenhum lançamento em {mês}.", "Nenhum mês lançado ainda.", descrição vazia → "Faturam… | Testado e aprovado | 1 verificação(ões) ✓ — estados: descrição vazia → 'Faturamento'; 'Nenhum lançamento em {mês}.' |
| C30 | Mudar a data do lançamento pode movê-lo de mês | Testado e aprovado | 1 verificação(ões) ✓ — mudar a data do lançamento move de mês |
| C31 | Menu só financeiro; página sem gate (D8) — idem C1 | Duplicado | 1 verificação(ões) ✓ — menu só financeiro; rc2 (PV1) bloqueia sem permissão · idem C1; exercido também |
| C32 | Filtros "Todo o período" / "Um mês específico" (MonthPicker) / "Intervalo de meses" (inverte se… | Testado e aprovado | 1 verificação(ões) ✓ — filtros Todo o período / Um mês específico / Intervalo de meses (inverte se De > Até) |
| C33 | Cards: Faturamento acumulado (+ "N mês(es) lançado(s)"), Lucro acumulado (+ margem média **simp… | Testado e aprovado | 1 verificação(ões) ✓ — R$ x |
| C34 | Gráficos: Bruto × Custo; Lucro por mês (cor por margem); Margem % com faixas 0/20%; Composição … | Testado e aprovado | 1 verificação(ões) ✓ — gráficos: Bruto × Custo, Lucro por mês, Margem %, Composição, Nº de funcionários, Custo médio, pizza por categoria; alternância Barra/Linha/Área |
| C35 | Eixos em "k" não mascaram no modo privado (comportamento atual) | Testado e aprovado (após correção) | 1 verificação(ões) ✓ · na rc2 o eixo 'k' aparecia no modo privado (igual à main); corrigido na branch local fix/modo-privado-eixos (2453616): eixos '••••'; varredura de todos os gráficos/tooltips/rótulos sem nenhum valor |
| C36 | Estados: "Lance alguns meses na aba "Faturamento mensal" pra ver os gráficos aqui." / "Nenhum m… | Testado e aprovado | 1 verificação(ões) ✓ — estado vazio do filtro: 'Nenhum mês lançado dentro do período selecionado.' (relógio 2016, mês sem dados) |
| C37 | Sem exportação (não adicionar sem pedido) | Testado e aprovado | 1 verificação(ões) ✓ — sem exportação (nenhum botão Exportar/CSV/Baixar) |
| D1 | Gate maquinas | Testado e aprovado | 1 verificação(ões) ✓ — gate maquinas: perfil só Máquinas abre; sem permissão bloqueado |
| D2 | Campos Nome ("Ex: Rosqueadeira 3"), Operação (select + "+ Criar nova operação…") | Testado e aprovado | 1 verificação(ões) ✓ — grava |
| D3 | "+ Nova máquina", "Adicionar máquina"/"Salvar alterações", "Cancelar"; por linha "⏸ Pausar"/"▶ … | Testado e aprovado | 1 verificação(ões) ✓ — G1) |
| D4 | Clique na linha expande "produtos que usam"; badge "pausada", "{n} produto(s)" | Testado e aprovado | 1 verificação(ões) ✓ — badge 2 = 2 produtos listados na expansão (banco: 2) |
| D5 | Ordenação por nome | Testado e aprovado | 1 verificação(ões) ✓ — 50 máquinas |
| D6 | Estados/erros: "Nenhuma máquina cadastrada ainda.", "Nenhum produto usa essa máquina ainda — …"… | Testado e aprovado | 1 verificação(ões) ✓ — …' e recusa de excluir máquina em uso |
| D7 | Defeitos D3/D4 do inv. 01 (operação vazia no estado; formulário limpa em erro) preservados salv… | Autorização de negócio | 1 verificação(ões) ✓ — mensagem 'operação não encontrada': true; gravou: 0/ · defeito D3 do inv. 01 preservado de propósito (salvar sem operação → mensagem, nada grava) — corrigir só com decisão |
| D8 | Menu funcionarios; página sem gate (D8) — idem C1 | Duplicado | 1 verificação(ões) ✓ — menu funcionarios; rc2 (PV1) bloqueia sem permissão; só Funcionários abre · idem C1; exercido também |
| D9 | Cabeçalho "Custo funcionários / mês" (ativos) + "N funcionário(s) ativo(s)" | Testado e aprovado | 1 verificação(ões) ✓ — cabeçalho 'Custo funcionários / mês' (ativos) + 'N funcionário(s) ativo(s)' |
| D10 | Campos Nome ("Ex: João"), Salário base, Operação (+ criar), Custos extras (descrição/valor, "+ … | Testado e aprovado | 1 verificação(ões) ✓ — campos Nome, Salário base, Operação, Custos extras; prévia 'Total mensal (salário + extras)' |
| D11 | "+ Novo funcionário", "Salvar funcionário"/"Salvar alterações", "Cancelar"; Duplicar (⧉ → "(cóp… | Testado e aprovado | 1 verificação(ões) ✓ — cópia gravada (qtd/salário/ativa/custos) = 1/2000/true/1 |
| D12 | Admin: "DESATIVAR FUNCIONÁRIO"/"REATIVAR FUNCIONÁRIO" (modal com data/hora efetiva SP, não futu… | Testado e aprovado | 1 verificação(ões) ✓ — nada alterado) — simulação exibida (true), nenhuma linha alterada pela simulação; data futura e anterior ao cadastro recusadas; desativado e reativado |
| D13 | Filtros Ativos (padrão) / Inativos / Todos com contagem; inativo somente leitura ("Funcionário … | Testado e aprovado | 1 verificação(ões) ✓ — 5 inativos sem ✎/⧉ (a frase "Funcionário inativo: o cadastro é somente leitura…" é a guarda do hook useFuncionarios, inalcançável pela tela — igual na |
| D14 | Itens de custo sem descrição/valor descartados; custos substituídos por inteiro (delete + inser… | Testado e aprovado | 1 verificação(ões) ✓ — itens de custo sem descrição/valor descartados; custos substituídos por inteiro |
| D15 | Custo mensal e custo/hora Sittech por card (mesmas fórmulas de C19) | Testado e aprovado | 1 verificação(ões) ✓ — card R$ x = Custo por hora |
| D16 | Gate papel === "admin" ("Acesso restrito" para os demais); chaves usuarios/auditoria sem efeito… | Testado e aprovado | 1 verificação(ões) ✓ — gate papel admin: chave 'usuarios' sem efeito na tela (D9 preservado) |
| D17 | Campos Nome, E-mail (desabilitado na edição), Papel, Senha inicial (só criação, ≥ 6), permissõe… | Testado e aprovado | 1 verificação(ões) ✓ — campos Nome, E-mail (desabilitado na edição), Papel, permissões por grupo + atalho 'Supervisão de Produção' (oculto para admin) |
| D18 | "+ Novo usuário", "Criar usuário"/"Salvar alterações", "Cancelar"; por linha Redefinir senha (�… | Testado e aprovado | 1 verificação(ões) ✓ — editar permissões grava usuario_permissoes; Desativar/Ativar; Redefinir senha (🔑 + Confirmar) |
| D19 | Mensagens exatas: "Preenche nome e e-mail.", "Já existe um usuário com esse e-mail.", "Não é po… | Testado e aprovado | 1 verificação(ões) ✓ — guardas OK (admin1 continua ativo e admin); mensagens visíveis com o formulário fechado: reset senha curta 0, desativar último admin 0 (o erro só é de |
| D20 | APIs POST /api/admin/usuarios e /reset-senha (Bearer + admin); auditoria "Criou/Editou/Ativou/D… | Testado e aprovado (Auth emulado) | 6 verificação(ões) ✓ · criação real pela tela no ambiente isolado: HTTP 201, perfil+permissão+conta, auditoria 'Criou', e-mail repetido recusado (400), login do novo usuário, redefinir senha (200) e login com a nova, desativar e apagar (22→22). O admin do Auth foi emulado no gateway local (sem GoTrue/Docker no PC); GoTrue real não exercido |
| D21 | Lista por nome; badges papel/"inativo"; e-mail, "criado em", "último acesso" | Testado e aprovado | 1 verificação(ões) ✓ — 22 usuários em ordem; 'último acesso 30/11/2026' aparece quando o banco tem a data (o login local não grava ultimo_acesso) |
| D22 | Registro de atividade: últimos 30 de auditoria "{quem} — {ação} ({afetado})" + data/hora; vazio… | Testado e aprovado | 1 verificação(ões) ✓ — {ação} ({afetado})' — 16 linhas na auditoria |
| D23 | Menu só admin; página sem gate (D8) — idem C1 | Duplicado | 1 verificação(ões) ✓ — menu só admin; rc2 (PV1) bloqueia página sem permissão · idem C1; exercido também |
| D24 | Backup: "Gerar backup" → JSON em textarea (clique seleciona), "Copiar", "Baixar arquivo" sittec… | Testado e aprovado | 1 verificação(ões) ✓ — chaves: fixedCosts,variableEntries,categorias,operacoes,funcionarios,periodos,diasUteis,diasUteisSemana,faturamentos,produtos,maquinas,previsoes; arqu |
| D25 | Texto "A restauração de backup não está disponível nesta versão…" | Testado e aprovado | 1 verificação(ões) ✓ — texto 'A restauração de backup não está disponível nesta versão…' |
| D26 | Importar funcionários Nome;Operação;SalárioBase;Item1:Valor1;... (cria operação); "{n} funcioná… | Testado e aprovado | 1 verificação(ões) ✓ — importar funcionários; '{n} funcionário(s) importado(s).' / 'Nenhuma linha válida…'; cria operação |
| D27 | Importar dados mensais AAAA-MM;NºFunc;CustoFunc;CustoFixo; "{n} mês(es) importado(s)." | Testado e aprovado | 1 verificação(ões) ✓ — importar dados mensais; '{n} mês(es) importado(s).' |
| D28 | Importar faturamento AAAA-MM-DD;Valor;Descrição; "{n} lançamento(s) importado(s)." | Testado e aprovado | 1 verificação(ões) ✓ — importar faturamento; '{n} lançamento(s) importado(s).' |
| D29 | Linha a linha, sem pré-visualização, sem desfazer, sem detecção de duplicata (não adicionar com… | Testado e aprovado | 1 verificação(ões) ✓ — linha a linha, sem pré-visualização/desfazer/detecção de duplicata |
| D30 | Visível a quem tem qualquer permissão de Produção Real; placeholder "De onde vieram os dados, e… | Testado e aprovado | 1 verificação(ões) ✓ — menu: só quem tem permissão de Produção Real; pela URL o placeholder sem dados abre para todos (igual à main) |
| D31 | Abre pelo menu do usuário; mostra Nome, e-mail, papel ("Administrador"/"Usuário") | Testado e aprovado | 1 verificação(ões) ✓ — abre pelo menu do usuário; mostra Nome, e-mail e papel |
| D32 | Troca de senha: Senha atual, Nova senha ("mínimo 4 caracteres"), Confirmar; fluxo reautentica →… | Testado e aprovado | 1 verificação(ões) ✓ — cor da mensagem rgb(69, 196, 175) |
| D33 | Mensagens: "Senha atual incorreta.", "A nova senha precisa ter pelo menos 4 caracteres.", "As s… | Testado e aprovado | 1 verificação(ões) ✓ — mensagens: senha atual incorreta, < 4, não coincidem |
| D34 | Notificações: "Ativar/Desativar notificações" ("Aguarde..."), texto explicativo e texto de não … | Validação física | 1 verificação(ões) ✓ — Notificações push não estão configuradas neste ambiente. · botão e textos OK; push real exige aparelho + chave VAPID (sem chave no ambiente local) |
| D35 | "Fechar" / "Salvar nova senha"; clique no fundo fecha (hoje sem Esc — se adicionar Esc, registr… | Testado e aprovado | 1 verificação(ões) ✓ — Esc fecha: false |
| E1 | Gate producao_real_apontamentos_realizados | Testado e aprovado | 1 verificação(ões) ✓ — gate producao_real_apontamentos_realizados: supervisão abre; operador (apontamento+histórico) e sem permissão bloqueados |
| E2 | Busca automática dos **100 mais recentes** (data desc, hora_lancamento desc); aviso "Mostrando … | Testado e aprovado | 1 verificação(ões) ✓ — busca automática dos 100 mais recentes (data desc, hora_lancamento desc) + aviso |
| E3 | Linha "dd/mm/aaaa · período · máquina", indicador de Performance, pill "Apontado"/"Sem produção… | Testado e aprovado | 1 verificação(ões) ✓ — 01/12/2026 · M2 · Etiquetadora 15 Performance 22,9% APONTADO Conector 1" (Produto Único) · Funcionário 02 · 800 un. (ref |
| E4 | Filtros (recolhível): Data inicial/final, Período, Máquina, Produto, Funcionário (inclui inativ… | Testado e aprovado | 1 verificação(ões) ✓ — 28 linhas em 01/12 (= banco); 21 opções de funcionário (inativos do banco presentes: 3/3) |
| E5 | Nomes de funcionário pela view funcionarios_elegibilidade (sem salário) | Testado e aprovado | 1 verificação(ões) ✓ — supervisão: 1 leitura(s) de funcionarios com salário, todas devolvidas vazias pelo banco (RLS) |
| E6 | Resumo: Status + performance, Produto, Funcionário, Produzido, Refugo, Tempo parado, Observação… | Testado e aprovado | 1 verificação(ões) ✓ — 'Tempo parado' e 'Observação' só aparecem quando há valor (código: tempoParadoTotal > 0) |
| E7 | Editar produção: produto elegível na data, funcionário (ativos + original inativo), quantidade,… | Testado e aprovado | 1 verificação(ões) ✓ — editar produção: motivo da alteração obrigatório; máquina/data/período fixos; RPC editar_apontamento_producao grava histórico |
| E8 | Editar sem produção (5 motivos, descrição se Outro, motivo da alteração); link "Na verdade houv… | Testado e aprovado | 1 verificação(ões) ✓ — editar sem produção (5 motivos) + motivo da alteração; link 'Na verdade houve produção neste período →' |
| E9 | "Transformar em produção realizada" só com producao_real_apontamentos_realizados (só nesse sent… | Testado e aprovado | 1 verificação(ões) ✓ — sem produção em 01/12: 11 → 10 |
| E10 | "Excluir apontamento" **só com producao_real_historico**; confirmação "Tem certeza … Esta ação … | Testado e aprovado | 1 verificação(ões) ✓ — 'Excluir apontamento' só com producao_real_historico; confirmação exata; exclui |
| E11 | Período confirmado: "REABRIR PERÍODO" (motivo 3–500, janela 60 min) **só com escala_fechamento*… | Testado e aprovado | 1 verificação(ões) ✓ — fechamento: REABRIR PERÍODO (motivo) e salvar — reaberturas gravadas: 1; quantidade 290 → 291 |
| E12 | "REGULARIZAR APONTAMENTOS ANTERIORES" só com escala_fechamento_excecao; modal completo (datas l… | Testado e aprovado | 1 verificação(ões) ✓ — datas liberadas: há |
| E13 | Mensagens de erro traduzidas (permissão de excluir/converter, "já foi excluído", "já é uma prod… | Testado e aprovado | 1 verificação(ões) ✓ — via RPC direta e tela — id 82120f72… |
| E14 | Sem exportação, sem tela de histórico de alterações (não adicionar sem pedido) | Testado e aprovado | 1 verificação(ões) ✓ — sem exportação e sem tela de histórico de alterações |
| E15 | Medidas de toque da Fase 6 (linhas ≥ 64 px, filtros 56 px, REGULARIZAR e "Filtrar" 64 px) | Validação física | 1 verificação(ões) ✓ — linha 64.78125, regularizar 64, filtros 56, filtrar 64 · medido no navegador (linha 64,8 px, filtros 56, botões 64); falta o dedo no tablet real |
| E16 | Gate ausencias_funcionarios (tela e, agora, INSERT/UPDATE no banco) | Testado e aprovado | 1 verificação(ões) ✓ — gate ausencias_funcionarios (tela; INSERT no banco recusado para quem não tem) |
| E17 | Lista com filtros Funcionário, Tipo; "Filtrar", "Mês atual"; vazio "Nenhuma ausência encontrada… | Testado e aprovado | 1 verificação(ões) ✓ — lista com filtros Funcionário, Tipo; 'Filtrar', 'Mês atual'; vazio 'Nenhuma ausência encontrada no período.' |
| E18 | Registrar (1 dia / lote): Funcionário, Data, "Dias que serão criados (um registro por dia)", Ti… | Testado e aprovado | 1 verificação(ões) ✓ — tipos: Falta dia inteiro, Atraso, Saída antecipada, Saída durante expediente, Atestado, Falta justificada, Falta não justificada, Outro |
| E19 | Atraso em aberto ("ainda não chegou"; início "Início da manhã"/"Após o almoço"; só hoje — "Atra… | Testado e aprovado | 1 verificação(ões) ✓ — atraso em aberto ('ainda não chegou'; só hoje) |
| E20 | "FUNCIONÁRIO CHEGOU" (só hoje), "INFORMAR HORÁRIO DE CHEGADA", "Registrar chegada" | Testado e aprovado | 1 verificação(ões) ✓ — chegada informada às 09:15 gravada (chegada_manual); 'FUNCIONÁRIO CHEGOU' fechou o segundo atraso (em aberto restantes: 0) |
| E21 | Corrigir início do atraso (motivo obrigatório) e Editar ausência (motivo obrigatório) | Testado e aprovado | 1 verificação(ões) ✓ — editar ausência com motivo obrigatório |
| E22 | Resumo do período: Horas previstas, perdidas, disponibilidade; por funcionário | Testado e aprovado | 1 verificação(ões) ✓ — resumo do período: horas previstas, perdidas, disponibilidade; por funcionário |
| E23 | Sem ação de excluir (não adicionar sem pedido); cada gravação dispara recálculo da Escala | Autorização de negócio | 1 verificação(ões) ✓ — gatilho presente; semanas com escala no banco: 3 (escala automática desligada, como em PROD) → eventos gerados: 340 (correto: sem escala não há o que  · gatilho de recálculo presente; recálculo real só com escala automática religada (hoje desligada em PROD) |
| E24 | Gate escala_relatorios (tela, API e RLS) | Testado e aprovado | 1 verificação(ões) ✓ — gate escala_relatorios (tela e API) |
| E25 | Seção "RELATÓRIOS DE REVEZAMENTO"; colunas Semana/Tipo/Código/Versão/Status/Gerado em/Cobertura… | Testado e aprovado | 1 verificação(ões) ✓ — seção 'RELATÓRIOS DE REVEZAMENTO' e colunas |
| E26 | Filtros Ano, Tipo, Status, busca (placeholder "ESC-EXEC-2026-44 ou 26/10/2026", máx. 60) | Testado e aprovado | 1 verificação(ões) ✓ — busca inexistente → 0 linhas |
| E27 | Paginação "‹ Anterior" / "Próxima ›"; "Versões (N)"/"Ocultar versões" | Testado e aprovado | 1 verificação(ões) ✓ — versões abertas |
| E28 | "Gerar nova versão" com window.confirm "Gerar uma NOVA versão … A vN atual não é alterada." e d… | Testado e aprovado | 1 verificação(ões) ✓ — SITTECH_Revezamento_2026-11-23_a_2026-11-29_v2.pdf |
| E29 | Baixar PDF com nome SITTECH_{Revezamento | Testado e aprovado | 1 verificação(ões) ✓ — "SITTECH_Revezamento_2026-11-23_a_2026-11-29_v2.pdf"; hash confere; relatório da semente sem arquivo no storage local (em memória) → HTTP 500 (limite  |
| E30 | Página pública de verificação e conferência local do SHA-256 **não** fazem parte do redesign (m… | Não aplicável | 1 verificação(ões) ✓ — Relatório válido · fora do redesign por definição (página pública e conferência local mantidas); mesmo assim exercida |

### 4.1 Itens acrescentados à matriz (168–187) — funcionalidades do inventário original da Fase 0

| Item | Funcionalidade (inventário original da Fase 0) | Classificação | Evidência na rc2 |
|---|---|---|---|
| 168 (L01) | Produtos (lista por lucro/hora, aviso de custo oculto, formulário, criar/pausar/excluir) | Testado e aprovado | 3 verificação(ões) ✓ — 16 ativos; admin ordenado por lucro/hora; perfil Produtos com aviso, vê só o preço (18 valores 'Valor recebido'), sem custo/margem |
| 169 (L02) | Previsão semanal (cards, semana, meta de faturamento, itens, simulação, exportar, WIP/cobertura) | Testado e aprovado | 7 verificação(ões) ✓ —  |
| 170 (L03) | Capacidade semanal (máquinas da semana, Parada trava interruptor, navegação, gravação) | Testado e aprovado | 3 verificação(ões) ✓ — sem R$; cards de capacidade/alocação: indisponíveis (há produto único com rotas alternativas — regra atual) |
| 171 (L04) | Escala de Produção (estado vazio, gerar = 409 no modo manual, recursos, GERAR PDF) | Testado e aprovado | 4 verificação(ões) ✓ — Nenhuma escala gerada para esta semana. Use “Gerar escala” — ela distribui a equipe produtiva entre os postos selecionados na Prev |
| 172 (L05) | Modo TV (sem R$; mensagem sem acesso) | Testado e aprovado | 1 verificação(ões) ✓ —  |
| 173 (L06) | Apontamento (grade, outro período, registrar, sem produção, paradas) | Testado e aprovado | 5 verificação(ões) ✓ — 22 máquinas |
| 174 (L07) | Visão geral industrial (atalhos com datas; nada grava) | Testado e aprovado | 1 verificação(ões) ✓ — 6 atalhos (Ver produtividade → / Ir para apontamento → / Ver validação da previsão → / Ver → / Ver → / Ver desvios →); 'Ver produt |
| 175 (L09) | Sittech Intelligence (gatilho, Ctrl+K, sugestões, sem chave) | Testado e aprovado | 1 verificação(ões) ✓ — resposta sem chave OpenAI: A Intelligence está temporariamente indisponível.; Esc com foco no campo deixa o painel aberto (1) — ig |
| 176 (L10) | Menu lateral (recolher/expandir; gaveta no celular) | Testado e aprovado | 1 verificação(ões) ✓ —  |
| 177 (L11) | Endereços antigos ?aba= | Testado e aprovado | 1 verificação(ões) ✓ — prVisaoGeral: placeholder; prParadas: placeholder; xyz: outro; previsao: outro |
| 178 (L12) | Páginas /dev/* = 404 em produção | Testado e aprovado | 1 verificação(ões) ✓ — 404,404,404,404,404 |
| 179 (L13) | PWA (manifest, service worker) | Testado e aprovado | 1 verificação(ões) ✓ —  |
| 180 (L14) | Sair | Testado e aprovado | 1 verificação(ões) ✓ —  |
| 181 (L16) | Fechamento físico ausente no modo manual | Testado e aprovado | 1 verificação(ões) ✓ —  |
| 182 (L18) | Página pública de verificação do PDF | Testado e aprovado | 1 verificação(ões) ✓ — idêntico'; arquivo alterado → 'DIFERENTE' — SITTECH_Revezamento_2026-11-23_a_2026-11-29_v2.pdf (v2) |
| 183 (L19) | APIs recusam sem login (push, Escala, Intelligence) | Testado e aprovado | 1 verificação(ões) ✓ — /api/push/notify-ocorrencia 403; /api/escala/gerar 403; /api/escala/reprocessar 403; /api/escala/relatorios 403; /api/escala/wip 4 |
| 184 (L08) | Notificação push real de ocorrência no aparelho | Validação física | não executado (ver §3) |
| 185 (L15) | Escala com grade gerada pelo motor | Autorização de negócio | não executado (ver §3) |
| 186 (L17) | Antecipação / funcionários necessários com flags ligadas | Autorização de negócio | não executado (ver §3) |
| 187 (L20) | Intelligence respondendo com chave real | Segurança | não executado (ver §3) |

## 5. Investigação de desempenho (main × rc2)

### 5.1 Método
- Mesmo banco local para as duas versões, build de produção (`next start`), usuário administrador, janela 1440 × 900, sem cache (cada carga em navegador novo — é o pior caso, primeira visita).
- 23 telas × 2 versões × CPU 1× e 4× × **5 repetições** = 460 cargas por comparação, alternando a ordem das versões a cada rodada. Valor mostrado: mediana [mínimo–máximo].
- "Pronto" = conteúdo da tela visível e rede parada. Também medidos: tempo de resposta do servidor (TTFB), quantidade e tamanho de JS/CSS/fontes/imagens, pré-carregamentos (RSC), chamadas de dados (REST/RPC), nós da página (DOM), tempo de script, de layout e de estilo (Chrome) e quantidade de renderizações do React (commits).
- Os números absolutos diferem dos da Fase 9 (outra máquina e outro método), mas a direção é a mesma: Fase 9 mediu total 5,8 → 6,4 s e Produtos 143 → 276 ms.

### 5.2 Resultado main × rc2

| Medida (soma das 23 telas) | main | rc2 | Diferença |
|---|---|---|---|
| Tempo até "pronto", CPU 1× | 4.871 ms | 5.986 ms | +23 % |
| Tempo até "pronto", CPU 4× | 17.910 ms | 23.180 ms | +29 % |
| Produtos, CPU 1× | 193 ms [183–197] | 316 ms [305–320] | +64 % |
| Produtos, CPU 4× | 675 ms [658–681] | 1.285 ms [1.281–1.321] | +90 % |
| Chamadas de dados (REST/RPC) | 529 | 529 | igual |
| Resposta do servidor (TTFB) | 73 ms | 73 ms | igual |
| Pré-carregamentos de rota (RSC) | 232 | 346 | +49 % |
| Arquivos JS / bytes | 478 / 9,5 MB | 597 / 10,7 MB | +25 % / +13 % |
| Arquivos CSS | 23 (1 por tela) | 201 (9 por tela) | ×9 |
| Fontes por tela | 47 KB (1 arquivo) | 304 KB (2 arquivos; Archivo variável) | ×6,5 |
| Nós da página (DOM) | 9.977 | 16.283 | +63 % |
| Tempo de layout (Chrome) | 600 ms | 1.245 ms | ×2 |
| Tempo de estilo | 99 ms | 143 ms | +44 % |
| Tempo de script | 1.647 ms | 1.691 ms | +3 % |
| Renderizações do React (commits) | 433 | 452 | +4 % |

**Leitura:** banco, servidor e renderizações do React praticamente não mudaram. O custo extra vem do navegador: baixar e processar mais arquivos (pré-carregamento do menu, CSS dividido, fonte grande) e montar páginas maiores (layout dobrou).

**Produtos em detalhe:** 3.440 nós contra 499 na main. Os maiores grupos: 575 textos só para leitor de tela (`px-sr-only`), 402 + 402 rótulos de metas por período em cada etapa (`pxpr-et__meta`), 268 elementos de ícones SVG. Layout 90 ms contra 27 ms; JS 496 KB contra 286 KB; 18 pré-carregamentos contra 8.

### 5.3 Otimização segura aplicada — branch local `perf/rc2-seguro` (commit `0933deb`)
Mudança única: `prefetch={false}` no link do menu lateral (`src/components/shell/Sidebar.tsx`). Antes, a cada tela aberta, o Next baixava antecipadamente as ~18 rotas do menu. Agora só baixa a rota quando o usuário clica.

Provas de que nada mudou para o usuário:
- **Texto idêntico** nas 23 telas (comparação automática rc2 × perf).
- **Mesmas chamadas de dados** em 22 das 23 telas na mesma rodada; na Início a contagem oscila entre 20 e 22 nas duas versões (repetido 5 vezes: a própria rc2 varia), o conjunto de chamadas é o mesmo.
- Build de produção OK (inclui checagem de tipos); testes unitários do menu: 7/7.
- Clique no menu (navegação sem recarregar), mediana de 5: Máquinas 34 → 37 ms, Custo por hora 119 → 130 ms, Produtos 148 → 144 ms (CPU 1×); com CPU 4×: 112 → 111, 251 → 240, 547 → 533 ms. Ou seja, **sem perda perceptível** ao navegar.

| Medida (soma das 23 telas) | rc2 | rc2 + `perf/rc2-seguro` | Ganho |
|---|---|---|---|
| Pronto, CPU 1× | 5.958 ms | 5.313 ms | −11 % |
| Pronto, CPU 4× | 23.354 ms | 18.933 ms | −19 % |
| Produtos, CPU 1× | 316 ms | 246 ms | −22 % |
| Produtos, CPU 4× | 1.282 ms | 915 ms | −29 % |
| Início, CPU 4× | 1.303 ms | 1.142 ms | −12 % |
| Pré-carregamentos (RSC) | 346 | 0 | −100 % |
| Arquivos JS / bytes | 597 / 10,7 MB | 335 / 8,0 MB | −44 % / −25 % |
| Chamadas de dados | 529 | 529 | igual |
| Nós da página | 16.290 | 16.194 | igual |

Comparando com a main: CPU 1× 5.313 contra 4.871 ms (+9 %); CPU 4× 18.933 contra 17.910 ms (+6 %).

Não aplicado por não ser comprovadamente seguro sem decisão: `preload: false` na fonte Archivo (pode trocar a fonte depois do primeiro desenho da tela — muda o visual por instantes).


### 5.4 Navegação pelo menu depois do `perf/rc2-seguro` (pedido de 11/12)
- **Pergunta:** tirar o pré-carregamento piorou a troca de módulo pelo menu?
- **Método:**
  - Clique no menu, sem recarregar a página, nos 9 módulos mais usados.
  - n = 5, CPU 1× e 4×, mesmo banco.
  - "Pronto" = endereço novo e última resposta de dados recebida (ou fim do "Carregando…", o que vier depois).
  - Na rc2/perf, quando o módulo está em outro contexto (Gestão, Planejamento, Operação), o clique medido é o do botão de contexto, que abre o módulo: é o caminho real do usuário.
  - Foram 2 rodadas, porque só há 2 portas no bloco: rc2 × main e rc2 × perf, alternando a ordem a cada repetição. Compare cada coluna com a rc2 da MESMA rodada (a máquina variou um pouco entre as rodadas).

| Módulo | CPU 1×: rc2 / main | CPU 1×: rc2 / perf | CPU 4×: rc2 / main | CPU 4×: rc2 / perf |
|---|---|---|---|---|
| Início | 475 / 492 | 459 / 468 | 982 / 901 | 797 / 829 |
| Apontamento | 126 / 98 | 117 / **95** | 402 / 240 | 308 / **226** |
| Apontamentos realizados | 88 / 101 | 79 / 78 | 148 / 167 | 131 / 154 |
| Escala | 98 / 116 | 90 / 95 | 223 / 224 | 179 / 196 |
| Previsão | 125 / 145 | 115 / 116 | 323 / 372 | 268 / 269 |
| Capacidade | 85 / 98 | 79 / 86 | 165 / 184 | 137 / 157 |
| Produtos | 86 / 99 | 82 / 80 | 179 / 185 | 145 / 161 |
| Relatórios | 114 / 128 | 108 / 112 | 182 / 199 | 160 / 159 |
| Visão geral | 127 / 141 | 117 / 118 | 235 / 251 | 209 / 198 |
| **Soma** | **1.324 / 1.418** | **1.246 / 1.248** | **2.839 / 2.723** | **2.334 / 2.349** |

(milissegundos, medianas de 5; faixas mínimo–máximo nos arquivos de resultado)

**Conclusão:**
- **Sem piora significativa.** Na soma dos 9 módulos, rc2 × perf ficou igual: +0,2 % com CPU 1× e +0,6 % com CPU 4×.
- A maior diferença por módulo foi +23 ms (Apontamentos realizados, CPU 4×), dentro da variação entre repetições.
- O Apontamento ficou **mais rápido** (−22 ms com CPU 1× e −82 ms com CPU 4×), porque o navegador deixa de baixar rotas que não serão usadas.
- Em relação à main, a navegação da rc2/perf é equivalente: mais rápida com CPU 1× e 4 % mais lenta com CPU 4×, por causa do Início e do Apontamento.

### 5.5 Backlog técnico — melhorias estruturais (registradas, NÃO aplicadas)
Cada uma exige revisão visual e decisão. Nenhuma muda regra de negócio.

| # | Melhoria | O que se mediu | Ganho esperado | Por que não foi aplicada |
|---|---|---|---|---|
| BT-1 | **Fonte Archivo**: trocar o TTF variável (658 KB; 304 KB comprimido por tela) por WOFF2 com subconjunto (português) e só os eixos usados | fonte ×6,5 em bytes por tela contra a main | ~250 KB a menos por primeira visita | precisa de ferramenta de subconjunto de fonte (instalação exige autorização) e conferência visual |
| BT-2 | **CSS**: juntar as 9 folhas de estilo por tela do Precision UI num pacote único (ou por contexto) | 201 arquivos CSS contra 23 (soma das 23 telas) | menos pedidos e menos recálculo de estilo (+44 % na rc2) | mexe na organização de estilos de várias telas |
| BT-3 | **DOM de Produtos**: montar as metas por período (402 + 402 nós) e os textos para leitor de tela (575) só ao abrir a etapa ou o produto | 3.440 nós contra 499; layout 90 ms contra 27 ms | Produtos perto da main (~190 ms com CPU 1×) | muda a estrutura da tela redesenhada; precisa de revisão de acessibilidade |
| BT-4 | **Efeitos de layout**: revisar sombras, filtros e `font-stretch` em listas longas; usar `content-visibility` em listas fora da tela | tempo de layout ×2 (600 → 1.245 ms na soma) | redução do layout nas telas longas | exige medição por componente e aprovação visual |
| BT-5 | Fonte com `preload: false` | — | pequeno | pode trocar a fonte depois do primeiro desenho da tela (muda o visual por instantes) |

## 6. O que NÃO foi executado
- Validação física em tablet: E15, D34 e L08.
- D20 com o GoTrue real: feito em 11/12 à noite no Preview de homologação (§1.2).
- B26: retestar depois que o R2 for aplicado.
- Medição com o banco de volume (+4 %): não repetida. As chamadas de dados são idênticas entre as versões.
- React Profiler por componente: medido só o total de renderizações (commits) por tela.
- Motor da Escala gerando grade (L15), antecipação com flags ligadas (L17) e Intelligence com chave real (L20).

## 7. Onde está cada coisa (local)
- Branch com a otimização (aprovada para a rc3, conforme a coordenação): `perf/rc2-seguro` (commit `0933deb`, a partir da rc2 `7126828`), sem push.
- Branch com a correção do modo privado: `fix/modo-privado-eixos` (commit `2453616`, a partir da rc2 `7126828`), sem push. Fica separada da de desempenho (regra de não misturar). As duas não mexem nos mesmos arquivos.
- Testes e medições: `.worktrees/f10-mat/e2e-f10/` (não versionado): `matriz-*.e2e.ts`, `lacunas.e2e.ts`, `desempenho.mjs`, `navegacao.mjs`, `navegacao2.mjs`, `privado.mjs`, `d20.e2e.ts`, `comparar-texto.mjs`, `analisar.mjs`, `analisar-nav.mjs`; resultados em `resultados/` (`itens-consolidado.json`, `perf/rc2-main.jsonl`, `perf/rc2-perf.jsonl`, `perf/nav2-rc2-main.jsonl`, `perf/nav2-rc2-perf.jsonl`, `privado-on-*.json`).
