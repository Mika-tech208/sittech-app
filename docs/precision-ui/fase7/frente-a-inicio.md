# Fase 7 — Frente A: Início executivo (Precision UI)

Data: 04/12/2026 · Branch: `feat/precision-ui-fase7-financeiro` (a partir de `feat/precision-ui-integracao`, 988cc99)
Commit: `22cb756` — feat(precision-ui): Início executivo no Precision UI (Fase 7, Frente A)
Escopo: SÓ DEV/local. Nada de push, PR, merge, deploy, flag ou PROD.

## O que mudou (só apresentação)

Aba `inicio` do monólito (`src/features/legacy/SittechApp.tsx`), rota `/` inalterada.

- Envolvida em `PrecisionRoot` (tema claro/escuro do app, fonte Archivo), mesmo recurso de "placa de fundo" da Visão geral.
- **Distinta da Visão geral industrial**: sem console grafite; o resultado do mês é uma placa clara com filete grafite no topo
  (Lucro líquido em destaque, Faturamento bruto ao lado e faixa com Imposto, Custo total, Ponto de equilíbrio e Meta semanal).
- Abaixo: "Tendência dos últimos meses" (o mesmo `AreaChart`, mesmo JSX e mesmos dados) ao lado de "Semana atual"
  (Previsto, Realizado, Ponto de equilíbrio e o alerta com os mesmos textos; o tom vem de `data-ok`, com glifo por CSS);
  "Outros indicadores" vira uma faixa de leituras no desktop e lista no celular.
- **A15 (decisão do usuário)**: o título passa de "Visão geral" para **"Início"**. A saudação "Bem-vindo de volta, {nome}." continua.
- Sem Financeiro: `AvisoPrecoOculto` + "Funcionários ativos" e "Produtos cadastrados", como antes (V15: nada de "R$ 0,00").
- Mês sem faturamento: a mesma nota de antes, em `<p class="pxf-nota">` (texto idêntico; sem o prefixo de leitor de tela do `Alert`).
- O cabeçalho antigo (`.stx-header`) deixa de ser desenhado só na aba `inicio`.
- Peças novas e só de apresentação em `src/features/financeiro-ui/` (`Leitura`, `LinhaValor`, `Secao`, `Dinheiro`, `tomDaCor`)
  e `financeiro.css` (tudo escopado em `[data-ui="precision"]` + prefixo `pxf-`).

## Arquivos protegidos tocados

| Arquivo | Mudança | Prova |
|---|---|---|
| `src/features/legacy/SittechApp.tsx` (MISTO leve) | JSX da aba Início + imports + **uma linha**: `verPainelFinanceiro = temPermissao(usuarioLogado, "financeiro")` no lugar de `podeVerPainelFinanceiro(usuarioLogado)` (pedido da Fase 7: usar `temPermissao`) | Diff semântico (AST sem JSX, imports e comentários) igual a 988cc99, exceto esse inicializador; teste vitest prova `temPermissao(u,"financeiro") ≡ podeVerPainelFinanceiro(u)` para nulo, admin, usuário sem permissão e 6 permissões |

Hashes (769 arquivos protegidos, depois da Frente A): 768 iguais, 1 diferente (SittechApp.tsx).

Outra mudança de configuração: `tsconfig.json` exclui `e2e-financeiro` (mesmo precedente das pastas e2e das fases anteriores).

## Validação (resultados reais)

Ambiente isolado: Next dev 127.0.0.1:3100, gateway 54321, PostgREST 54331, banco sintético `sittech_e2e_fase7fin`
(recriado antes de cada rodada). Relógio do navegador fixo em 01/12/2026 10:30 (SP). Requisições externas bloqueadas (0).

- **Conteúdo antes × depois** (`e2e-financeiro`, referências gravadas no código 988cc99, nunca regravadas):
  Início para admin, financeiro, sem Financeiro (`previsao`), sem permissão, admin em modo privado, financeiro em modo privado,
  mês sem faturamento (relógio em 12/01/2027) e redirecionamento do operador para `/producao-real` — **todos iguais**.
  Única diferença aprovada: A15 (título). Rodada final da suíte inteira: **26/26**.
- **Rede**: lista de chamadas REST (caminho + select) por perfil idêntica à de antes (`rede-inicio-*`, 4 perfis) — perfis sem
  Financeiro não passam a receber valores financeiros novos.
- vitest pertinente (financeiro-ui, custo-hora, lib): **602/602**. Suíte completa: 2513/2527 — as **14 falhas são as
  preexistentes** da linha de base (6 arquivos de outros módulos: intelligence/evals, desvios, funcionarios, validacao-previsao,
  visao-geral, relatorios/arquivo).
- `tsc --noEmit`: 0 erros. ESLint nos arquivos tocados: 0 erros (3 avisos preexistentes no SittechApp).
- `next build`: OK (com o ambiente local isolado).

Capturas: `C:\dev\Sittech-Fase7\inicio\` — `inicio-admin-1920-claro.png`, `inicio-financeiro-1366-escuro.png`, `inicio-admin-390-claro.png`.

## Pendências / riscos

- **PV1** (decisão pendente do usuário): nada mudou em bloqueio de página.
- Paleta do gráfico de tendência: mantida a do app (THEMES), não recolorida — evita mexer nas funções de desenho.
- Formatação de números mantida exatamente (ex.: "-191.3%" com ponto); nenhuma repontuação pt-BR nesta fase.
- Validação visual feita em capturas (1920/1366/390, claro e escuro); não houve teste com usuário real.

## GO/NO-GO

**GO** para revisão/integração em DEV. Não publicado.
