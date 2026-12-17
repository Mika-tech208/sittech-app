# Teste no tablet: rodada única de hoje (17/12/2026)

São cerca de 25 minutos e só se usa o sistema, nada técnico. Marque **OK** ou **PROBLEMA** em cada linha. Se der problema, tire uma foto da tela e anote o número.

## Antes de começar
- **Quando:** entre **13:00 e 16:50**, no horário de turno. Fora do turno (almoço das 11:55 às 13:00 e depois das 17:00) a tela de Apontamento fica em "Carregando os postos programados…", porque não existe período aberto. Isso já é conhecido e não é defeito novo.
- **Onde:** no tablet da fábrica, navegador **Chrome**, endereço **https://sittech-app-git-homolog-precision-ui-sittech.vercel.app**
  1. Primeiro aparece a tela da **Vercel**: entre com a sua conta da Vercel (só na primeira vez).
  2. Depois aparece o login do **Sittech**: use os usuários de teste. As senhas estão no arquivo de acesso da homologação, o mesmo de hoje.
- **Confira:** no topo deve aparecer **"AMBIENTE DE TESTE · dados fictícios"**. Se não aparecer, **pare**.
- Pode lançar, errar e excluir à vontade: nada aqui afeta a fábrica.
- **Não toque** em "Regerar a partir do próximo período" nem em "Tentar novamente".
- **Trocar de usuário:** nome no canto superior direito → **Sair** → entrar com o outro.

## Parte 1: Operador 1 (teste)
| # | Tela | Faça | Deve acontecer | OK / PROBLEMA |
|---|---|---|---|---|
| 1 | Entrada | Entre como **Operador 1 (teste)** | Abre em poucos segundos, sem erro | |
| 2 | **Apontamento** | Escolha máquina, produto e etapa; toque na quantidade | Abre o teclado numérico e o campo continua visível | |
| 3 | Apontamento | Lance **10 peças boas** e confirme | Aparece "Apontamento salvo" | |
| 4 | Apontamento | Lance **8 boas + 2 refugo** | Grava as duas quantidades | |
| 5 | Apontamento | Toque **duas vezes rápido** no confirmar | Grava **um** lançamento só | |
| 6 | Apontamento | "Informar máquina parada", registre a parada e depois encerre | A máquina aparece parada e depois volta ao normal | |
| 7 | Apontamento | Ligue o **modo avião**, tente lançar e depois desligue | Aparece um aviso de erro, **nunca** "salvo". Ao lançar de novo, grava uma vez | |
| 8 | **Apontamentos realizados** | Abra a lista e use os filtros | Aparecem os lançamentos de 3 a 7; dá para rolar até o fim | |
| 9 | **Faltas e Ausências** | Registre uma **falta** de teste; registre um **atraso** e encerre | Os dois aparecem na lista; o atraso como encerrado | |
| 10 | Todas acima | Gire o tablet (deitado e em pé) e leia a um braço de distância | Nada cortado nem sobreposto; leitura fácil; botões acertam com o dedo | |

## Parte 2: Supervisão de Produção (teste)
| # | Tela | Faça | Deve acontecer | OK / PROBLEMA |
|---|---|---|---|---|
| 11 | Apontamentos realizados | Abra a lista | Vê os mesmos lançamentos do Operador | |
| 12 | Faltas e Ausências | Abra a lista | Vê a falta e o atraso do passo 9 | |

## Parte 3: Administrador (teste)
| # | Tela | Faça | Deve acontecer | OK / PROBLEMA |
|---|---|---|---|---|
| 13 | Apontamentos realizados | Exclua um lançamento de teste de hoje | **Pede o motivo**; sem motivo o botão não libera; com motivo, exclui | |
| 14 | Apontamentos realizados | "REGULARIZAR APONTAMENTOS ANTERIORES" → data **05/11** → lance | Grava uma vez e aparece no período | |
| 15 | **Escala de Produção** | Semana **28/12** (16 pessoas), com as setas ‹ › | A escala aparece completa; o cabeçalho fica fixo ao rolar | |
| 16 | Escala | Semana **21/12** (50 pessoas) | Rola sem travar; a 1ª coluna fica fixa para o lado. Muitos "Sem posto" é o esperado | |
| 17 | Escala | "GERAR PDF" → "Escala planejada (nova versão)" → "Baixar PDF" | O PDF abre ou baixa no tablet | |
| 18 | **Relatórios** | Abra a lista; em **ESC-PLAN-2026-51-0001** toque "Baixar PDF" | Lista legível; o PDF abre | |
| 19 | Relatórios | No mesmo relatório, toque "Verificar" | Mostra "Relatório válido" e "ÍNTEGRO" | |
| 20 | Capacidade semanal | Abra a tela | Calcula sem erro (a correção de hoje) | |

## Como registrar a aprovação
Responda no chat com uma destas frases:
- **"Tablet: tudo OK"**, se os 20 passos deram OK; ou
- **"Tablet: problema nos passos X, Y"**, com as fotos.

Anote também o modelo do tablet e se estava no Wi-Fi da fábrica. Isso basta para registrar a homologação física.

**Não é preciso fazer agora:** a notificação no tablet (parte G do roteiro antigo, item D34). Ela é opcional e fica para depois: não faz parte dos 5 módulos pendentes.
