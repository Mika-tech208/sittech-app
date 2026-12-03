# Testes de interface (Playwright) do software original — Frente B

Ambiente 100% local:
- Next dev em `127.0.0.1:3100`, com `.env.development.local` gerado.
- Gateway próprio em `127.0.0.1:54321`, que simula login, storage e push.
- PostgREST v16.6 sobre o banco **anonimizado** `sittech_e2e`, recriado a cada rodada.

O navegador bloqueia toda requisição fora de 127.0.0.1, e o teste reprova se houver tentativa de acesso externo. Execução: `npm run e2e`.

## 1. Classificação das 17 falhas da primeira rodada (01/12)

| # | Teste | Classificação | Causa comprovada | Ação |
|---|---|---|---|---|
| 1–9 | Linha de base das telas (visão geral, previsão, paradas, validação, produtividade, escala, capacidade, relatórios, TV) | **Referência inexistente** | 1ª execução grava a referência e marca falha | Referências inspecionadas (sem erro, sem dado pessoal, só nomes sintéticos); 2ª rodada idêntica → aceitas |
| 10–13 | Menu e acesso por rota (4 perfis) | **Defeito do teste** | Procurava o menu por `nav`/`aside`, que o software não usa (`.stx-sidebar-itens`); espera por `networkidle` em telas com polling | Seletor real; espera pelo fim do "Carregando". Matrizes inspecionadas e coerentes com as permissões do banco |
| 14 | Custos mensais (defeito preexistente) | **Defeito do teste** | O auxiliar de contagem usava `service_role`, que em PROD **não tem SELECT** nas tabelas de negócio (revogado de propósito em `20260902111835`) | Contagem passa a ler como o admin de teste |
| 15 | Usuário inativo | **Defeito preexistente do software (mensagem)** | O login é bloqueado corretamente, mas a mensagem é "Não encontramos um perfil vinculado a essa conta.": a RLS esconde a linha do inativo e "Esse usuário está inativo." nunca aparece | Teste registra o comportamento atual; defeito documentado (lote C) |
| 16 | API sem token | **Defeito do teste** | Esperava 401; o servidor responde **403 "Não autorizado."** | Expectativa ajustada ao comportamento real (a recusa existe) |
| 17 | Produtos | **Defeito do teste** | Nome e código ficam no mesmo parágrafo; busca exata falhava | Busca por "contém"; todos os 20 produtos conferidos com o banco |

Problemas de infraestrutura encontrados e corrigidos depois:
- **O reset do banco não acontecia:** o Git Bash convertia o caminho `/mnt/c` e o PostgREST reconectava, impedindo o `drop`. Corrigido com `drop … with (force)`, `MSYS_NO_PATHCONV` e reset dentro do `global-setup`.
- **Mapa de tabelas desatualizado:** depois de recriar o banco, o PostgREST respondia 400 nas consultas da tela. Corrigido com `notify pgrst, 'reload schema'`.
- **Comparação de objetos:** o `toMatchSnapshot` do Playwright não aceita objetos; os resultados passam a ser comparados como JSON.
- **Navegador:** o caminho do navegador precisa ser definido antes do Playwright iniciar, por isso foi criado `e2e/ambiente/rodar.mjs`.

## 2. Cobertura e resultados

| Área | Teste | Projeto | O que comprova |
|---|---|---|---|
| Navegação e permissões | `navegacao-permissoes.e2e.ts` | desktop | Menu e acesso a 16 rotas para admin, 2 perfis de supervisão e sem permissão. Também: inativo bloqueado, senha errada, rota sem sessão vai ao login, API recusa sem token (403) e sem permissão (403) |
| Telas analíticas | `telas-leitura.e2e.ts` | desktop | Visão geral, Previsão, Paradas, Validação, Produtividade, Escala, Capacidade, Relatórios e Produtos carregam sem erro de JavaScript; texto exibido igual à referência; Previsão "Exportar PDF" baixa **.html** (defeito D2) |
| Modo TV | `tv.e2e.ts` | desktop e tablet | Cards de meta por produto, sem erro, **sem R$** |
| Defeito preexistente | `defeitos-preexistentes.e2e.ts` | desktop | Custos mensais quebra (`reading 'trim'`) com os 14 custos fixos |
| Apontamento + refugo | `fluxos-apontamento.e2e.ts` | desktop e tablet | Lançamento retroativo 01/12 M2: grava 123 produzidas + 7 de refugo, status `produzindo`; tile vira APONTADO |
| Excluir apontamento | idem | desktop | Botão aparece para a supervisão; o banco recusa (400, "Você não tem permissão para excluir apontamentos."); nada é apagado |
| Push simulado | idem | desktop | Servidor responde "Push não configurado." (sem chaves VAPID); nenhuma assinatura no banco; nada sai da máquina |
| Gerar escala | `fluxos-escala.e2e.ts` | desktop | **409**: "Escala automática desativada (modo manual)…". Nenhum dia gravado; mesmo estado de PROD desde 08/11 |
| Regerar | idem | desktop | Mesma recusa 409; sem duplicar dias |
| Gerar PDF | idem | desktop | 200, `ESC-PLAN-2026-49-0001` v1, 2 páginas, status parcial; 1 linha nova; download começa com `%PDF-`; nome `SITTECH_Revezamento_2026-11-30_a_2026-12-06_v1.pdf` |
| Fechar período | idem | desktop | Com permissão: **503 "Fechamento físico desligado."**; sem permissão: 403 |

Resultado final: ver `RELATORIO-EXECUTIVO-FASE-1.md`, §B.

## 3. Limites (não validados, com motivo)

- **Gerar escala e fechamento físico com o motor ligado:** em PROD estão desligados (modo manual, fechamento físico off). Testar ligados exigiria mudar flags na cópia, o que representaria um estado que PROD não está. Fica para quando a operação religar.
- **Envio real de push:** exigiria chaves VAPID e um destino; foi testado só até a recusa do servidor. Nada externo foi chamado.
- **Admin de usuários (criar/resetar senha):** o login simulado não emula a API de administração do Auth.
- **Upload de foto do produto:** storage em memória, não testado.
- **pg_cron/fila da Escala:** não existem no banco local.
- **Relógio:** o do navegador é fixo (01/12 10:30). O servidor e o banco usam o relógio real; por isso o apontamento usa o fluxo retroativo de 01/12.

## 4. Suíte com a navegação nova (03/12) — só seletores, mesmas expectativas funcionais

A suíte passou a funcionar com as **duas molduras** (menu antigo e navegação global da Precision UI). Nenhuma expectativa
funcional mudou; o que mudou foi **o que se captura** quando a diferença vinha só da moldura.

### 4.1 Referência da navegação dividida (`navegacao-permissoes.e2e.ts`)
O snapshot antigo `acesso-<perfil>.json` juntava o **texto do menu antigo** (cabeçalhos do acordeão + itens abertos) e o mapa
rota→permitido/negado. O menu novo é por contexto (barra superior + menu lateral), então o texto não é comparável. Separado em:

| Referência | Conteúdo | Origem | Pode mudar? |
|---|---|---|---|
| `rotas-<perfil>-desktop.json` | mapa das 16 rotas → `permitido` / `acesso restrito` | **cópia literal** do campo `acesso` da referência antiga (script, sem regravar) | **Não** |
| `modulos-<perfil>-desktop.json` | módulos alcançáveis pelo menu, pelo **destino** (rota, ou `?aba=` do monólito), em ordem alfabética | gravada com o **menu antigo** (Next do worktree `precision-ui-fase0`, 03/12) | Só se um módulo entrar/sair do menu |

Por quê: o destino identifica o módulo nas duas molduras (os rótulos mudaram, ex. "Funcionários" da Produção real virou
"Funcionários (produção)"). Menu antigo: abre/fecha cada grupo do acordeão e lê os itens; menu novo: lê a gaveta (largura de
smartphone), que tem uma aba por contexto — pela barra superior o contexto Gestão não fica ativo para a supervisão, porque
"Início" redireciona para `/producao-real` (como sempre). Módulos: admin 25, supervisão (ausências) 5, supervisão (fechamento) 4,
sem permissão 1 (`?aba=inicio`). As referências antigas `acesso-*.json` ficam na pasta (usadas pela suíte `e2e-navegacao`).

### 4.2 Texto das telas sem a moldura (`telas-leitura.e2e.ts`)
O software não usa `<main>`; o capturador lia o `<body>` inteiro, com menu, meta semanal, conta, trilha e botões da barra.
Agora a moldura (`.stx-sidebar`, `.stx-topbar`, `.stx-intel-trigger`, `.pxn-topo`, `.pxn-lateral`, `.pxn-fundo`,
`.pxn-trilha-raiz`) é ocultada **só durante a leitura**. As referências `.txt` foram recortadas removendo apenas as linhas
iniciais da moldura antiga (do menu até "Tema claro": 18–30 linhas por tela); o conteúdo ficou intacto. Cópia das referências
anteriores: `e2e/.referencias/_antes-moldura-03-12/`.

### 4.3 Resultados (03/12)
- **Contra o menu antigo** (Next do `precision-ui-fase0`): `navegacao-permissoes` + `telas-leitura` **18/18** com as referências
  novas — prova que o recorte da moldura e as referências de módulos correspondem ao software original.
- **Contra a navegação nova** (`feat/precision-ui-navegacao`, `2edccfb`, Next em 3100): **35/36**. Navegação: 4 perfis com o
  **mesmo mapa de 16 rotas** e os **mesmos módulos**; telas Previsão, Paradas, Validação, Produtividade, Escala, Capacidade,
  Relatórios, Produtos e TV com o **mesmo texto de conteúdo**; fluxos (apontamento, escala, PDF, fechamento, reabrir período,
  custos) 15/15 + tablet 1/1 (rodados com `--no-deps`, porque a falha abaixo bloqueia as dependências).
- **Única falha: linha de base da Visão geral** — não vem da moldura: o próprio conteúdo da página foi redesenhado na Fase 2
  (vírgula decimal "105,5%", ordem OEE primeiro, selo "Estimativa indisponível" no lugar do texto longo, tabela, "Principais
  atenções"). Os números são os mesmos. Expectativa **não** alterada: aceitar a nova linha de base da Visão geral é decisão
  pendente (regravar só `visao-geral-desktop.txt` quando a Fase 2 for aprovada para a suíte).

### Referência da Visão geral regravada (03/12, após a aprovação visual da Fase 2)
Só `telas-leitura.e2e.ts/visao-geral-desktop.txt`. A anterior foi guardada em `e2e/.referencias/_antes-fase2/`. Os valores são idênticos (0,0%, 26,5%, 29,8%, 55,0%, 100,0%, 105,5%); mudaram só a formatação (vírgula), a ordem dos blocos, o selo "Estimativa indisponível" e a marca de 100% da régua.
