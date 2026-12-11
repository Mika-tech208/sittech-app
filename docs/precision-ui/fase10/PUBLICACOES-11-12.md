# Publicações de 11/12/2026 (sexta-feira)

## Conferência operacional antes
| Hora | Último lançamento | Lançamentos 30 min | Sessões ativas | Eventos pendentes |
|---|---|---|---|---|
| 17:05 | 16:55 | 21 | 0 | 0 → aguardou |
| 17:26 | 16:55 | **0** | **0** | **0** → liberado |

## 1. Correções da Previsão (app)
- **PR:** [Mika-tech208/sittech-app#37](https://github.com/Mika-tech208/sittech-app/pull/37), branch `fix/previsao-fase9` = main f10e322 + `fix/previsao-analisar-cobertura` a1f82ad + `fix/previsao-historico-semanal` c772a01 + `fix/previsao-p-aninhado` bc0d019.
- **Antes do merge:**
  - diff revisado: motor, `supabase/` e permissões intactos; `disparar.ts` mudou só o wrapper do navegador;
  - tsc 0;
  - vitest Previsão + hooks 121/121; suíte completa 2.320 ok, com as 14 falhas pré-existentes da main;
  - build `--webpack` 42/42;
  - Preview da branch Ready (chaves do DEV só para essa branch).
- **Merge:** 17:27, main **d840cab**.
- **Deploy de produção:** `sittech-mz5nrducb` (Ready em ~1 min), com aliases `sittech-app.vercel.app` etc.
- **Ponto de reversão:** Instant Rollback para o deploy anterior, f10e322 (deployment GitHub 8269687010).
- **Smoke como admin (só leitura):**
  - /previsao carrega;
  - "Cobertura da equipe" mostra a mensagem de indisponível (produto único), sem travar;
  - Histórico semanal completo, sem zero falso;
  - 0 `<p>` dentro de `<p>`;
  - 0 requisições com status ≥ 400;
  - 0 erros no console.
- **`04-turno-validacao.sql` às 17:28:** todos os ALERTA = 0; dia com 131 lançamentos (média de 5 dias = 130,8).

## 2. Encerramento auditado do evento de 06/11 (banco, única mudança de banco do dia)
- **Autorização:** usuário, por escrito, em 11/12 ("Decisões complementares definitivas", item 5).
- **Pacote:** `fase10/evento-0611/` (documento `fase10/EVENTO-0611.md`).
- **Pré-checagem às 17:06:** tudo OK.
  - 1 linha;
  - semana 02/11 encerrada;
  - modo manual true;
  - 0 eventos ligados;
  - único aviso vermelho = 37d19647-f947-4cb7-a3f3-513e8a7cc777.
- **Backup:** `C:\dev\backups-prod\antes-evento-0611-20261211-1728\` (`public.dump` 5,4 MB + `migrations-e-cron.dump`), com `retrato-antes.txt` / `retrato-depois.txt`.
- **Aplicação às 17:29:** `prod-executar.ps1 -Acao arquivo -Arquivo 22-aplicar.sql` → "OK: 1 evento encerrado (erro -> ignorado), erro original preservado."
- **Verificação:**
  - status=ignorado, tentativas=3;
  - avisos vermelhos restantes 0;
  - contagem por status: ignorado=7, processado=333;
  - md5 do erro original (após o marcador) = a0fcf840… (idêntico ao de antes);
  - autor, motivo, data da análise, evento original e estado antes/depois gravados, com acentuação UTF-8 correta (conferida por bytes);
  - retrato de 23 tabelas: **só a linha do evento mudou**.
- **Falso negativo corrigido:** o `23-verificar.sql` original dava "FALHA auditoria" porque o `prod-leitura.ps1` reconverte os acentos do arquivo (o literal 'decisão' chegava com 10 bytes). O dado estava certo. O arquivo foi corrigido para usar só ASCII nos literais.
- **Tela:** /escala-producao em PROD sem o aviso vermelho e sem "Tentar novamente".
- **Não feito (como determinado):**
  - escala não regerada;
  - nenhum fechamento, período, apontamento, estoque ou plano alterado;
  - nenhuma regra automática criada.
- **Reversão:** `prod-executar.ps1 -Acao arquivo -Arquivo 24-reverter.sql`.

## Próximo turno
Segunda 14/12: verificações às 09:00, 13:30 e 16:30 (`04-turno-validacao.sql`, volume de lançamentos e Previsão aberta). Não há agendamento automático; elas são feitas na sessão do Claude Code.
