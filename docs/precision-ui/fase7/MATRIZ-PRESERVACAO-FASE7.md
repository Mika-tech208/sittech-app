# Fase 7 — Matriz de preservação funcional por Frente

- **Uso:** checklist de testes da Fase 7. Cada linha é algo do manifesto funcional original (`docs/precision-ui/inventario/01-…`, `02-…`, `03-…`, base `a414a62`) que a tela redesenhada **tem de manter igual** (mesmo texto, mesma regra, mesmo efeito no banco), já ajustado ao que mudou em produção (`origin/main` `f10e322`). Ver `INVENTARIO-25-MODULOS.md` para rotas, permissões e proteção no banco.
- **Marcadores:** **[$]** = envolve cálculo ou exibição financeira (conferir número a número contra o ANTES, com modo privado ligado e desligado e com perfis com/sem Financeiro e com/sem permissão de preço). **[P]** = depende de permissão (testar pelo menos admin, perfil com a chave e perfil sem a chave). **[G]** = grava no banco (testar no banco isolado; conferir linhas gravadas iguais ao ANTES). **[M]** = mudou entre o manifesto e `main` (preservar a versão de `main`).
- **Regra comum a todas as Frentes:** redesign é só apresentação. Não mudar consultas, RPCs, regras de cálculo, chaves de permissão, textos de erro/validação, ordem de dados, nem rotas/`?aba=`. Defeitos conhecidos (Dx dos inventários) são **preservados** salvo decisão explícita.

## T. Transversal (vale para todas as Frentes)

| # | Item a preservar | Marcadores |
|---|---|---|
| T1 | Login / recuperação de senha / `LoginScreen` em modo "Carregando…" enquanto os hooks carregam | [P] |
| T2 | `AcessoNegado` com "Acesso restrito" / "Você não tem permissão para acessar esta área." quando falta a chave da página | [P] |
| T3 | Modo privado: todo valor de `formatBRL` vira "R$ ••••"; quantidades e % não mascaram; sem persistência | [$] |
| T4 | Tema claro/escuro (`localStorage.sittech-theme`, padrão escuro, sem flash) | |
| T5 | Card "Meta semanal" do menu só com `financeiro` (valor = previsto da semana se > 0, senão meta pela margem de 20%) | [$][P] |
| T6 | Trilha/título da página e chave `abaAtiva` repassada ao menu | |
| T7 | Nunca mostrar "R$ 0,00" no lugar de valor oculto: usar `AvisoPrecoOculto` / "—" (regra V15) | [$][P][M] |
| T8 | Preço de venda lido **só** via `src/lib/precoVenda.ts` (views); item com `precoOculto` nunca grava 0 | [$][P][G][M] |
| T9 | Leitura sequencial dos hooks no monólito (tela só sai de "Carregando…" quando todos terminam) | |

---

## A. Frente A — Início executivo (distinto da Visão geral)

| # | Item a preservar | Marcadores |
|---|---|---|
| A1 | Rota `/` (aba `inicio`) e redirecionamento para `/producao-real` de quem não tem `financeiro` e tem `producao_real_apontamento` | [P] |
| A2 | Gate do painel financeiro = `podeVerPainelFinanceiro` (admin ou `financeiro`) — mesma regra do card Meta semanal | [P][M] |
| A3 | Sem Financeiro: `AvisoPrecoOculto` + "Funcionários ativos" + "Produtos cadastrados"; nenhum R$, nenhuma conclusão do tipo "já cobre o ponto de equilíbrio"; preço não é pedido ao banco (`lerPreco: false`) | [$][P][M] |
| A4 | Saudação "Bem-vindo de volta, {nome}." | |
| A5 | Lucro líquido do mês com cor por margem (<0 vermelho, <20% amarelo, ≥20% verde), margem % e variação vs mês anterior | [$] |
| A6 | Faturamento bruto do mês + variação vs mês anterior | [$] |
| A7 | Imposto = 9% do bruto | [$] |
| A8 | Custo total ("fixos e pessoal") = custo func. + custo fixo **do snapshot do mês** (faturamentos) | [$] |
| A9 | Ponto de equilíbrio/mês = (fixos ativos + funcionários ativos atuais)/0,91; textos "atingido" / "faltavam R$ X" / "cobre fixo + funcionários + imposto" | [$] |
| A10 | Meta semanal = previsto da semana (se > 0) senão custo/(1−0,09−0,20)/(52/12); legendas distintas "da previsão já lançada essa semana" / "pela margem de 20%" | [$] |
| A11 | Gráfico "Tendência dos últimos meses" (6 meses, bruto e lucro) | [$] |
| A12 | Semana atual: Previsto, Realizado (itens realizados manuais legados), Ponto de equilíbrio semanal (= mensal/(52/12)); alertas "Essa semana já cobre o ponto de equilíbrio." / "Faltam R$ X pra cobrir o ponto de equilíbrio dessa semana." | [$] |
| A13 | Outros indicadores: Funcionários ativos, Custo total funcionários, Custo/hora empresa, Produtos cadastrados (ativos), Custos fixos ativos | [$] |
| A14 | Estados vazios: "sem dados lançados"; "Ainda não tem faturamento lançado pra {mês}. Lance na aba "Faturamento mensal"…"; "Sem histórico suficiente ainda." | |
| A15 | Separar o nome do Início ("Visão geral" no cabeçalho, D13) do módulo Visão geral industrial — **decisão de texto a aprovar**, sem mudar a rota | [M] |

---

## B. Frente B — Produtividade, Desvios, Paradas, Validação da previsão, Funcionários (produção)

### B.1 Produtividade (`/producao-real/indicadores`)
| # | Item a preservar | Marcadores |
|---|---|---|
| B1 | Gate `producao_real_historico` | [P] |
| B2 | Parâmetros de URL `dataInicial` (padrão hoje−6), `dataFinal` (hoje), `produtoId`, `maquinaId`, `operacaoId`, lidos uma vez na montagem | |
| B3 | Filtros: Data inicial, Data final, Período, Máquina, Produto, Operação, Funcionário; "Filtrar"/"Limpar" — Limpar volta aos valores **da URL** (D11 preservado); painel aberto por padrão | |
| B4 | Busca automática inicial pelas RPCs `obter_indicadores_producao` + `obter_paradas_producao` com os 7 parâmetros | |
| B5 | 8 abas: Resumo geral · Evolução diária · Máquinas · Produtos · Operações · Funcionários · Pareto de paradas · Economia | |
| B6 | Resumo: Produção acabada (última etapa) e por produto, Produção processada, Refugo, Qualidade, Performance, Disponibilidade, OEE, Minutos de parada, Quantidade de paradas, Capacidade perdida, Períodos produtivos, Sem produção | |
| B7 | Percentuais agregados = Σ numerador / Σ denominador (nunca média de %) | |
| B8 | Tabelas por grupo: colunas rótulo, Prod. acabada, Performance, Disponib., Qualidade, OEE, Paradas, Cap. perdida; sub-agrupamento ao clicar; ordem alfabética (dia: cronológica); aviso "Não é ranking — ordem sempre alfabética…" em Funcionários | |
| B9 | Pareto: manuais + automáticas; clique mostra máquinas por minutos desc | |
| B10 | Economia: Custo operacional total, Custo médio/peça produzida, Custo médio/peça boa, Custo do tempo parado, Impacto do refugo (visíveis a `producao_real_historico` — risco R2, não esconder sem decisão) | [$][P] |
| B11 | Economia por produto + "Possível restrição operacional (estimativa)"; colunas Receita/peça, Margem/peça, Margem %, Margem total, Margem/hora **só para quem vê preço**; senão aviso | [$][P][M] |
| B12 | Título da página "Indicadores de Produção" × menu "Produtividade" (D6) — manter ou decidir | |

### B.2 Desvios (`/producao-real/desvios`)
| # | Item a preservar | Marcadores |
|---|---|---|
| B13 | Gate `producao_real_historico` | [P] |
| B14 | Janela estrutural (~56 dias) numa única busca; recorte client-side | |
| B15 | Filtros client-side: Tipo (Todos, Produtividade, Paradas, Qualidade, Sem produção, Economia, Fluxo), Severidade (Todas, Crítico, Atenção, Informativo), Produto, Máquina; texto das janelas automáticas | |
| B16 | Ordenação: severidade → recência (operacional primeiro) → impacto em R$ → persistência | [$] |
| B17 | Cards de resumo + "Fila de atenção" expansível; vazio "Nenhum desvio identificado no filtro atual — …" | |
| B18 | Detalhe: "Ver na Produtividade" / "Ver em Paradas" / "Ver em Funcionários" propagando `dataInicial,dataFinal,produtoId,maquinaId,operacaoId` | |
| B19 | Desvio `margem_deteriorou` (incidente e efeito) só para quem vê preço | [$][P][M] |

### B.3 Paradas (`/producao-real/paradas`)
| # | Item a preservar | Marcadores |
|---|---|---|
| B20 | Gate `producao_real_historico` | [P] |
| B21 | URL `dataInicial` (padrão hoje−13), `dataFinal`, `produtoId`, `maquinaId`, `operacaoId` | |
| B22 | Filtros server-side (datas, Período, Máquina, Produto, Operação, Funcionário) + Origem (Manual/Ocorrência, client-side); Limpar zera também a origem e volta à URL | |
| B23 | RPCs `obter_indicadores_producao`, `obter_paradas_producao`, `obter_trechos_ocorrencia_sem_apontamento` | |
| B24 | 7 abas: Resumo · Pareto · Evolução e tendência · Recorrência · Por máquina/operação/produto · Sem produção · Detalhado | |
| B25 | Detalhado: Data, Período, Máquina, Produto, Motivo, Origem, Minutos, Custo ocioso, Cap. perdida, [Valor não realizado (estimativa)]; ordem minutos desc; limite 200; trechos de ocorrência sem apontamento (somem com "Manual") | [$] |
| B26 | "Custo ocioso" visível a `producao_real_historico` (R2) | [$][P] |
| B27 | "Valor não realizado", "Impacto econômico estimado", valor por trecho e `impactoEconomico` do Resumo **só para quem vê preço** | [$][P][M] |
| B28 | Impacto econômico estimado separado do resumo; marcado parcial quando faltam dados; nunca apresentado como faturamento real | [$] |

### B.4 Validação da previsão (`/producao-real/validacao-previsao`)
| # | Item a preservar | Marcadores |
|---|---|---|
| B29 | Gate `previsao` **e** `producao_real_historico` (menu e página) | [P] |
| B30 | Semana atual (sem seletor); histórico dos últimos 14 dias | |
| B31 | Texto "Com o que já produzimos e a capacidade que ainda resta, vamos cumprir a previsão desta semana? Nunca altera a Previsão Semanal — só analisa." | |
| B32 | Estados: Concluído, No ritmo, Atenção, Inviável teoricamente, Sem estimativa, Indicador indisponível — regra: falta ≤ 0 → concluído; falta > capacidade teórica → inviável; sem capacidade provável → sem estimativa; falta ≤ provável → no ritmo; senão atenção; amostra mínima 5 períodos / 100 min | |
| B33 | Capacidade provável com `pecasInteiras` (não perder peça por arredondamento) | [M] |
| B34 | Abas "Produtos programados" e "Recursos e evidências"; nada grava | |

### B.5 Funcionários — produção (`/producao-real/funcionarios`)
| # | Item a preservar | Marcadores |
|---|---|---|
| B35 | Gate `producao_real_historico` | [P] |
| B36 | Dados da janela operacional até hoje (sem filtro de data na UI) | |
| B37 | URL `produtoId`, `maquinaId`, `operacaoId` → aviso "Filtrado a partir de um desvio (contexto preservado)." | |
| B38 | Abas Merecem atenção · Destaques positivos · Lista de funcionários (alfabética); cards de resumo da equipe; detalhe por produto/operação/máquina | |
| B39 | Amostra mínima 5 períodos / 100 min (funcionário) e 3 / 60 min (par); comparação contextualizada, nunca ranking bruto | |
| B40 | Linha de margem no detalhe só para quem vê preço | [$][P][M] |
| B41 | Rótulo do menu "Funcionários (produção)" (integração) — não confundir com o cadastro | |

---

## C. Frente C — Custos mensais, Custo por hora, Faturamento mensal, Análise de faturamento

### C.1 Custos mensais (`/?aba=custos`)
| # | Item a preservar | Marcadores |
|---|---|---|
| C1 | Menu só com `financeiro`; **a página não tem gate** (D8) — se a Frente colocar `AcessoNegado`, usar a mesma chave e registrar como mudança aprovada | [P] |
| C2 | Navegação de mês ‹ {Mês Ano} › | |
| C3 | "Total do mês" = fixo ativo + pontual do mês; "fixo R$ · pontual R$" | [$] |
| C4 | Custo fixo: Descrição ("Ex: Aluguel do galpão"), Categoria (select + "+ Criar nova categoria…"), Valor (R$); "+ Novo custo fixo", "Adicionar fixo"/"Salvar alterações" ("Salvando…"), "Cancelar" | [$][G] |
| C5 | Por linha fixa: Pausar/Retomar (⏸/▶, "Pausar (não conta mais nos totais)", otimista), Editar (✎), Excluir (✕, sem confirmação — D7) | [$][G] |
| C6 | Custo pontual: placeholder "Ex: Conserto da fresadora"; "Adicionar"/"Salvar alterações"; Editar; Excluir | [$][G] |
| C7 | Validação: descrição e valor obrigatórios (sem mensagem); trava de duplo envio | [G] |
| C8 | Ordenação: fixos por `created_at`; pontuais por maior valor; categorias por maior total | [$] |
| C9 | Estados: "Carregando…", "Nenhum custo fixo cadastrado ainda.", "Nenhum custo pontual em {mês}.", "Sem dados neste mês.", badge "pausado" | |
| C10 | Erros: "Não foi possível carregar os custos.", "…categoria não encontrada.", "Não foi possível criar o custo fixo.", "Não foi possível excluir o custo fixo." (e análogos) | |
| C11 | Mês gravado como `AAAA-MM-01` em `variable_entries`; categoria resolvida por nome | [G] |
| C12 | Pontuais **não** entram no custo/hora | [$] |
| C13 | Lista renderiza com custo fixo cadastrado (D1 corrigido em #30 — teste de regressão) | [M] |

### C.2 Custo por hora (`/custo-hora`)
| # | Item a preservar | Marcadores |
|---|---|---|
| C14 | Gate `custo_hora` | [P] |
| C15 | Períodos de trabalho (início/fim `type=time`, grava a cada mudança em `periodos`) | [G] |
| C16 | Dias úteis no mês (grava a cada tecla em `configuracoes_empresa`, D19) | [G] |
| C17 | Indicadores: Horas produtivas/dia, Duração média do período, Horas por funcionário/mês, Funcionários ativos, Total horas da empresa/mês, Custo médio/funcionário, Custo/hora empresa ("mão de obra + fixos ÷ horas produtivas") | [$] |
| C18 | Custo por operação: ativos, média mensal/hora, total do grupo, horas do grupo, cada funcionário (inclusive inativos "(inativo)") com custo/hora Sittech | [$] |
| C19 | Fórmulas: custo mensal = salário + Σ extras; custo/hora individual = mensal/(horas/dia × dias úteis); custo/hora Sittech = individual + rateio (fixos ativos / horas produtivas) | [$] |
| C20 | Estados/erros: "Sem funcionários cadastrados.", "Não foi possível salvar o período.", "Não foi possível salvar a configuração." | |

### C.3 Faturamento mensal (`/?aba=faturamento`)
| # | Item a preservar | Marcadores |
|---|---|---|
| C21 | Menu só `financeiro`; página sem gate (D8) — idem C1 | [P] |
| C22 | Navegação ‹ › de mês; clique numa linha do histórico troca o mês | |
| C23 | Cabeçalho "Lucro líquido do mês" (cor por margem) + "% · bruto R$" | [$] |
| C24 | Lançamentos: Data (DatePicker), Valor, Descrição opcional ("Ex: NF 1234 - Cliente X"); "+ Novo lançamento", "Adicionar"/"Salvar alterações" ("Salvando…"), "Cancelar", Editar, Excluir (sem confirmação) | [$][G] |
| C25 | Data e valor obrigatórios; trava de duplo envio; **chave de idempotência por tentativa** (upsert `onConflict: idempotency_key`); formulário só fecha se salvou | [G] |
| C26 | Custos do mês (snapshot): Nº de funcionários, Custo funcionários total, Custo fixo total — cada tecla grava e recarrega (D5 preservado); "↺ Preencher com dados atuais do sistema" | [$][G] |
| C27 | Resultado: Faturamento bruto, Imposto (9%), Custo total, Lucro líquido e % | [$] |
| C28 | Histórico mensal: Mês, Bruto, Custo total, Lucro, % (mês crescente; só meses com receita ou custo) | [$] |
| C29 | Estados: "Nenhum lançamento em {mês}.", "Nenhum mês lançado ainda.", descrição vazia → "Faturamento"; erros "Não foi possível carregar o faturamento." etc. | |
| C30 | Mudar a data do lançamento pode movê-lo de mês | [G] |

### C.4 Análise de faturamento (`/?aba=bi`)
| # | Item a preservar | Marcadores |
|---|---|---|
| C31 | Menu só `financeiro`; página sem gate (D8) — idem C1 | [P] |
| C32 | Filtros "Todo o período" / "Um mês específico" (MonthPicker) / "Intervalo de meses" (inverte se De > Até) | |
| C33 | Cards: Faturamento acumulado (+ "N mês(es) lançado(s)"), Lucro acumulado (+ margem média **simples**), Melhor mês, Pior mês | [$] |
| C34 | Gráficos: Bruto × Custo; Lucro por mês (cor por margem); Margem % com faixas 0/20%; Composição do custo (empilhado); Nº de funcionários; Custo médio por funcionário; Pizza "Custos do mês atual por categoria"; alternância Barra/Linha/Área | [$] |
| C35 | Eixos em "k" não mascaram no modo privado (comportamento atual) | [$] |
| C36 | Estados: "Lance alguns meses na aba "Faturamento mensal" pra ver os gráficos aqui." / "Nenhum mês lançado dentro do período selecionado." | |
| C37 | Sem exportação (não adicionar sem pedido) | |

---

## D. Frente D — Máquinas, Funcionários, Usuários, Importar dados, Dados importados, Minha conta

### D.1 Máquinas (`/maquinas`)
| # | Item a preservar | Marcadores |
|---|---|---|
| D1 | Gate `maquinas` | [P] |
| D2 | Campos Nome ("Ex: Rosqueadeira 3"), Operação (select + "+ Criar nova operação…") | [G] |
| D3 | "+ Nova máquina", "Adicionar máquina"/"Salvar alterações", "Cancelar"; por linha "⏸ Pausar"/"▶ Retomar" ("Pausar (a máquina para de contar na capacidade)"), Editar, Excluir (sem confirmação) | [G] |
| D4 | Clique na linha expande "produtos que usam"; badge "pausada", "{n} produto(s)" | |
| D5 | Ordenação por nome | |
| D6 | Estados/erros: "Nenhuma máquina cadastrada ainda.", "Nenhum produto usa essa máquina ainda — …", "Não foi possível salvar a máquina: operação não encontrada.", "Essa máquina está sendo usada … pause ela em vez de excluir." | |
| D7 | Defeitos D3/D4 do inv. 01 (operação vazia no estado; formulário limpa em erro) preservados salvo decisão | |

### D.2 Funcionários — cadastro (`/?aba=funcionarios`)
| # | Item a preservar | Marcadores |
|---|---|---|
| D8 | Menu `funcionarios`; página sem gate (D8) — idem C1 | [P] |
| D9 | Cabeçalho "Custo funcionários / mês" (ativos) + "N funcionário(s) ativo(s)" | [$] |
| D10 | Campos Nome ("Ex: João"), Salário base, Operação (+ criar), Custos extras (descrição/valor, "+ Adicionar item de custo"), prévia "Total mensal (salário + extras)" | [$][G] |
| D11 | "+ Novo funcionário", "Salvar funcionário"/"Salvar alterações", "Cancelar"; Duplicar (⧉ → "(cópia)"), Editar | [G] |
| D12 | Admin: "DESATIVAR FUNCIONÁRIO"/"REATIVAR FUNCIONÁRIO" (modal com data/hora efetiva SP, não futura, motivo, lista preservada, histórico; bloqueio por atraso em aberto) e Unificar (⇄: remover vazio / unificar duplicado, "Simular (nada será alterado)", decisões de custo, assinatura da simulação) | [P][G] |
| D13 | Filtros Ativos (padrão) / Inativos / Todos com contagem; inativo somente leitura ("Funcionário inativo: o cadastro é somente leitura. …") | |
| D14 | Itens de custo sem descrição/valor descartados; custos substituídos por inteiro (delete + insert) | [$][G] |
| D15 | Custo mensal e custo/hora Sittech por card (mesmas fórmulas de C19) | [$] |

### D.3 Usuários (`/?aba=usuarios`)
| # | Item a preservar | Marcadores |
|---|---|---|
| D16 | Gate `papel === "admin"` ("Acesso restrito" para os demais); chaves `usuarios`/`auditoria` sem efeito na tela (D9) | [P] |
| D17 | Campos Nome, E-mail (desabilitado na edição), Papel, Senha inicial (só criação, ≥ 6), permissões por grupo + atalho "Supervisão de Produção" (oculto para admin) | [P][G] |
| D18 | "+ Novo usuário", "Criar usuário"/"Salvar alterações", "Cancelar"; por linha Redefinir senha (🔑 + "Confirmar"), Desativar/Ativar, Editar | [G] |
| D19 | Mensagens exatas: "Preenche nome e e-mail.", "Já existe um usuário com esse e-mail.", "Não é possível rebaixar o último administrador ativo.", "Não é possível desativar o último administrador ativo.", "Define uma senha com pelo menos 6 caracteres." + erros de API | |
| D20 | APIs `POST /api/admin/usuarios` e `/reset-senha` (Bearer + admin); auditoria "Criou/Editou/Ativou/Desativou usuário", "Redefiniu senha" | [G] |
| D21 | Lista por nome; badges papel/"inativo"; e-mail, "criado em", "último acesso" | |
| D22 | Registro de atividade: últimos 30 de `auditoria` "{quem} — {ação} ({afetado})" + data/hora; vazio "Nenhuma ação administrativa registrada ainda." | |

### D.4 Importar dados (`/?aba=importar`)
| # | Item a preservar | Marcadores |
|---|---|---|
| D23 | Menu só admin; página sem gate (D8) — idem C1 | [P] |
| D24 | Backup: "Gerar backup" → JSON em textarea (clique seleciona), "Copiar", "Baixar arquivo" `sittech-backup-AAAA-MM-DD.json`; conteúdo custos, categorias, operações, funcionários (com salários), períodos, dias úteis, faturamentos, produtos (preço via views), máquinas, previsões; sem usuários/auditoria | [$][P][M] |
| D25 | Texto "A restauração de backup não está disponível nesta versão…" | |
| D26 | Importar funcionários `Nome;Operação;SalárioBase;Item1:Valor1;...` (cria operação); "{n} funcionário(s) importado(s)." / "Nenhuma linha válida encontrada — confira o formato." | [$][G] |
| D27 | Importar dados mensais `AAAA-MM;NºFunc;CustoFunc;CustoFixo`; "{n} mês(es) importado(s)." | [$][G] |
| D28 | Importar faturamento `AAAA-MM-DD;Valor;Descrição`; "{n} lançamento(s) importado(s)." | [$][G] |
| D29 | Linha a linha, sem pré-visualização, sem desfazer, sem detecção de duplicata (não adicionar comportamento sem pedido) | [G] |

### D.5 Dados importados (`/?aba=prDadosImportados`)
| # | Item a preservar | Marcadores |
|---|---|---|
| D30 | Visível a quem tem qualquer permissão de Produção Real; placeholder "De onde vieram os dados, e estão íntegros?" / "Aguardando integração com a Plataforma Ninja"; sem dados | [P] |

### D.6 Minha conta (modal)
| # | Item a preservar | Marcadores |
|---|---|---|
| D31 | Abre pelo menu do usuário; mostra Nome, e-mail, papel ("Administrador"/"Usuário") | |
| D32 | Troca de senha: Senha atual, Nova senha ("mínimo 4 caracteres"), Confirmar; fluxo reautentica → valida ≥ 4 → confere → `updateUser` → auditoria "Alterou a própria senha" | [G] |
| D33 | Mensagens: "Senha atual incorreta.", "A nova senha precisa ter pelo menos 4 caracteres.", "As senhas novas não coincidem.", "Não foi possível trocar a senha agora. Tente de novo.", "Senha alterada com sucesso." (verde se contém "sucesso") | |
| D34 | Notificações: "Ativar/Desativar notificações" ("Aguarde..."), texto explicativo e texto de não suporte (iPhone/Tela de Início); grava/remove `push_subscriptions` | [G] |
| D35 | "Fechar" / "Salvar nova senha"; clique no fundo fecha (hoje sem Esc — se adicionar Esc, registrar) | |

---

## E. Frente E — Apontamentos realizados, Faltas e Ausências, Relatórios

### E.1 Apontamentos realizados (`/producao-real/apontamentos`)
Partir de `feat/precision-ui-apontamento` (já tem `PrecisionRoot` e medidas de toque desta página).

| # | Item a preservar | Marcadores |
|---|---|---|
| E1 | Gate `producao_real_apontamentos_realizados` | [P] |
| E2 | Busca automática dos **100 mais recentes** (`data desc, hora_lancamento desc`); aviso "Mostrando os 100 mais recentes — refine os filtros para ver outros." | |
| E3 | Linha "dd/mm/aaaa · período · máquina", indicador de Performance, pill "Apontado"/"Sem produção"; detalhe "produto · funcionário · N un. (refugo R)" ou motivo | |
| E4 | Filtros (recolhível): Data inicial/final, Período, Máquina, Produto, Funcionário (inclui inativos), Status; "Filtrar"/"Limpar"; sem URL | |
| E5 | Nomes de funcionário pela view `funcionarios_elegibilidade` (sem salário) | [P] |
| E6 | Resumo: Status + performance, Produto, Funcionário, Produzido, Refugo, Tempo parado, Observação / Motivo | |
| E7 | Editar produção: produto elegível na data, funcionário (ativos + original inativo), quantidade, refugo, paradas (manuais editáveis, automáticas 🔒), observação, **Motivo da alteração obrigatório**; máquina/data/período fixos; RPC `editar_apontamento_producao` | [P][G] |
| E8 | Editar sem produção (5 motivos, descrição se Outro, motivo da alteração); link "Na verdade houve produção neste período →" | [P][G] |
| E9 | "Transformar em produção realizada" só com `producao_real_apontamentos_realizados` (só nesse sentido) | [P][G] |
| E10 | "Excluir apontamento" **só com `producao_real_historico`**; confirmação "Tem certeza … Esta ação removerá …" + "Essa ação não pode ser desfeita." + "Sim, excluir apontamento" | [P][G][M] |
| E11 | Período confirmado: "REABRIR PERÍODO" (motivo 3–500, janela 60 min) **só com `escala_fechamento`**; sem a chave, o texto "… peça a quem faz o fechamento do período (ou a um administrador) para reabri-lo." | [P][G][M] |
| E12 | "REGULARIZAR APONTAMENTOS ANTERIORES" só com `escala_fechamento_excecao`; modal completo (datas liberadas, períodos com contagem, editar/excluir existentes, sem produção, operador, produto, operação, produzido, refugo); ao fechar refaz a busca com os filtros atuais | [P][G] |
| E13 | Mensagens de erro traduzidas (permissão de excluir/converter, "já foi excluído", "já é uma produção") | |
| E14 | Sem exportação, sem tela de histórico de alterações (não adicionar sem pedido) | |
| E15 | Medidas de toque da Fase 6 (linhas ≥ 64 px, filtros 56 px, REGULARIZAR e "Filtrar" 64 px) | |

### E.2 Faltas e Ausências (`/producao-real/ausencias`)
| # | Item a preservar | Marcadores |
|---|---|---|
| E16 | Gate `ausencias_funcionarios` (tela e, agora, INSERT/UPDATE no banco) | [P][M] |
| E17 | Lista com filtros Funcionário, Tipo; "Filtrar", "Mês atual"; vazio "Nenhuma ausência encontrada no período." | |
| E18 | Registrar (1 dia / lote): Funcionário, Data, "Dias que serão criados (um registro por dia)", Tipo (Falta dia inteiro, Atraso, Saída antecipada, Saída durante expediente, Atestado, Falta justificada), horários, Observação; resumo do lote (criados / já registrados / conflitos / ignorados) | [G] |
| E19 | Atraso em aberto ("ainda não chegou"; início "Início da manhã"/"Após o almoço"; só hoje — "Atraso em aberto só pode ser registrado para hoje.") | [G] |
| E20 | "FUNCIONÁRIO CHEGOU" (só hoje), "INFORMAR HORÁRIO DE CHEGADA", "Registrar chegada" | [G] |
| E21 | Corrigir início do atraso (motivo obrigatório) e Editar ausência (motivo obrigatório) | [G] |
| E22 | Resumo do período: Horas previstas, perdidas, disponibilidade; por funcionário | |
| E23 | Sem ação de excluir (não adicionar sem pedido); cada gravação dispara recálculo da Escala | [G] |

### E.3 Relatórios (`/relatorios`)
| # | Item a preservar | Marcadores |
|---|---|---|
| E24 | Gate `escala_relatorios` (tela, API e RLS) | [P] |
| E25 | Seção "RELATÓRIOS DE REVEZAMENTO"; colunas Semana/Tipo/Código/Versão/Status/Gerado em/Cobertura/Conformidade/Alterações posteriores/Ações | |
| E26 | Filtros Ano, Tipo, Status, busca (placeholder "ESC-EXEC-2026-44 ou 26/10/2026", máx. 60) | |
| E27 | Paginação "‹ Anterior" / "Próxima ›"; "Versões (N)"/"Ocultar versões" | |
| E28 | "Gerar nova versão" com `window.confirm` "Gerar uma NOVA versão … A vN atual não é alterada." e download em seguida | [G] |
| E29 | Baixar PDF com nome `SITTECH_{Revezamento|EscalaPlanejada}_{ini}_a_{fim}_v{n}.pdf`; servidor recusa se o SHA-256 não confere | |
| E30 | Página pública de verificação e conferência local do SHA-256 **não** fazem parte do redesign (manter intocadas) | |

---

## Contagem

| Frente | Itens | Com [$] |
|---|---|---|
| T (transversal) | 9 | 4 |
| A | 15 | 10 |
| B | 41 | 9 |
| C | 37 | 17 |
| D | 35 | 8 |
| E | 30 | 0 |
| **Total** | **167** | **48** |
