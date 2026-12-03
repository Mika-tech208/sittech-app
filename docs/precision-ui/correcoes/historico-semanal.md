# Correção — Histórico semanal da Previsão mostrava "—" (mais de 6 semanas de apontado real)

Branch `fix/previsao-historico-semanal` (worktree `.worktrees/fix-historico-semanal`), criada de `origin/main` `f10e322` (com a V15).
Commit: `17d1c3d`. Nada publicado: sem push, PR, merge, deploy nem escrita em PROD.

## 1. Três situações que a linha precisa distinguir

| Situação | O que é | Como fica agora |
|---|---|---|
| **Ausência legítima** | semana ≥ 26/10 sem apontamento (ex.: 14/12 sintética) — a consulta responde vazio | `R$ 0,00 *` e `0%` (igual a antes) |
| **Indisponível por regra** | semana < 26/10 (metodologia histórica: Realizado manual; o apontado real nem é consultado) | igual a antes (valor manual) |
| **Defeito** | a consulta da semana **falhou** (rede, CORS, erro do banco, exceção) | antes: "—" (igual a "carregando", sem aviso, sem nova tentativa). Agora: até 2 novas tentativas; se ainda falhar, **"indisponível"** com explicação no `title` — nunca zero |

## 2. Causa raiz (comprovada)

`useApontadoRealSemanas` (`src/hooks/useApontadoRealSemana.ts`) busca o apontado real em lotes de 6 semanas e **engolia o erro por semana**:
`buscarSemana` devolve `null` quando a RPC falha e a semana simplesmente **não entrava no mapa** → `calcularHistoricoSemanal` usa `realizado: null` → "—".
Sem nova tentativa (só na próxima atualização de 60 s / retorno à aba), sem diferença visual entre "carregando" e "falhou". Agravantes do mesmo código:
- uma atualização periódica que falhasse **apagava** o valor já carregado da semana (o mapa era substituído inteiro);
- uma exceção numa semana rejeitava o `Promise.all` e o histórico inteiro ficava sem apontado real.

**Por que "o 2º lote às vezes não chega"** (Fase 5): medido com CDP no ambiente isolado — as requisições do 2º lote (07/12 e 14/12) terminavam em
`net::ERR_FAILED` com `corsError: AllowOriginMismatch` (resposta `200`, mas `Access-Control-Allow-Origin: http://127.0.0.1:3100` para a página da 3102).
O gateway local de testes guardava a origem CORS numa **variável global**; chamadas do servidor Next sem `Origin` (feitas na mesma hora em que o 2º lote sai)
trocavam o cabeçalho das respostas do navegador. Esse gatilho é **da infraestrutura de teste** e já foi corrigido por outro agente em `33cb499`
(`fix(e2e): gateway passa a origem CORS por requisição`, 03/12 18:51). Não é corrida no React nem lote perdido no código: o hook só ficava com as semanas
que vieram, e o defeito do software é **não tratar a falha** — o mesmo acontece em PROD com qualquer falha passageira (rede da fábrica, pooler, 5xx).

Reprodução natural com o gateway antigo (`C:\dev\Sittech-Correcoes\e2e\ambiente\gateway-origem-global-ANTES-33cb499.mjs`), contexto novo por carga:
- **antes**: 07/12 e 14/12 com "—" em 2/12 cargas (rodada de prova) e 8/12 (sonda inicial), sempre com 2 requisições do apontado real falhando;
- **depois** (2 rodadas): 0/12 cargas com "—", mesmo com 8 e 10 requisições falhando — as novas tentativas recuperam.

## 3. Reprodução determinística (falha antes, passa depois)

- **Unitário** `src/hooks/__tests__/useApontadoRealSemanas.test.tsx` (RPC simulada por semana; cálculo real): falha passageira do 2º lote; falha persistente
  (marcada, 3 chamadas, nunca zero); exceção numa semana não derruba as outras; ausência legítima = mapa vazio, não falha; atualização com falha mantém
  o valor. Antes: 5/5 falham. Depois: 5/5.
- **Playwright** (`C:\dev\Sittech-Correcoes\e2e\historico.e2e.ts`, falha injetada com `route.abort`):

| Cenário | Antes | Depois |
|---|---|---|
| 1ª tentativa de 07/12 e 14/12 falha | `R$ 12.600,00 — * —` / `R$ 31.600,00 — * —` | `R$ 14.100,00 R$ 4.230,00 * 32%` / `R$ 31.600,00 R$ 0,00 * 0%` |
| 14/12 falha sempre | `— * —` | `indisponível * —` (title: "Não foi possível carregar o apontado real desta semana. Nova tentativa automática em até 60 s."); 07/12 normal |
| 14/12 sem apontamento (sem falha) | `R$ 0,00 * 0%` | `R$ 0,00 * 0%` |
| atualização (foco na aba) com falha em 26/10 | valor some → `— * —` | mantém `R$ 34.258,89 * 68%` |

Gateway atual (origem por requisição): depois 5/5, 0/12 cargas com falha de rede.

## 4. Correção (mínima)

- `src/hooks/useApontadoRealSemana.ts` (`useApontadoRealSemanas`): até 2 novas tentativas por semana (0,4 s e 1,2 s); exceção tratada por semana;
  devolve `{ mapas, falhas }`; falha mantém o valor anterior da semana. Lotes de 6 e atualização de 60 s inalterados. `useApontadoRealSemana` (semana atual) não mudou.
- `src/features/previsao/PrevisaoSemanalPage.tsx`: lê `{ mapas, falhas }`; célula Realizado mostra "indisponível" (com `title`) quando a semana falhou e não há valor; "—" continua só para "carregando".

Não mudou: `calcularApontadoReal`, `calcularHistoricoSemanal`, regra de vigência (26/10), RPC, permissões, preço congelado, arredondamentos.

## 5. PROD (somente leitura, 03/12)

15 previsões com itens (24/08 a 30/11); semanas na metodologia apontado real (≥ 26/10): **6** (26/10 a 30/11) → hoje cabe num único lote.
O 2º lote passa a existir quando a semana 07/12 tiver itens. O defeito de fundo (falha engolida = "—") já vale hoje para qualquer semana cuja consulta falhe.

## 6. Verificações

| Verificação | Resultado |
|---|---|
| vitest completo | 2.307 ok / 15 falhas = as **14 preexistentes** + 1 *timeout* de 5 s (`reprodutibilidade`, máquina carregada; isolado 42/42 ok) |
| `tsc --noEmit` (após `next typegen`) | 0 erros |
| eslint (3 arquivos) | 0 erros; 3 avisos **preexistentes** (`exhaustive-deps` em `PrevisaoSemanalPage.tsx` 204/237, idênticos em `f10e322`) |
| `next build` | ok |
| Playwright isolado | antes 5/5 (comportamento defeituoso registrado) · depois 5/5 (gateway antigo, 2 rodadas) e 5/5 (gateway atual) |

Ambiente: o mesmo de `analisar-cobertura.md` §6 (banco `sittech_e2e_fix`, PostgREST 54334, gateway 54324, Next 3102).

## 7. Evidências (`C:\dev\Sittech-Correcoes\historico-semanal\`)

`antes-natural-com-falha.png` (gatilho real) · `antes-|depois-passageira.png` · `antes-|depois-persistente.png` · `antes-|depois-atualizacao-com-falha.png`.

## 8. Observações

- Integração com `feat/precision-ui-previsao`: a Fase 5 lê `useApontadoRealSemanas` no `PrevisaoSemanalPage` redesenhado — ao mesclar, trocar por `{ mapas, falhas }` e aplicar o mesmo "indisponível" na célula. A normalização `SEMANAS_HISTORICO_INSTAVEIS` do `e2e-previsao/comum.ts` pode ser retirada.
- Sugestão (não feita): `useApontadoRealSemana` (semana atual) já mostra erro explícito; não precisou de mudança.
