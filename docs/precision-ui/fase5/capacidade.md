# Fase 5: Capacidade semanal no Precision UI

Data: 03/12/2026 · Branch: `feat/precision-ui-capacidade` (worktree `.worktrees/feat-capacidade`), criada a partir de `feat/precision-ui-produtos` (5201c55).
Commits: `8e4a080` (ambiente e2e + ANTES), `c2d072c` (redesign), `e6a8775` (testes DEPOIS + capturas).
Nada publicado: sem push, merge ou deploy, e nada em PROD.

## 1. Resultado

A tela `/capacidade` agora usa o design system Precision (`[data-ui="precision"]`). Foram usados PageHeader + WeekSelector, Alert, EmptyState, MetricGroup, CapacityMeter, Badge e SectionHeader.
A leitura segue esta ordem:

1. Semana.
2. Aviso de sobrecarga.
3. Resumo e números da semana.
4. Alocação por produto (tabela) e capacidade por operação (régua com marca de 100%).
5. Configuração TEMPORÁRIA da semana (máquinas e dias).
6. Cadastro PERMANENTE (padrão de dias úteis).

Acima de 100% aparece como **SOBRECARGA**: hachura vermelha após a marca de 100%, selo "▲ Sobrecarga" e aviso no topo com o nome das operações. Nunca aparece como concluído.

Componentes locais em `src/features/capacidade/components/`: `LeituraDaSemana`, `AlocacaoPorProduto`, `CapacidadePorOperacao` (+ `AvisoSobrecarga`), `ConfiguracaoDaSemana` (`MaquinasDaSemana`, `CadastroPermanente`) e `Interruptor`.
Os textos e números vêm de `src/features/capacidade/apresentacao.ts`, que contém cópias literais das expressões que antes estavam inline na página. Nenhuma fórmula nova foi criada.
O CSS está em `src/features/capacidade/capacidade.css`, com escopo `.pxcap-*` e pontos de quebra em 1499, 1279, 1023 e 767 px. No celular, a tabela vira uma lista rotulada.

## 2. Inventário preservado (tudo o que a tela tinha continua)

| Bloco / ação | Como está agora |
|---|---|
| Navegação de semana (anterior/próxima, rótulo) | WeekSelector no PageHeader; mesmo estado e mesmo hook |
| Erros dos hooks (custos, previsões, máquinas, operações) | Alert crítico com a mesma mensagem (`cap-erro`) |
| Semana sem previsão | EmptyState com o mesmo texto |
| Produtos com rotas alternativas / Produto Único | os **dois** `IndicadorIndisponivel` mantidos; indisponível nunca vira 0 (teste e2e) |
| Resumo (atendidos, com déficit, sem capacidade, sem fluxo, horas ociosas) | mesmos textos e valores; tom só quando o valor é maior que 0 (mudança intencional: antes "Com déficit" era sempre âmbar e "Fora" sempre vermelho) |
| Tabela de alocação (ordem do motor, lucro/hora, previsto, alocado, situação, gargalo) | mesma ordem e textos; situação com glifo além da cor (✓ ◆ ▲ ·) |
| Uso por operação (`Xh de Yh · Z%`, detalhe de máquinas e ociosas) | mesmos textos; régua CapacityMeter `overflow="overload"`; aria com o mesmo % arredondado da tela |
| Máquinas da semana (liga/desliga por semana) | interruptores `role="switch"` agrupados por operação; selo "Só esta semana"; mesma função `toggleMaquinaIndisponivelSemana` |
| Máquina em Parada aberta (Produção Real) | "— em Parada", interruptor desligado e desabilitado, mesmo `title` |
| Dias produtivos da semana | mesmo texto ("definidos na Previsão Semanal") |
| Padrão de dias úteis (empresa) | campo "Padrão de dias úteis por semana (semanas novas)" em bloco "Cadastro permanente da empresa", separado do temporário |
| Explicação da priorização por lucro/hora | texto literal mantido |
| Modais | a tela não tem modais próprios (o AccountModal é do shell) |
| Permissões | perfil sem "capacidade" continua bloqueado; nada mudou em guardas |

Não foi criado nenhum indicador. Não existe capacidade por máquina individual nesta tela, e ela não foi inventada.

## 3. Arquivos protegidos

O manifesto é `motores-protegidos.sha256.json` + adendo da Fase 1.

| Arquivo | Base 5201c55 (= manifesto) | Depois | Natureza |
|---|---|---|---|
| `src/features/capacidade/CapacidadeSemanalPage.tsx` (misto) | `da3d248aefc09aa9…` | `eefab345413b21a2…` | só JSX de retorno e imports; hooks, `useMemo`, cálculos, `toggleMaquinaIndisponivelSemana`, gravação do padrão e guardas idênticos |

- `git diff 5201c55 -- src/lib src/hooks supabase`: 0 arquivos.
- `calculations.ts`, `types.ts`, `selectors.ts`, `diasEEquipe.ts`, `indisponibilidadeEfetiva.ts` e os `__tests__` existentes estão intactos.
- Também intactos: `pecasInteiras`, rotas alternativas, etapas compartilhadas, persistência, consultas, hooks e permissões.
- Arquivos não protegidos alterados:
  - `vitest.setup.ts`: mock global de `next/font/local`, porque o teste protegido `paginaRotasAlternativas.test.tsx` renderiza a página e a fonte Archivo do DS precisa de mock.
  - `tsconfig.json`: exclui `e2e-capacidade`.

## 4. Testes (números)

| Verificação | Resultado |
|---|---|
| Playwright DEPOIS (`e2e-capacidade/capacidade.e2e.ts`) | **10/10** |
| ANTES × DEPOIS | idênticos em textos, números, ordem, tons da tabela e máquinas: 4 semanas × perfil admin + perfil só Capacidade + modo privado |
| Persistência | configuração TEMPORÁRIA (desliga/religa Rosqueadeira 5 só em 14/12, persiste após recarregar) e PERMANENTE (padrão 5→6→5, só muda semana sem dias definidos) |
| Outros e2e | Parada aberta, erro de carregamento, teclado/nome acessível e sobrecarga (167% ≠ 100%) |
| vitest pertinente | 28 arquivos, **405** testes ok (inclui `apresentacao.test.ts`: equivalência com cópias literais das expressões antigas) |
| vitest completo | 15 falhas: as **14 pré-existentes** da base (validacaoPrevisao 4, funcionarios 2, desvios 1, visaoGeral 1, arquivo 4, evals 2) + `src/lib/escala/__tests__/reprodutibilidade.test.ts`, intermitente (sequências aleatórias; passou em 2 de 4 execuções; código não tocado) |
| Golden de motores (cópia temporária, CI=true) | 6 arquivos, **74/74** |
| `tsc --noEmit` | 0 erros |
| eslint (arquivos tocados) | 0 erros; 1 aviso pré-existente (exhaustive-deps de `getLucroHora`) |
| `next build` | ok (`/capacidade` estática) |
| `e2e/motores/validar-motores.mjs` | **não executado**: recria o `sittech_e2e` compartilhado (portas 3100/54321) de outros agentes. Os motores não mudaram (diff 0) |

Nenhuma referência nova foi aprovada automaticamente. A referência ANTES foi gravada com o código da base e fica fora do git (`e2e-capacidade/referencia/`, ignorada).

## 5. Ambiente isolado e desvio registrado

- Next na 3102, gateway na 54324, PostgREST na 54334 (WSL) e banco `sittech_e2e_capacidade`, que é cópia do `sittech_e2e` + `e2e-capacidade/dados-sinteticos.sql`, com trava de nome de banco.
- O PostgREST não respondia do Windows, então foi usado o IP do WSL (`PGRST_HOST`) e uma **cópia** do gateway no scratchpad. O original não foi alterado.
- **Defeito do gateway compartilhado (não corrigido no original):** o gateway guarda a origem CORS numa variável global (`origemAtual`). Chamadas do servidor sem `Origin` (processamento da Escala após gravar a semana) competem com as do navegador e devolvem o cabeçalho errado, o que causa `net::ERR_FAILED` no segundo salvamento.
  - A cópia usada na Fase 5 calcula a origem por requisição em `/rest/v1`.
  - Recomendação: aplicar essa correção ao gateway original quando o dono autorizar.
- Os dados sintéticos cobrem estes casos:
  - semana com rotas alternativas (30/11);
  - semana vazia (07/12);
  - semana suficiente (14/12);
  - sobrecarga com 2 etapas na mesma máquina (Maquina Automatica 8, 167%);
  - 3 produtos disputando a etiquetadora (atendido, déficit, sem capacidade);
  - produto sem fluxo;
  - Etiquetadora 16 indisponível só em 21/12, com 4 dias;
  - Parada **real** (`ocorrencias_maquina`) na Montagem 14 (Plug);
  - perfil `capacidade@e2e.invalid` só com a permissão "capacidade".
- Encerrado ao final: Next, gateway e PostgREST 54334. O banco `sittech_e2e_capacidade` foi **apagado**. Para recriá-lo, copie o `sittech_e2e` e aplique `dados-sinteticos.sql`. O arquivo de configuração com o segredo JWT local foi removido. O Postgres compartilhado continua ligado (é de outros agentes).

## 6. Capturas

As capturas estão em `C:\dev\Sittech-Fase5\capacidade\` (39 arquivos):

- `antes-01…10`: tela antiga.
- `01–04`: 1920 e 1366, claro e escuro.
- `05–06`: página inteira.
- `07`: tablet 768.
- `08–09`: celular 390.
- `10` e `10b`: sobrecarga.
- `11`: rotas alternativas.
- `12`: semana vazia.
- `13`: configuração da semana.
- `14`: cadastro permanente.
- `15`: perfil sem Financeiro.
- `16`: modo privado.
- `17`: erro.
- `18`: carregando.
- `19`: acesso negado.
- `30–35`: antes × depois lado a lado.

## 7. Conflitos esperados com a V15 (`feat/v15-preco-protegido`, não mesclada)

A V15 altera:

- `CapacidadeSemanalPage.tsx`: imports, `verPreco`, `prioridadeAlocacao`, texto do resumo, texto de referência da ordenação, coluna lucro/hora e `explicacao`.
- `calculations.ts`: `pecasInteiras`, `prioridadeNeutra`. Não foi tocado aqui, então não há conflito de texto.
- `calculations.test.ts`.

O conflito real ficará no JSX de `CapacidadeSemanalPage.tsx`. Ao mesclar:

1. Mantenha a lógica da V15 (`verPreco`, `prioridadeAlocacao`) e a estrutura Precision.
2. Passe para `AlocacaoPorProduto`: `refOrdenacao` com o texto neutro da V15, `rotuloLucroHora=""` e `lucroHoraTexto={() => ""}` quando `!verPreco`. Essas props já existem para isso.
3. Coloque o `AvisoPrecoOculto` da V15 acima da tabela.
4. Em `ResumoDaSemana`, o texto que cita lucro/hora está fixo. Será preciso uma prop para receber a frase neutra da V15.
5. Use o texto da V15 na `explicacao` de `MaquinasDaSemana`.
6. Depois, regrave a referência ANTES com a V15 aplicada. Não aprove automaticamente.

Até a V15 entrar, há uma **exposição pré-existente** de R$:

- O lucro/hora continua visível em modo privado e para o perfil sem Financeiro.
- O perfil só Capacidade vê valores diferentes (R$ 688/413/138…), porque não lê custos.

O redesign manteve esse comportamento de propósito (identidade com o ANTES). Quem resolve é a V15.

## 8. Alinhamento com a Previsão Semanal

- A Capacidade só **lê** máquinas e dias da semana definidos na Previsão. O único ponto de escrita é o interruptor por semana, que usa a mesma RPC `upsert_previsao_semana`.
- Efeito pré-existente: gravar uma máquina **materializa** `previsao_dias_produtivos` da semana. A partir daí, mudar o padrão permanente não altera mais aquela semana. O teste e2e documenta isso pela ordem dos testes.
- Se a fase da Previsão mexer em `vitest.setup.ts` ou `tsconfig.json`, o conflito é trivial: são linhas adicionadas.
- Os vocabulários devem ficar iguais nas duas telas: "Só esta semana" × "Cadastro permanente" e "indisponível nesta semana". Recomendo que a Previsão use o mesmo `Interruptor`.

## 9. Candidatos a promoção para o design system

- `Interruptor` (switch acessível com rótulo e estado): não há switch no DS.
- Padrão "aviso de sobrecarga no topo + régua com marca de 100%" (`AvisoSobrecarga` + `CapacityMeter overflow="overload"`): útil para a Escala e a Previsão.
- Separação visual temporário × permanente (selo "Só esta semana" e placa tracejada "Cadastro permanente").

## 10. Riscos e decisões pendentes

1. **Comportamento do motor, não da tela:**
   - "Duas etapas na mesma máquina" aparece como **Atendido**, enquanto a máquina está em 167%. É artefato da alocação gulosa.
   - "Etiquetar" lê 100%, mas o detalhe diz "mais 1 máquina por 34.9h".
   - Ambos foram preservados. Se forem defeito, a correção é no motor e precisa de decisão.
2. A referência de texto da Fase 0 (`telas-leitura`, capacidade) vai divergir quando esta branch entrar. É preciso regravar com aprovação humana.
3. Mudança visual intencional: os números do topo só ganham cor quando são maiores que 0.
4. O defeito de CORS do gateway compartilhado (seção 5) pode reaparecer em outros agentes que gravem e acionem a Escala.
5. `validar-motores.mjs` não rodou neste ambiente. Rodar quando o `sittech_e2e` estiver livre.
