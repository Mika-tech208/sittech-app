# Fase 9: regras comuns para os agentes (leia antes de tudo)

O usuário, Mikael, é gestor e não desenvolvedor. Escreva todos os documentos em português do Brasil, de forma simples. O pedido completo da Fase 9 vem dele; abaixo está o resumo do que vale para todos.

## Estado em 04/12/2026, 19:40
- **PROD:**
  - app = `origin/main` f10e322, deploy de produção da Vercel com sucesso;
  - Supabase PROD ref `qcmottqryawyrghdepel`;
  - **V15-4 APLICADA em PROD às 19:36 de 04/12**: revogação da coluna de preço; impressão 0 diferenças; preços congelados com hash idêntico.
  - Não aplicados: R2, `sec/v15-ajustes`, grant `escala_wip_modo`, fixes da Previsão e redesign.
- **Candidata:** `release/precision-ui-rc1`, worktree `C:\dev\sittech-app\.worktrees\rc1`. Código dfd682b; docs c44e6da.
- **Documentação:** `C:\dev\sittech-app\.worktrees\precision-ui-fase0\docs\precision-ui\`, branch `chore/precision-ui-fase0`. Leia o que for pertinente à sua frente:
  - `fase8/RELATORIO-FASE-8.md`, `fase8/FRENTE-G-SEGURANCA.md`, `fase8/FRENTE-A-AUDITORIA.md`;
  - `seguranca/PACOTE-AUTORIZACAO-V15-4.md`;
  - `fase7/MATRIZ-PRESERVACAO-FASE7.md`;
  - `HOMOLOGACAO-GLOBAL.md`, que está no worktree rc1, em `docs/precision-ui/fase8/`.

## Proibido (inegociável)
- Alterar motores (Escala, Previsão, Capacidade), fórmulas, critérios de produção, prioridade, alocação, OEE, conceito de produção acabada ou rotas alternativas.
- Remover funcionalidade, campo ou informação.
- Alterar permissões em silêncio.
- Ativar flags.
- Mexer em dados reais.
- Alterar contratos de API.
- **Qualquer escrita em PROD**: banco, Vercel de produção, Auth. PROD só pode ser lido, com `powershell -NoProfile -ExecutionPolicy Bypass -File C:\dev\ferramentas\prod-leitura.ps1 -Arquivo <sql> -SoValores`. Nunca exponha valores pessoais ou financeiros em arquivos versionados; use contagens e hashes.
- Push, merge na main, PR, deploy ou migration em qualquer Supabase remoto. Trabalhe só em branches e commits **locais**.
- Desativar ou enfraquecer testes, ou regravar referências para esconder regressões. Toda referência alterada precisa de justificativa escrita.
- `npm audit fix --force`, atualização geral de dependências, instalar bibliotecas, plugins ou skills.
- Misturar segurança, correção funcional e redesign na mesma branch.
- Expor `.env`, chaves ou tokens em código, documentos, logs ou capturas.
- Usar a skill `sittech-development`: ela é de outro projeto, o CNC Quote Engine.
- Gerar dezenas de capturas. Use evidência suficiente, de preferência em texto.

## Ambiente técnico local (reaproveitar)
- **Worktrees:**
  - crie a sua com `git -C C:\dev\sittech-app worktree add .worktrees/<nome> -b <branch> <base>`;
  - `node_modules`: crie uma junção para `C:\dev\sittech-app\.worktrees\fase7-cadastros\node_modules` (o `package.json` é idêntico à main): `cmd /c mklink /J node_modules C:\dev\sittech-app\.worktrees\fase7-cadastros\node_modules`;
  - **exceção:** uma branch que mude dependências precisa de `node_modules` próprio (`npm ci`).
- **Comandos:**
  - `npx next typegen` antes do `tsc --noEmit`;
  - build: `npx next build --webpack`, porque o Turbopack recusa a junção;
  - vitest: `npx vitest run`. Há 14 falhas preexistentes (`docs/precision-ui/qualidade/divergencia-testes-unitarios.md`);
  - golden: está na suíte (74/74).
- **Banco local:**
  - Postgres 16 no WSL, só por socket: `wsl -e bash -lc "psql -h /tmp -p 55432 -U postgres ..."`;
  - modelos existentes: `sittech_isolado` (cópia de PROD, **nunca alterar**) e `sittech_e2e_integ_modelo` (anonimizado);
  - crie cópias suas com `createdb -T <modelo> <seu_prefixo>_x` e apague no fim.
- **Harness e2e:**
  - `e2e/ambiente/` (gateway.mjs, PostgREST v16.6) e as pastas `e2e-*` dos worktrees das fases;
  - veja como a homologação global subiu o ambiente em `HOMOLOGACAO-GLOBAL.md` §1.
- **Portas e prefixo de banco:** use **só** as do seu bloco (no brief), para não colidir com outros agentes. Encerre os servidores no fim.
- **Testes SQL de segurança:** `supabase/tests/seguranca/` (v15, r2, `esperado-prod`, impressões) no worktree `precision-ui-fase0`.

## Entrega
- Um documento seu em `docs/precision-ui/fase9/` do worktree `precision-ui-fase0` (commit local nessa branch; não altere arquivos de outras frentes). Conteúdo:
  - objetivo;
  - o que foi executado;
  - o que foi corrigido;
  - testes, com números reais;
  - arquivos;
  - commits e branches;
  - riscos;
  - pendências;
  - GO/NO-GO.
- Mensagens de commit terminam com a linha `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- Relatório final curto ao agente principal, com números reais e sem inventar nada. Diga o que não executou.
