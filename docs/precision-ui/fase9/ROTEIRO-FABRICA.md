# Teste no tablet da fábrica — checklist (Fase 9)

**Para quem vai testar:** não precisa saber nada técnico. Faça cada passo e marque **OK** ou **PROBLEMA**. Se der problema, tire uma foto da tela e anote o número do passo.

**Importante**
- O teste usa a **cópia de teste**. O endereço e o usuário de teste estão em `C:\dev\Sittech-Homologacao\` (entregues à parte).
- Na tela aparece o aviso de ambiente de teste.
- Se o endereço for `sittech-app.vercel.app`, **pare**: esse é o sistema real.
- Nada do que você fizer aqui afeta a fábrica. Pode lançar, errar e excluir à vontade.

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
| C4 | Toque em "REGULARIZAR APONTAMENTOS ANTERIORES" e lance um dia anterior | Janela fácil de usar; pede confirmação; grava uma vez | |
| C5 | Abra e feche as janelas (botão fechar e fora da janela) | Abrem e fecham sem travar | |

## D. Faltas e Ausências
| # | Faça | Esperado | OK / PROBLEMA |
|---|---|---|---|
| D1 | Registre uma falta de teste | Aparece na lista | |
| D2 | Registre um atraso e encerre | Aparece como encerrado | |

## E. Escala de Produção (entre como "Supervisão")
| # | Faça | Esperado | OK / PROBLEMA |
|---|---|---|---|
| E1 | Abra a semana com **16 funcionários** | A escala aparece completa e o cabeçalho fica fixo ao rolar | |
| E2 | Abra a semana com **25 funcionários** | Idem; a primeira coluna fica fixa ao rolar para o lado | |
| E3 | Abra a semana com **50 funcionários** | Idem; rolagem suave, sem travar | |
| E4 | Gere o PDF da escala | O PDF abre ou baixa no tablet | |

As semanas de cada cenário estão indicadas no arquivo de acesso.

## F. Relatórios
| # | Faça | Esperado | OK / PROBLEMA |
|---|---|---|---|
| F1 | Abra Relatórios | Lista legível, linhas compactas | |
| F2 | Toque em "Baixar PDF" | O PDF abre ou baixa | |
| F3 | Toque em "Verificar" | Mostra que o relatório é autêntico | |

## Resultado
- **Tudo OK:** os 5 módulos (Escala, Apontamento, Apontamentos realizados, Faltas e Ausências, Relatórios) ficam **homologados no tablet**.
- **Algum PROBLEMA:** envie as fotos com o número do passo. A publicação espera a correção.

Esta etapa só é considerada feita com o teste real no tablet; a simulação no computador não conta.
