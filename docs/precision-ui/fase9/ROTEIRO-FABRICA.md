# Teste no tablet da fábrica — checklist (Fase 9, atualizado na Fase 10 em 11/12/2026)

**Para quem vai testar:** não precisa saber nada técnico. Faça cada passo e marque **OK** ou **PROBLEMA**. Se der problema, tire uma foto da tela e anote o número do passo.

**Importante**
- **Link de teste:** https://sittech-app-git-homolog-precision-ui-sittech.vercel.app
  - Primeiro aparece a tela da Vercel: entre com a conta da Vercel do Mikael (uma vez por aparelho).
  - Depois aparece o login do Sittech: use os e-mails de teste.
- **Usuários e senhas de teste:** só no arquivo `C:\dev\Sittech-Homologacao\ACESSO-HOMOLOGACAO.txt` (entregue à parte; não copie as senhas para outro lugar).
- **Qual usuário em cada parte:**
  - A, B, C1–C3 e D: "Operador" (ou "Supervisão");
  - C4, E e F: "Administrador". Na fábrica real, só administradores têm Escala, Relatórios e Regularização.
- **Semanas da Escala:**

  | Cenário | Semana |
  |---|---|
  | 16 pessoas | **28/12/2026** |
  | 25 pessoas | **14/12/2026** |
  | 50 pessoas | **21/12/2026** |

  Use as setas ‹ › ao lado da semana.
- No topo de toda tela aparece a faixa **"AMBIENTE DE TESTE · dados fictícios"**. Se ela não aparecer, ou se o endereço for `sittech-app.vercel.app`, **pare**: esse é o sistema real.
- Nada do que você fizer aqui afeta a fábrica. Pode lançar, errar e excluir à vontade.

**O que mudou desde a Fase 9 (11/12/2026)**
- As escalas das 3 semanas agora estão geradas e completas.
- O passo E agora é feito com o "Administrador", e não mais com a "Supervisão", que não tem a tela Escala nem na fábrica real.
- A semana de 16 pessoas passou a ser 28/12. A de 07/12 já estava quase toda no passado.
- O C4 usa as datas liberadas 05/11 e 06/11.
- No F, use o relatório gerado no teste (código `ESC-PLAN-2026-51-…`) ou gere um novo. Os relatórios antigos da lista vieram da cópia sem o arquivo PDF, então o "Baixar PDF" deles dá erro de propósito. O "Verificar" funciona em todos.

**Avisos que podem aparecer e são esperados (não marque como PROBLEMA)**
- Na Escala:
  - "PLANO FUTURO / AINDA NÃO LIBERADO PARA PRODUÇÃO";
  - "Uma atualização automática da escala não pôde ser processada": é um registro antigo, de 06/11, que veio da cópia.
- **Não toque** em "Regerar a partir do próximo período". A cópia de teste está em modo manual, como a fábrica, e o botão só mostra um aviso.

Anote antes de começar:
- data: ____
- hora: ____
- tablet (modelo): ________
- quem testou: ________
- Wi-Fi da fábrica: sim ☐ não ☐

## A. Geral (faça primeiro)
| # | Faça | Esperado | OK / PROBLEMA |
|---|---|---|---|
| A1 | Entre com o usuário de teste "Operador" | Abre em poucos segundos, sem erro | |
| A2 | Deite o tablet (paisagem) e depois coloque em pé (retrato), em cada tela abaixo | Nada fica cortado nem sobreposto | |
| A3 | Leia os números a um braço de distância, na luz normal da fábrica | Lê sem esforço | |
| A4 | Toque nos botões com o dedo, sem caneta | Acerta na primeira vez | |
| A5 | Ao trocar de tela, observe a velocidade | Nenhuma tela demora mais que uns 3 segundos | |

## B. Apontamento
| # | Faça | Esperado | OK / PROBLEMA |
|---|---|---|---|
| B1 | Escolha máquina, produto e etapa | Escolha fácil, botões grandes | |
| B2 | Toque na quantidade | Abre o **teclado numérico**; o campo continua visível | |
| B3 | Lance 10 peças boas e confirme | Aparece "lançado"; a tela mostra o lançamento | |
| B4 | Lance com **refugo** (ex.: 8 boas + 2 refugo) | Grava as duas quantidades | |
| B5 | Lance **sem produção**, com um motivo | Grava com o motivo | |
| B6 | Toque **duas vezes rápido** no confirmar | Grava **um** lançamento só | |
| B7 | Registre uma **parada** de máquina e depois encerre | A máquina aparece parada e depois volta ao normal | |
| B8 | Ligue o **modo avião** e tente lançar | Aviso claro de erro; **nunca** "lançado com sucesso" | |
| B9 | Desligue o modo avião e lance de novo | Grava uma vez só | |

## C. Apontamentos realizados
| # | Faça | Esperado | OK / PROBLEMA |
|---|---|---|---|
| C1 | Abra a lista | Aparecem os lançamentos de B3–B9 (um só do B6) | |
| C2 | Use os filtros (data, máquina) | A lista muda certo; dá para rolar até o fim | |
| C3 | Edite um lançamento seu de hoje, se o perfil permitir | Pede confirmação, grava e mostra a mudança | |
| C4 | Como **Administrador**: toque em "REGULARIZAR APONTAMENTOS ANTERIORES" e lance na data **05/11 ou 06/11** | Janela fácil de usar; pede confirmação; grava uma vez | |
| C5 | Abra e feche as janelas (botão fechar e fora da janela) | Abrem e fecham sem travar | |

## D. Faltas e Ausências
| # | Faça | Esperado | OK / PROBLEMA |
|---|---|---|---|
| D1 | Registre uma falta de teste | Aparece na lista | |
| D2 | Registre um atraso e encerre | Aparece como encerrado | |

## E. Escala de Produção (entre como "Administrador")
| # | Faça | Esperado | OK / PROBLEMA |
|---|---|---|---|
| E1 | Abra a semana de **28/12** (**16 funcionários**) | A escala aparece completa e o cabeçalho fica fixo ao rolar | |
| E2 | Abra a semana de **14/12** (**25 funcionários**) | Idem; a primeira coluna fica fixa ao rolar para o lado | |
| E3 | Abra a semana de **21/12** (**50 funcionários**) | Idem; rolagem suave, sem travar | |
| E4 | Gere o PDF da escala | O PDF abre ou baixa no tablet | |

As semanas também estão no arquivo de acesso. Na semana de 50 pessoas, muita gente aparece "Sem posto": é o esperado, porque há mais pessoas do que máquinas.

## F. Relatórios
| # | Faça | Esperado | OK / PROBLEMA |
|---|---|---|---|
| F1 | Abra Relatórios | Lista legível, linhas compactas | |
| F2 | Toque em "Baixar PDF" no relatório gerado no teste (código `ESC-PLAN-2026-51-…`, ou o que você gerou no E4) | O PDF abre ou baixa | |
| F3 | Toque em "Verificar" | Mostra que o relatório é autêntico | |

## Resultado
- **Tudo OK:** os 5 módulos (Escala, Apontamento, Apontamentos realizados, Faltas e Ausências, Relatórios) ficam **homologados no tablet**.
- **Algum PROBLEMA:** envie as fotos com o número do passo. A publicação espera a correção.

Esta etapa só é considerada feita com o teste real no tablet; a simulação no computador não conta.
