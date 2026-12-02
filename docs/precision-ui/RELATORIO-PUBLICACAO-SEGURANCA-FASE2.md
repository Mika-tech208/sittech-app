# Publicação controlada, segurança e Fase 2 — 02/12/2026

## Publicado em produção (versão atual: `ad4e858`)

| Correção | PR | Deploy | Smoke test (sem login, sem gravar) |
|---|---|---|---|
| Custos mensais | [#30](https://github.com/Mika-tech208/sittech-app/pull/30) | `f5ae546` ✅ | Telas 200; código defeituoso removido do bundle |
| Excluir apontamento | [#31](https://github.com/Mika-tech208/sittech-app/pull/31) | `0ef9656` ✅ | Telas 200 |
| Reabrir período | [#32](https://github.com/Mika-tech208/sittech-app/pull/32) | entrou no deploy `ad4e858` ✅ | Texto novo de orientação presente no bundle |
| Registro da etapa 1 (só migration e reversão, sem código) | [#33](https://github.com/Mika-tech208/sittech-app/pull/33) | `ad4e858` ✅ | — |

**Observações:**
- **Merge #32 sem deploy próprio:** a Vercel não criou deploy para o merge do #32. O merge seguinte (#33) disparou o deploy, que levou as duas mudanças.
- **Preview falha em todo PR:** acontece desde o #27 e é preexistente (provavelmente faltam as variáveis no ambiente Preview). Diagnosticar exige acesso ao painel da Vercel.
- **Validação substituta:** o equivalente ao Preview foi feito no ambiente local isolado: build mais testes de tela.

## Cadastro público

- **Situação:** **ABERTO** em produção (`disable_signup: false`), com confirmação de e-mail obrigatória.
- **Como foi lido:** pelo endpoint público `auth/v1/settings`, somente leitura.
- **Contas existentes:** 5, todas com cadastro e confirmadas. Não há sinal de uso indevido.
- **Ação:** desligar exige sua autorização, que está pendente.

## Segurança

| Etapa | Estado |
|---|---|
| 1 | **Aplicada em produção** (~14:40), após backup `antes-etapa1-seguranca-20261202-1434`. Antes disso: PROD idêntico ao testado (903 itens); isolado aplicar+reverter idêntico; aplicação real com a etapa 1 = 36/36 testes. Depois, em PROD: `anon` executa 0 funções, 8 views com RLS, 0 TRUNCATE, 97 políticas inalteradas; verificação pública de PDF e telas OK. Reversão pronta em `supabase/rollbacks/20261202140000_…` |
| 2 e 3 | **Validadas no isolado, não aplicadas.** Bateria de segurança 15/15. Aplicação real com a proposta completa: 36/36 testes, com políticas 97 → 145 |

Ponto a conferir antes da etapa 2: um perfil que tenha **só** `escala_fechamento` seria recusado ao lançar no fechamento. Hoje a conta real com essa permissão também tem a de apontamento.

## V15 (preço de venda)

A alternativa A1 foi validada no isolado, com 17/17 testes:
- o operador perde o acesso ao preço por todas as vias;
- o valor gravado é idêntico ao de hoje (md5);
- a reversão volta ao estado anterior idêntico;
- o lançamento fica cerca de 13% mais rápido.

**Exige mudança de front** antes de publicar: produtos, previsão e Intelligence passam a ler o preço pelas views. Proposta em 2 PRs, depois da etapa 3. Detalhes em `seguranca/v15.md`.

## Arredondamento do Possível

É **erro de ponto flutuante**, não fração legítima:
- o valor exato é 625 e o código mostra 624;
- a causa é que 96/60 não é exato em binário e a soma de 3 períodos acumula o erro.

**Recomendação:** `floor(x + 1e-9)` num helper único. Não muda nenhum golden master e não arredonda frações legítimas para cima. **Aguarda sua autorização.** Detalhes em `qualidade/arredondamento-possivel.md`.

## Aviso "Nome repetido"

Documentado como melhoria futura (`qualidade/melhoria-nome-repetido.md`). Funcionários fica preservado.

## Fase 2 — Visão geral em DEV (branch local `feat/precision-ui-visao-geral`, sem push)

- **Base:** a produção atual, mais 3 commits do design system e 2 da tela.
- **Arquivos alterados:** 8, todos de apresentação da Visão geral. Nenhum motor, hook, regra, banco, permissão ou navegação.
- **Comparação antes × depois** (mesmo banco, período e filtro):
  - OEE, Performance, Disponibilidade e Qualidade, as 6 linhas de produto, as atenções, Agora, Paradas e Recurso pressionado são **idênticos**;
  - os links e filtros também são os mesmos.
- **Diferenças só de apresentação:**
  - tabela semântica;
  - severidade escrita ("▲ CRÍTICO") além da cor — **para sua avaliação**;
  - marca de 100% na régua do OEE;
  - "✓" antes de "Concluído".
- **Testes:** tsc e build aprovados; 188 testes aprovados; nenhum erro de lint novo; 0 erros de página.
- **Imagens:** 12, antes e depois em 1920, 1366 e 768×1024, claro e escuro. Estão em `fase2/imagens/` e no ZIP `C:\dev\Sittech-Fase2-Visao-Geral-antes-depois.zip`.
- **Não visto com dados:** paradas com minutos, ocorrência aberta e recurso pressionado disponível, porque o banco atual não tem esses casos.

## Decisões pendentes

1. Desligar o cadastro público.
2. Aplicar as etapas 2 e 3 (uma por vez).
3. Publicar a V15, depois da etapa 3.
4. Corrigir o arredondamento (`floor(x + 1e-9)`).
5. Avaliar visualmente a Visão geral e autorizar a expansão para outros módulos.

## Cadastro público: desligado (02/12/2026)
Com autorização do usuário, "Allow new users to sign up" foi desligado no painel do Supabase (sittech-prod). Conferido pelo endpoint público: `disable_signup: true`; login por e-mail segue habilitado; demais opções inalteradas. Reversão: religar a mesma opção.
