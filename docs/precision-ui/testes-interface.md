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
