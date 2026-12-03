# Fase 4 — Produtos + refinamentos da navegação, segurança do Início e V15 (DEV, 03/12/2026)

**Nada publicado.** Branch local `feat/precision-ui-produtos`:
- base: navegação aprovada;
- 6 commits de Produtos (`6bdd246`…`89987a6`);
- refinamento da navegação `5201c55`.

## 1. Refinamentos da navegação e da Visão geral
- Em 1366×768 o menu cabe inteiro, sem rolagem: antes, cerca de 250 px ficavam escondidos. O "Recolher menu" virou ícone.
- Em toque, os alvos continuam com 44 px.
- Testes confirmaram acesso por rolagem, mouse, teclado (Tab/Enter) e toque.
- Sem ocorrências, o console da Visão geral caiu de 261 para **206 px**.
- Contextos, módulos, rotas e permissões estão iguais.
- Registrado para o futuro: na modernização da página Início, distinguir o painel executivo da Visão geral industrial.

## 2. Produtos
- **Layout:**
  - lista densa em linhas baixas, com foto, nome, referência e selo de pausado;
  - roteiro numerado e máquinas;
  - metas M1…T3 em colunas alinhadas na lista toda;
  - à direita, Valor recebido, Custo de produção, Margem e Lucro/hora (ordenação ↓ existente).
- **Produto único:** uma faixa por rota (Convencional/Automática), com as etapas comuns marcadas "comum às rotas" e o selo "maior lucro/hora", calculado pela mesma função que já ordena a lista.
- **Cores de margem e lucro/hora:** usam os limiares que o sistema já tinha, com glifo além da cor. Nenhuma métrica nova.
- **Formulários:** cadastro, edição e foto refeitos com o design system. Campos, textos e ações são os mesmos.

**Preservação:**
- hooks, cálculos, ordenação, permissões, mensagens e banco iguais;
- a montagem do texto do fluxo foi extraída para `apresentacao.ts`, e um teste prova que ela gera exatamente o texto antigo;
- arquivos protegidos alterados, só de apresentação: `ProdutosPage.tsx` e `CampoImagemProduto.tsx` (hashes no relatório `produtos.md`).

## 3. Testes
| Verificação | Resultado |
|---|---|
| Produtos (Playwright): lista do admin idêntica ao antes (29 linhas, ordem, textos, valores, tons); criar, editar, pausar, retomar, excluir, foto, nova operação conferidos no banco isolado; modo privado; perfil só-Produtos (sem Financeiro); perfil sem Produtos | **10/10** |
| Navegação (Playwright) | **23/23** |
| Regressão antiga com a navegação nova (só seletores; mesmas expectativas) | mesmo mapa de rotas e mesmos módulos nos 4 perfis; telas, TV e fluxos 15/15. A referência de texto da Visão geral foi regravada após a aprovação da Fase 2, com **valores idênticos**: só formatação e selo |
| Unitários (produtos, produto único, capacidade, design system, menu) | 388/388 e 213/213 após a integração; suíte completa com só as falhas já conhecidas |
| tsc, eslint, build | ok, sem erro novo |
| Motores | nenhum motor ou cálculo alterado (conferido por hash) |

## 4. Segurança — meta semanal no Início (diagnóstico; nada alterado)
**Não é intencional.** O código diz que quem não tem Financeiro "nunca deveria ver essa tela", mas o redirecionamento só cobre quem tem Apontamento.
- **Vulnerabilidade comprovada (P2):** a meta semanal, o "Previsto" e o "Realizado" em R$ chegam ao perfil sem permissão. A meta é a soma de quantidade × preço da previsão. É a **mesma raiz da V15**: o preço de venda é legível por qualquer usuário ativo, e as etapas 1–3 não cobriram isso.
- **"R$ 0,00" no ponto de equilíbrio:** é falta de permissão exibida como zero (a RLS devolve os custos vazios). A tela chega a afirmar, falsamente, "Essa semana já cobre o ponto de equilíbrio".
- **Recomendação:**
  - painel financeiro do Início só para admin ou Financeiro; para os demais, ocultar com aviso, nunca zerar;
  - corrigir o redirecionamento;
  - publicar junto com a V15 de banco, porque sem ela ocultar seria só cosmético.

## 5. V15 — pendências finais (branch `feat/v15-preco-protegido`, não publicada)
- **`obter_indicadores_producao`** (bloco F, com reversão): devolve o preço vazio a quem não pode vê-lo. Admin e Financeiro recebem números idênticos aos de antes.
- **Capacidade:** sem acesso ao preço, a ordem é a neutra da previsão, sem rótulo nem valor de lucro/hora.
- **Simulação de cobertura:** confirmada.
- **Achado novo:** o perfil só da Escala ainda lia o preço em `escala_plano_versoes` e `escala_sombra_decisoes`. A proposta fecha essas colunas, que nenhuma tela usa.
- **Preço congelado:** igual com e sem a V15; mudar o preço do produto não altera apontamentos antigos.
- **Testes:** banco isolado 20/20, aplicação real com V15 completa 36/36.
- **Precisa de aprovação:**
  - bloco F;
  - fechamento das colunas da Escala;
  - ordem neutra na Capacidade.
- **Em aberto:**
  - R2 (custos com a permissão de histórico sem Financeiro);
  - inferência indireta pelas quantidades da Escala, que exigiria mudar o motor.

## 6. Acompanhamento de segurança (03/12, 09:18)
- 22 lançamentos até o fim do M1, ritmo normal.
- Logs do Postgres da última hora: 0 "permission denied", 0 `AUTZ`.

## Decisões pendentes
1. Excluir produto continua sem confirmação, como hoje. Incluir uma confirmação mudaria o fluxo.
2. A barra relativa de lucro/hora da V5 não foi implementada, porque seria um indicador novo.
3. Formulário sem mensagem quando falta nome ou valor, como hoje.
4. Publicar a V15 junto com a correção do Início.

## Riscos
- O nome muito longo de produto aumenta a altura da linha. O caso extremo sintético está na captura.
- O modal de foto ampliada não foi redesenhado, porque é compartilhado com a Previsão.
- As capturas de Produtos foram feitas antes do refinamento do menu. O conteúdo é o mesmo; o menu ficou um pouco mais denso.
