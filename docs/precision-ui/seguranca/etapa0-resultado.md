# Segurança — etapa 0 em PROD, somente leitura (02/12/2026)

## Como foi feito

- **Ferramenta:** `C:\dev\ferramentas\prod-leitura.ps1`, cuja sessão começa com `set session characteristics as transaction read only`. O filtro da ferramenta recusa comandos que tentem mudar esse modo.
- **Consulta:** só `SELECT` em catálogos do Postgres (`pg_policies`, `has_table_privilege`, `has_function_privilege`, `pg_class`), mais contagens agregadas de contas.
- **Não houve** gravação, teste de exploração, exportação de dados de negócio nem alteração de configuração.
- **Mesma consulta nos dois lados:** rodou idêntica em PROD e na cópia isolada (903 itens cada).

Evidências fora do git, com SHA-256, em `C:\dev\sittech-evidencias\seguranca-etapa0-20261202\`.

## Resultado

| Verificação | PROD × cópia isolada |
|---|---|
| Políticas RLS (nome, comando, papéis, conteúdo) | **idênticas** |
| Privilégios S/I/U/D/T de `anon`, `authenticated` e `service_role` em 94 tabelas/views | **idênticos** (inclui TRUNCATE para `anon`) |
| EXECUTE de `anon`/`authenticated` em todas as funções (e se é DEFINER) | **idênticos** (34 funções executáveis por `anon`) |
| Views sem `security_invoker` | **idênticas**: as 9 views |
| RLS ligada/forçada por tabela | **idêntica** |
| Contas inativas ainda com acesso no Auth | **0**: não há usuários inativos |
| Contas de login sem cadastro em `usuarios` | **0** (5 contas no total) |
| Cadastro público aberto no Auth | **não verificável por SQL** (fica na configuração do Supabase; ver abaixo) |

**Conclusão:** as 15 vulnerabilidades e os 2 riscos de privilégio de `anon` provados na cópia estão **presentes em PROD**, com a mesma configuração.

Hoje a exposição real se limita às 2 contas operacionais, porque não há contas inativas nem sem cadastro. Se o cadastro público estiver aberto, qualquer pessoa poderia criar uma conta e, com ela, consultar o custo/hora (V12).

**Verificação que depende de você (uma ação simples):** no painel do Supabase de produção, em *Authentication → Sign In / Providers*, conferir se **"Allow new users to sign up"** está desligado.

## Ordem recomendada das etapas 1, 2 e 3

| Etapa | O que muda | Depende de | Risco | Testes necessários antes | Reversão |
|---|---|---|---|---|---|
| **1** | Views com `security_invoker`; `anon` perde TRUNCATE e EXECUTE | Etapa 0 ✅ | Muito baixo: o navegador não usa nada disso sem login | `supabase/tests/seguranca` + Playwright local; no Preview: TV, verificação pública de PDF, painel | `proposta-reversao.sql`, trechos 5–7 (testado) |
| **2** | Auditoria carimbada pelo servidor; checagem nas 4 RPCs (editar, abrir ocorrência, custo/hora, valor atribuído) | 1 | Baixo: mensagens `AUTZ_*` novas | Lançar, editar, abrir/encerrar ocorrência com conta operacional; login gera auditoria com o nome do cadastro | trechos 0, 3 e 4 |
| **3** | RLS de escrita por módulo em 20 tabelas; autor nos históricos | 2 + correções de interface (botões) **publicadas** | Médio: pode recusar alguma gravação legítima esquecida | Roteiro completo (10 telas que gravam direto) com admin e conta operacional no Preview; aplicar fora do turno; observar 48 h | trechos 1 e 2 (recria as políticas originais literalmente) |

**Pré-requisito comum:** confirmar antes que o cadastro público está desligado. Se estiver aberto, desligá-lo é a primeira ação, porque tem custo zero e reduz a superfície de ataque imediatamente.
