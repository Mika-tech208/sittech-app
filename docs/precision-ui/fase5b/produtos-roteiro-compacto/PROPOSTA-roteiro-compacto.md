# Proposta — roteiro compacto com "Mostrar mais" (Produtos)

Data: 03/12/2026 · **Só proposta. Nada foi implementado no código.**

> **Situação em 04/12/2026:** aprovada pelo usuário e implementada na branch `feat/precision-ui-produtos-refino` (commits `57f57c3` e `80c413a`), seguindo as regras 1 a 6 abaixo. Ver `../produtos-refino.md` §8. As capturas citadas aqui continuam em `C:\dev\Sittech-Fase5b\produtos\proposta-roteiro-compacto\`. O texto abaixo é a proposta original, sem alteração.

## Por que não foi implementado

Hoje todas as etapas do fluxo de produção ficam **sempre visíveis** na lista de Produtos. Um roteiro compacto **esconderia etapas** até a pessoa clicar em "Mostrar mais". Isso muda a interação existente. Pela regra do refino, a mudança fica como proposta para você decidir.

## O que o protótipo mostra

As capturas desta pasta saíram de um **protótipo local**. Ele foi injetado na página só para fotografar, e o código do produto não mudou. Os dados são sintéticos, do perfil admin, e o produto é o "Sintético — Muitas etapas e máquinas" (8 etapas, 20 máquinas).

| Arquivo | O que é |
|---|---|
| `0-atual-<tamanho>.png` | Como está no refino: as 8 etapas visíveis. |
| `1-compacto-<tamanho>.png` | Protótipo fechado: as 3 primeiras etapas e o botão "▸ Mostrar mais 5 etapas (nomes das etapas · N máquinas)". |
| `2-expandido-<tamanho>.png` | Protótipo depois do clique: todas as etapas e o botão "▾ Mostrar menos". |

Os tamanhos são 1920, 1366, tablet 768 e smartphone 390.

## Regra sugerida

1. Compactar só os roteiros com **mais de 4 etapas**. Quando fechado, aparecem as 3 primeiras etapas.
2. O botão diz quantas etapas estão escondidas e quais são, além do total de máquinas delas. Assim, nenhuma informação some sem aviso.
3. **Metas, custo, margem e lucro/hora não mudam.** A economia do produto continua na linha, porque já é do produto inteiro.
4. **Produto único com rotas:** cada rota compacta de forma independente. As etapas "comuns às rotas" contam como etapas normais.
5. **Acessibilidade:** o botão tem `aria-expanded` e `aria-controls`. As etapas escondidas saem da leitura de tela (`hidden`). O resumo acessível do fluxo (`fluxo-texto`) continua com o texto completo.
6. **Memória:** a página não guarda a escolha. Ao recarregar, volta compacto. Se preferir que o estado fique salvo, isso precisa ser decidido à parte.

## Ganho e risco

- **Ganho:** na tela de 1920, a linha do produto de 8 etapas cai de cerca de 320 px para cerca de 210 px, medidos nas capturas `0-atual-1920` e `1-compacto-1920`. No smartphone, a lista fica bem mais curta.
- **Risco:** quem confere o roteiro inteiro, por exemplo ao procurar uma máquina, precisa de um clique a mais. Ctrl+F do navegador não acha etapas escondidas.
- **Alternativa sem esconder nada:** deixar como está (o refino já aumentou a coluna de máquinas no 1920) e usar o expandir só no smartphone.

## Para implementar, se aprovado

- Componente `Roteiro` em `LinhaProduto.tsx`: um estado local `aberto` e um botão. Não precisa de hook, consulta ou cálculo novo.
- Testes: `extrairDepois` (e2e) precisa abrir os roteiros antes de comparar, ou ler o `fluxo-texto`. Também entram um teste de teclado e um de leitor de tela.
