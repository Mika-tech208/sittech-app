# Fase 3 — Navegação global + refinamentos da Visão geral (DEV, 02/12/2026)

**Nada publicado.** Branch local `feat/precision-ui-navegacao`:
- base: produção atual + design system + Visão geral;
- 4 commits da navegação: `458c3a1`, `7f4b768`, `1159365`, `2f6716e`;
- 2 commits de refinamento da Visão geral: `22971f7`, `f860a5b`.

## Alterações

**Visão geral (refinamentos)**
- O texto longo de rotas alternativas virou o selo neutro "Estimativa indisponível". O texto original do motor continua inteiro na dica (mouse, teclado e toque) e não se confunde com 0, sem produção ou erro.
- O console fica mais baixo quando não há ocorrências.
- Vírgula decimal nos percentuais formatados pela tela; os textos dos motores não mudaram.
- R$ em largura normal (FinancialMetric).
- OEE e Performance acima de 100% seguem com o valor real e sem tom crítico.
- Coluna Estado em 1 linha em 1366 e no tablet, sem rolagem horizontal.

**Navegação global**
- **Barra superior grafite:** logotipo oficial, os 3 contextos (Gestão e inteligência, Planejamento industrial, Operação), Sittech Intelligence (mesmo painel e mesmo Ctrl/⌘K), ocultar valores, tema, usuário e menu do usuário (Minha conta, Usuários, Importar dados, Sair).
- **Menu lateral:** contextual e agrupado. Administração e Meta semanal ficam no rodapé, com as mesmas regras de antes. O recolher continua funcionando.
- **Tablet e smartphone:** gaveta com foco preso, Esc fecha, alvos de pelo menos 44 px. No smartphone, os contextos viram abas dentro da gaveta.
- **Tudo que existia continua acessível:** 25 módulos, inclusive Apontamentos realizados, Faltas e Ausências, Dados importados, Relatórios, Modo TV, Usuários e Importar dados.
- WIP não tem rota própria: é um bloco dentro da Previsão, que continua acessível.
- **Telas antigas:** funcionam dentro do shell novo sem mudança. O CSS global não foi tocado.

## Testes

| Verificação | Resultado |
|---|---|
| Navegação (Playwright): menu por perfil, troca de contexto, link direto no contexto certo, 25 módulos pelo menu, tema, ocultar valores, gaveta no tablet e no smartphone, recolher, Ctrl+K | **20/20** (com os refinamentos integrados), 0 requisições externas |
| Menu antes × depois | **idêntico** nos 4 perfis: admin 25 itens; usuario1 5; usuario2 4; sem permissão só Início |
| Rotas por acesso direto (permitido × negado) | **idênticas** às da Fase 0 nos 4 perfis |
| Equivalência das regras de menu | 65.536 combinações de permissões: menu novo = regra antiga |
| Visão geral | números, produtos e links idênticos; vitest 192 aprovados + 1 falha que já existia |
| tsc / eslint / build | ok / sem erro novo / ok |
| Integridade | nenhum motor, hook, regra, banco ou permissão alterado. Os 10 arquivos protegidos com diferença são as 4 correções já publicadas e 6 arquivos de apresentação/teste desta fase |

## Imagens

22 capturas reais, com dados anonimizados, em `docs/precision-ui/fase3/imagens/` e no ZIP `C:\dev\Sittech-Fase3-Navegacao.zip`:
- **01–05:** Visão geral em 1920 e 1366, claro e escuro, e página inteira;
- **06–09:** os 3 contextos;
- **10–14:** tablet e smartphone;
- **15–19:** perfis admin, usuario1 e sem permissão;
- **20–21:** telas antigas (Produtos e Previsão) dentro do shell novo;
- **22:** menu recolhido.

## Riscos e pendências

- **Testes antigos do menu:** a suíte de interface da Fase 0 usa seletores do menu antigo e precisa ser atualizada antes de valer como regressão neste branch. A suíte nova da navegação cobre os mesmos pontos.
- **Altura das telas antigas:** o conteúdo delas começa cerca de 40 px mais alto.
- **Navegadores antigos:** o deslocamento do layout usa `:has()`, que exige navegadores de 2022 em diante.
- **Tela "Acesso restrito":** continua sem olho e sem Intelligence, como já era.
- **Classes sem uso:** as classes do menu antigo ficaram sem uso em `GlobalStyles` (limpeza futura).
- **Casos não vistos com dados reais:** paradas com minutos e ocorrências abertas, porque o banco local não tem esses casos.

## V15 (independente; branch `feat/v15-preco-protegido`, não publicada)

- **Coluna financeira:** quem não pode ver o preço não vê coluna nem totais em R$, e sim o aviso "Valores financeiros ocultos para o seu perfil". Nunca R$ 0,00.
- **Simulação de cobertura:** **expunha** valores de venda a quem tinha só `escala_producao`; corrigido na branch. Hoje 0 contas reais têm esse perfil.
- **Testes:** harness adaptado ao acesso protegido.
- **Pendências:**
  - `obter_indicadores_producao` ainda devolve o preço a quem tem histórico sem financeiro (corrigir no banco, junto da R2);
  - para quem não vê preço, a ordenação "maior lucro/hora" usa preço 0.
- **Plano de publicação:** views, depois interface, depois revogação. Aguarda estabilidade e sua autorização.
