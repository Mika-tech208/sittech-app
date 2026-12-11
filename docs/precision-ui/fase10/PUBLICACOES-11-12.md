# PublicaÃ§Ãµes de 11/12/2026 (sexta-feira)

## ConferÃªncia operacional antes
| Hora | Ãšltimo lanÃ§amento | LanÃ§amentos 30 min | SessÃµes ativas | Eventos pendentes |
|---|---|---|---|---|
| 17:05 | 16:55 | 21 | 0 | 0 â†’ aguardou |
| 17:26 | 16:55 | **0** | **0** | **0** â†’ liberado |

## 1. CorreÃ§Ãµes da PrevisÃ£o (app)
- **PR:** [Mika-tech208/sittech-app#37](https://github.com/Mika-tech208/sittech-app/pull/37), branch `fix/previsao-fase9` = main f10e322 + `fix/previsao-analisar-cobertura` a1f82ad + `fix/previsao-historico-semanal` c772a01 + `fix/previsao-p-aninhado` bc0d019.
- **Antes do merge:**
  - diff revisado: motor, `supabase/` e permissÃµes intactos; `disparar.ts` mudou sÃ³ o wrapper do navegador;
  - tsc 0;
  - vitest PrevisÃ£o + hooks 121/121; suÃ­te completa 2.320 ok, com as 14 falhas prÃ©-existentes da main;
  - build `--webpack` 42/42;
  - Preview da branch Ready (chaves do DEV sÃ³ para essa branch).
- **Merge:** 17:27, main **d840cab**.
- **Deploy de produÃ§Ã£o:** `sittech-mz5nrducb` (Ready em ~1 min), com aliases `sittech-app.vercel.app` etc.
- **Ponto de reversÃ£o:** Instant Rollback para o deploy anterior, f10e322 (deployment GitHub 8269687010).
- **Smoke como admin (sÃ³ leitura):**
  - /previsao carrega;
  - "Cobertura da equipe" mostra a mensagem de indisponÃ­vel (produto Ãºnico), sem travar;
  - HistÃ³rico semanal completo, sem zero falso;
  - 0 `<p>` dentro de `<p>`;
  - 0 requisiÃ§Ãµes com status â‰¥ 400;
  - 0 erros no console.
- **`04-turno-validacao.sql` Ã s 17:28:** todos os ALERTA = 0; dia com 131 lanÃ§amentos (mÃ©dia de 5 dias = 130,8).

## 2. Encerramento auditado do evento de 06/11 (banco, Ãºnica mudanÃ§a de banco do dia)
- **AutorizaÃ§Ã£o:** usuÃ¡rio, por escrito, em 11/12 ("DecisÃµes complementares definitivas", item 5).
- **Pacote:** `fase10/evento-0611/` (documento `fase10/EVENTO-0611.md`).
- **PrÃ©-checagem Ã s 17:06:** tudo OK.
  - 1 linha;
  - semana 02/11 encerrada;
  - modo manual true;
  - 0 eventos ligados;
  - Ãºnico aviso vermelho = 37d19647-f947-4cb7-a3f3-513e8a7cc777.
- **Backup:** `C:\dev\backups-prod\antes-evento-0611-20261211-1728\` (`public.dump` 5,4 MB + `migrations-e-cron.dump`), com `retrato-antes.txt` / `retrato-depois.txt`.
- **AplicaÃ§Ã£o Ã s 17:29:** `prod-executar.ps1 -Acao arquivo -Arquivo 22-aplicar.sql` â†’ "OK: 1 evento encerrado (erro -> ignorado), erro original preservado."
- **VerificaÃ§Ã£o:**
  - status=ignorado, tentativas=3;
  - avisos vermelhos restantes 0;
  - contagem por status: ignorado=7, processado=333;
  - md5 do erro original (apÃ³s o marcador) = a0fcf840â€¦ (idÃªntico ao de antes);
  - autor, motivo, data da anÃ¡lise, evento original e estado antes/depois gravados, com acentuaÃ§Ã£o UTF-8 correta (conferida por bytes);
  - retrato de 23 tabelas: **sÃ³ a linha do evento mudou**.
- **Falso negativo corrigido:** o `23-verificar.sql` original dava "FALHA auditoria" porque o `prod-leitura.ps1` reconverte os acentos do arquivo (o literal 'decisÃ£o' chegava com 10 bytes). O dado estava certo. O arquivo foi corrigido para usar sÃ³ ASCII nos literais.
- **Tela:** /escala-producao em PROD sem o aviso vermelho e sem "Tentar novamente".
- **NÃ£o feito (como determinado):**
  - escala nÃ£o regerada;
  - nenhum fechamento, perÃ­odo, apontamento, estoque ou plano alterado;
  - nenhuma regra automÃ¡tica criada.
- **ReversÃ£o:** `prod-executar.ps1 -Acao arquivo -Arquivo 24-reverter.sql`.

## PrÃ³ximo turno
Segunda 14/12: verificaÃ§Ãµes Ã s 09:00, 13:30 e 16:30 (`04-turno-validacao.sql`, volume de lanÃ§amentos e PrevisÃ£o aberta). NÃ£o hÃ¡ agendamento automÃ¡tico; elas sÃ£o feitas na sessÃ£o do Claude Code.
