# Teste no tablet da fábrica — checklist (Fase 9, atualizado na Fase 10 em 11/12/2026)

> **Versão a testar (17/12/2026): rc4 `536a212`**, já na homologação (`homolog/precision-ui`, deployment `dpl_DLAXDZAz5vhzxUXS2BvGjFXv7dgz`, banco DEV com V15/R2/B3/D3 + F1). As telas de chão de fábrica são as mesmas da rc2/rc3 (a rc4 só corrige a Capacidade para perfis não administradores). O roteiro abaixo vale sem mudança.

**Para quem vai testar:** não precisa saber nada técnico. Faça cada passo e marque **OK** ou **PROBLEMA**. Se der problema, tire uma foto da tela e anote o número do passo.

**Importante**
- **Link de teste:** https://sittech-app-git-homolog-precision-ui-sittech.vercel.app
  - Primeiro aparece a tela da Vercel: entre com a conta da Vercel do Mikael (uma vez por aparelho).
  - Depois aparece o login do Sittech: use os e-mails de teste.
- **Usuários e senhas de teste:** só no arquivo `C:\dev\Sittech-Homologacao\ACESSO-HOMOLOGACAO.txt` (entregue à parte; não copie as senhas para outro lugar).
- **Semanas da Escala:**

  | Cenário | Semana |
  |---|---|
  | 16 pessoas | **28/12/2026** |
  | 25 pessoas | **14/12/2026** |
  | 50 pessoas | **21/12/2026** |

  Use as setas ‹ › ao lado da semana.
- No topo de toda tela aparece a faixa **"AMBIENTE DE TESTE · dados fictícios"**. Se ela não aparecer, ou se o endereço for `sittech-app.vercel.app`, **pare**: esse é o sistema real.
- Nada do que você fizer aqui afeta a fábrica. Pode lançar, errar e excluir à vontade.

## Qual usuário usar, e por quê

Cada teste diz na coluna **"Entrar como"** qual usuário usar. Para trocar de usuário: menu da conta (canto superior direito) → "Sair" → entre com o outro e-mail.

| Usuário de teste | Para que serve no teste | Por quê |
|---|---|---|
| **Operador** (`operador1@…`) | Apontamento, parada de máquina, Apontamentos realizados, Faltas e Ausências | É o mesmo acesso do operador da fábrica. É quem usa o tablet no dia a dia |
| **Supervisão** (`supervisao@…`) | Conferir que a supervisora vê o apontamento e as ausências | Tem o acesso padrão de "Supervisão de Produção". **Não** tem Escala nem Relatórios, como na fábrica real |
| **Administrador** (`admin@…`) | Escala de Produção, PDF da Escala, Relatórios, Regularização de apontamentos antigos e receber a notificação (parte G) | No sistema real, **só administradores** têm essas telas. Ninguém mais tem esse acesso hoje, então o teste usa o administrador |

## O que mudou desde a Fase 9 (11/12/2026)
- As escalas das 3 semanas agora estão geradas e completas.
- Cada teste agora diz qual usuário usar. A Escala e os Relatórios passaram para o "Administrador".
- A semana de 16 pessoas passou a ser 28/12. A de 07/12 já estava quase toda no passado.
- O C4 usa as datas liberadas 05/11 e 06/11.
- Há relatórios de teste prontos e válidos para baixar e verificar (parte F).
- Há uma parte nova, **G**, sobre a notificação no tablet. A notificação já foi ligada no ambiente de teste, com chaves só de teste.

## Avisos que podem aparecer e são esperados (não marque como PROBLEMA)
- Na Escala:
  - "PLANO FUTURO / AINDA NÃO LIBERADO PARA PRODUÇÃO";
  - O aviso vermelho "Uma atualização automática da escala não pôde ser processada" **não deve mais aparecer** no ambiente de teste: o registro antigo de 06/11 foi encerrado administrativamente em 11/12/2026, com autorização do Mikael (ver `docs/precision-ui/fase10/EVENTO-0611.md`). Se ele voltar a aparecer, anote e avise; não toque em "Tentar novamente".
- **Não toque** em "Regerar a partir do próximo período" nem em "Tentar novamente". A cópia de teste está em modo manual, como a fábrica.
- Na lista de Relatórios, os relatórios **antigos** (códigos terminados em 0001 a 0005 com "Gerado automaticamente") vieram da cópia **sem** o arquivo PDF, de propósito, porque tinham nomes reais. O "Baixar PDF" deles dá erro, mas o "Verificar" funciona.

Anote antes de começar:
- data: ____
- hora: ____
- tablet (modelo): ________
- quem testou: ________
- Wi-Fi da fábrica: sim ☐ não ☐

## A. Geral (faça primeiro)
| # | Entrar como | Faça | Esperado | OK / PROBLEMA |
|---|---|---|---|---|
| A1 | Operador | Entre no sistema | Abre em poucos segundos, sem erro | |
| A2 | Operador | Deite o tablet (paisagem) e depois coloque em pé (retrato), em cada tela abaixo | Nada fica cortado nem sobreposto | |
| A3 | Operador | Leia os números a um braço de distância, na luz normal da fábrica | Lê sem esforço | |
| A4 | Operador | Toque nos botões com o dedo, sem caneta | Acerta na primeira vez | |
| A5 | Operador | Ao trocar de tela, observe a velocidade | Nenhuma tela demora mais que uns 3 segundos | |

## B. Apontamento
| # | Entrar como | Faça | Esperado | OK / PROBLEMA |
|---|---|---|---|---|
| B1 | Operador | Escolha máquina, produto e etapa | Escolha fácil, botões grandes | |
| B2 | Operador | Toque na quantidade | Abre o **teclado numérico**; o campo continua visível | |
| B3 | Operador | Lance 10 peças boas e confirme | Aparece "Apontamento salvo"; a tela mostra o lançamento | |
| B4 | Operador | Lance com **refugo** (ex.: 8 boas + 2 refugo) | Grava as duas quantidades | |
| B5 | Operador | Lance **sem produção**, com um motivo | Grava com o motivo | |
| B6 | Operador | Toque **duas vezes rápido** no confirmar | Grava **um** lançamento só | |
| B7 | Operador | Toque em "Informar máquina parada", registre uma parada e depois encerre | A máquina aparece "parada agora" e depois volta ao normal | |
| B8 | Operador | Ligue o **modo avião** e tente lançar | Aviso claro de erro; **nunca** "lançado com sucesso" | |
| B9 | Operador | Desligue o modo avião e lance de novo | Grava uma vez só | |

## C. Apontamentos realizados
| # | Entrar como | Faça | Esperado | OK / PROBLEMA |
|---|---|---|---|---|
| C1 | Operador | Abra a lista | Aparecem os lançamentos de B3–B9 (um só do B6) | |
| C2 | Operador | Use os filtros (data, máquina) | A lista muda certo; dá para rolar até o fim | |
| C3 | Operador | Edite um lançamento seu de hoje, se o perfil permitir | Pede confirmação, grava e mostra a mudança | |
| C4 | **Administrador** | Toque em "REGULARIZAR APONTAMENTOS ANTERIORES", escolha a data **05/11 ou 06/11** e lance | Janela fácil de usar; grava uma vez; o período mostra o novo lançamento | |
| C5 | Operador | Abra e feche as janelas (botão fechar e fora da janela) | Abrem e fecham sem travar | |
| C6 | Supervisão | Abra a lista | Vê os mesmos lançamentos do Operador | |

O botão de regularizar não aparece para o Operador nem para a Supervisão. Isso está **certo**: no sistema real, só o administrador regulariza dias anteriores.

## D. Faltas e Ausências
| # | Entrar como | Faça | Esperado | OK / PROBLEMA |
|---|---|---|---|---|
| D1 | Operador | Registre uma falta de teste | Aparece na lista | |
| D2 | Operador | Registre um atraso e encerre | Aparece como encerrado | |
| D3 | Supervisão | Abra a lista | Vê as ausências de D1 e D2 | |

## E. Escala de Produção
| # | Entrar como | Faça | Esperado | OK / PROBLEMA |
|---|---|---|---|---|
| E1 | **Administrador** | Abra a semana de **28/12** (**16 funcionários**) | A escala aparece completa e o cabeçalho fica fixo ao rolar | |
| E2 | **Administrador** | Abra a semana de **14/12** (**25 funcionários**) | Idem; a primeira coluna fica fixa ao rolar para o lado | |
| E3 | **Administrador** | Abra a semana de **21/12** (**50 funcionários**) | Idem; rolagem suave, sem travar | |
| E4 | **Administrador** | Toque em "GERAR PDF" → "Escala planejada (nova versão)" → "Baixar PDF" | O PDF abre ou baixa no tablet | |

Na semana de 50 pessoas, muita gente aparece "Sem posto": é o esperado, porque há mais pessoas do que máquinas.

## F. Relatórios
Relatórios de teste prontos, todos válidos para baixar e verificar:

| Código | O que é | Semana |
|---|---|---|
| `ESC-PLAN-2026-51-0001` | Escala planejada | 14/12 (25 pessoas) |
| `ESC-PLAN-2026-52-0003` | Escala planejada | 21/12 (50 pessoas) |
| `ESC-PLAN-2026-53-0002` | Escala planejada | 28/12 (16 pessoas) |
| `ESC-EXEC-2026-50-0006` | Revezamento executado (PARCIAL) | 07/12 |

| # | Entrar como | Faça | Esperado | OK / PROBLEMA |
|---|---|---|---|---|
| F1 | **Administrador** | Abra Relatórios | Lista legível, linhas compactas | |
| F2 | **Administrador** | Toque em "Baixar PDF" em **um dos códigos acima** (ou no que você gerou no E4) | O PDF abre ou baixa | |
| F3 | **Administrador** | Toque em "Verificar" no mesmo relatório | Mostra "Relatório válido" e "ÍNTEGRO" | |

## G. Notificação no tablet (ligada no ambiente de teste em 11/12/2026)
Precisa de **dois aparelhos**: o tablet, que recebe, e outro aparelho ou computador, que registra a parada. Use o Chrome no Android. No iPhone e no iPad, a notificação só funciona com o site adicionado à Tela de Início.

| # | Entrar como | Faça | Esperado | OK / PROBLEMA |
|---|---|---|---|---|
| G1 | **Administrador** (no **tablet**) | Menu da conta → "Minha conta" → "Ativar notificações" → permita quando o tablet perguntar | O botão passa a dizer "Desativar notificações" | |
| G2 | Operador (no **outro aparelho**) | Apontamento → "Informar máquina parada" (qualquer máquina) | Em poucos segundos o tablet mostra "🔴 Parada de máquina" com o nome da máquina | |
| G3 | Administrador (no tablet) | Toque na notificação | Abre a tela de Paradas. Ela é aberta com o Administrador porque Paradas exige o acesso de histórico, que o Operador não tem | |
| G4 | Operador (no outro aparelho) | Encerre a parada | O tablet mostra "🟢 Máquina liberada" com o tempo parado | |
| G5 | Administrador (no tablet) | "Desativar notificações" | Repita o G2: o tablet **não** recebe mais nada | |

## Resultado
- **Tudo OK:** os 5 módulos (Escala, Apontamento, Apontamentos realizados, Faltas e Ausências, Relatórios) ficam **homologados no tablet**. Se a parte G foi feita, a notificação (D34) também.
- **Algum PROBLEMA:** envie as fotos com o número do passo. A publicação espera a correção.

Esta etapa só é considerada feita com o teste real no tablet; a simulação no computador não conta.
