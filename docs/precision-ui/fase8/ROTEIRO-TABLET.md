# Homologação no tablet da fábrica — roteiro simples (Fase 8)

Para quem vai testar: não precisa saber nada técnico. Siga cada passo, marque **OK** ou **PROBLEMA** e, se der problema, tire uma foto da tela.

## Antes de começar (responsabilidade da equipe técnica, não de quem testa)
- O teste é feito numa **cópia de teste** do sistema, com dados de teste. **Nada é gravado na produção.**
- O endereço da cópia de teste e o usuário de teste são entregues junto com este roteiro. Se o endereço for `sittech-app.vercel.app` (produção), **pare**: esse não é o ambiente de teste.
- Situação atual: a cópia de teste ainda precisa ser publicada como "Preview" (endereço temporário), o que depende de autorização (ver Plano de publicação, passo 0).

Anote: data ____ / hora ____ / tablet (modelo) ________ / quem testou ________ / Wi-Fi da fábrica: sim ☐ não ☐

## 1. Entrar e navegar
| # | Faça | Esperado | OK / PROBLEMA |
|---|---|---|---|
| 1.1 | Abra o endereço de teste e entre com o usuário de teste | Entra direto na tela inicial, sem erro | |
| 1.2 | Toque no botão do menu (☰) | O menu abre por cima da tela | |
| 1.3 | Toque em "Apontamento" | Abre a tela de apontamento | |
| 1.4 | Gire o tablet (deitado ↔ em pé) | A tela se ajusta, nada fica cortado | |

## 2. Apontamento
| # | Faça | Esperado | OK / PROBLEMA |
|---|---|---|---|
| 2.1 | Escolha uma máquina, o produto e a etapa | Todos os botões são fáceis de tocar com o dedo, sem errar | |
| 2.2 | Toque no campo de quantidade | Abre o **teclado numérico**; o campo continua visível acima do teclado | |
| 2.3 | Digite 10 e confirme | Aparece a confirmação de lançamento | |
| 2.4 | Toque **duas vezes rápido** no botão de confirmar em outro lançamento | Grava **um** lançamento só (confira no passo 5) | |
| 2.5 | Role a lista de máquinas até o fim | Rola suave, sem travar, nada escondido atrás do teclado | |

## 3. Parada de máquina
| # | Faça | Esperado | OK / PROBLEMA |
|---|---|---|---|
| 3.1 | Registre uma parada numa máquina (motivo qualquer) | A máquina aparece como parada; a legenda "N paradas agora" aumenta em 1 | |
| 3.2 | Encerre essa parada | A máquina volta ao normal; o contador desce | |

## 4. Regularização
| # | Faça | Esperado | OK / PROBLEMA |
|---|---|---|---|
| 4.1 | Em "Apontamentos realizados", toque em "REGULARIZAR APONTAMENTOS ANTERIORES" | Abre a janela de regularização, com os campos fáceis de tocar | |
| 4.2 | Preencha um lançamento de um dia anterior e confirme | Pede confirmação; grava uma vez só e aparece na lista | |

## 5. Consultas
| # | Faça | Esperado | OK / PROBLEMA |
|---|---|---|---|
| 5.1 | Abra "Apontamentos realizados" | Aparecem os lançamentos do passo 2 (só **um** do passo 2.4) | |
| 5.2 | Abra "Faltas e Ausências" e registre uma falta de teste | A falta aparece na lista | |
| 5.3 | Abra "Escala de Produção" | A escala aparece completa; dá para rolar para os lados se precisar | |

## 6. Conexão instável (somente no ambiente de teste)
| # | Faça | Esperado | OK / PROBLEMA |
|---|---|---|---|
| 6.1 | Ligue o modo avião, tente lançar uma quantidade | Aparece aviso de erro claro; **não** aparece "lançado com sucesso" | |
| 6.2 | Desligue o modo avião e lance de novo | Grava normalmente, uma vez só | |

## 7. Leitura na luz da fábrica
| # | Faça | Esperado | OK / PROBLEMA |
|---|---|---|---|
| 7.1 | Perto da máquina, com a luz normal da fábrica, leia os números da tela a um braço de distância | Dá para ler sem esforço, no tema claro e no escuro | |

**Resultado:** todos OK → Apontamento, Escala e Operação ficam "Homologados" no tablet. Qualquer PROBLEMA → envie as fotos; a publicação dessas telas espera a correção.
