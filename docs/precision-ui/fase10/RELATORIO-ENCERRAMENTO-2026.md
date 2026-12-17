# Sittech Gestão: relatório executivo de encerramento de 2026

**Programa:** Sittech Precision UI e segurança, da Fase 0 (01/12) à Fase 10 (17/12/2026).

**Fechado em:** 17/12/2026, depois do encerramento das atividades da fábrica. **Atualizado no fim do dia com a rc4 (correção F1).**

**Status usado neste relatório:**
- **EM PRODUÇÃO** = publicado e em uso.
- **SÓ NA RC4** = pronto na versão candidata (rc4), não publicado.
- **TESTADO** = executado e aprovado (com evidência).
- **PENDENTE DE VALIDAÇÃO** = falta um teste que não pôde ser feito aqui.
- **PENDENTE DE APROVAÇÃO** = depende da sua decisão.

## 1. Resumo para decisão

- **Produção está estável, mais segura e atualizada.** A segurança do banco foi publicada em 7 etapas, a segurança das telas em 3 publicações e o Next.js corrigido saiu em 17/12.
  - Nenhuma fórmula, motor ou regra de negócio mudou em produção.
  - Os preços congelados estão intactos.
  - A trilha de auditoria agora é imutável.
- **A rc4 (`536a212`) é a candidata definitiva do redesign:**
  - é a rc3 mais a correção do único defeito encontrado na bateria final (F1, Capacidade para perfis não administradores), sem mudar motor, fórmula ou tela;
  - passou em toda a bateria: 2.682 testes, 0 falhas; matriz de 187 itens sem falha final; permissões 100 %; 0 respostas 500;
  - a correção do F1 foi homologada no Supabase real: o perfil Só Capacidade vê exatamente o plano do administrador, sem nenhum valor financeiro;
  - **não há defeito conhecido aberto.**
- **GO/NO-GO geral:**
  - **Produção atual: GO.**
  - **Publicar a rc4: NO-GO até duas condições** (nenhuma técnica):
    1. o teste físico no tablet;
    2. a sua autorização final, que inclui aplicar a migration F1 no banco de PROD na mesma janela.

### Visão rápida: o que está onde

| Situação | O quê |
|---|---|
| **Em produção** (main `7bbb1f9`) | segurança do banco (etapas 1–3, V15-1, V15-4, B3, R2, D3), segurança das telas (V15, PV1), cadastro público desligado, correções funcionais (#30–#32, #34, #37), aviso de nova versão, mensagem de acesso única, Next 16.4.6, testes e lint |
| **Só na candidata** (rc4 `536a212`) | redesign Precision UI dos 28 módulos; D4, D5, margem opção A, A3, D6; desempenho; modo privado; correção F1 (código) |
| **Pronto para ir com a candidata** | migration F1 (`supabase/pendentes/`), já aplicada só na homologação |
| **Testado automaticamente e homologado no ambiente hospedado** | tudo da rc4 (§8), incluindo a F1 com o perfil Só Capacidade no Supabase real |
| **Pendente de validação física** | tablet: E15, D34, L08; Escala, Apontamento, Apontamentos realizados, Faltas e Ausências, Relatórios. Fábrica: lançamentos ausentes de 16/12 |
| **Depende da sua autorização** | migration F1 em PROD + publicação da rc4 (mesma janela); itens estratégicos do backlog; T-13 |

## 2. Estado inicial (Fase 0, 01/12/2026)

- **Produção:** `a414a62`, Next 16, React 19, Supabase.
- **Base de testes:** 2.292 testes, com 14 falhas preexistentes. 46 erros de lint.
- **Segurança:** **15 vulnerabilidades comprovadas no banco (4 P0, 8 P1, 3 P2).** Qualquer usuário ativo podia, pela API:
  - gravar roteiro, previsão e turnos (P0);
  - apagar apontamentos sem histórico (P0);
  - forjar o autor da auditoria;
  - ler o preço de venda e os custos.
- **Outros problemas:**
  - cadastro público de contas ligado;
  - Next com alerta crítico de segurança;
  - registro de migrations incompleto (79 de ~110).
- **Defeitos ativos:**
  - Custos mensais quebrava;
  - botões de excluir e reabrir apareciam para quem o banco recusava;
  - a Previsão quebrava em "Analisar cobertura";
  - o "Possível" perdia 1 peça por erro de arredondamento.

## 3. Estado final da produção (17/12/2026)

- **App:** main **`7bbb1f9`**, deployment `dpl_C7jgbHEvu94thELTduu63acRmvJ7`, Next **16.4.6**.
- **Banco PROD:** etapas 1–3, V15-1, V15-4, B3, R2 e D3. Todas registradas em `supabase/migrations`, com reversão testada. `pendentes/` vazio.
- **Impressão de segurança:** 1.352 itens, 0 diferenças contra a referência pós-D3.
- **Testes da main:** 2.364/2.364, tsc 0, lint 35 erros (eram 46).
- **Operação:** modo manual, flags desligadas, 5 contas ativas (3 admin, 2 usuários).

### Histórico de publicações (todas depois do turno, uma por vez, com backup e verificação)

| Data | O quê | Tipo |
|---|---|---|
| 02/12 | Custos mensais (#30), Excluir apontamento (#31), Reabrir período (#32) | correção funcional (app) |
| 02/12 | **Cadastro público desligado** (painel Supabase) | segurança |
| 02/12 | **Etapa 1** (privilégios) e **etapas 2+3** (RPCs com checagem e auditoria carimbada; RLS de escrita por módulo): fecham V01–V14 | segurança (banco) |
| 02/12 | Arredondamento do "Possível" (#34) | correção de cálculo aprovada |
| 03/12 | **V15-1** (preço protegido) + app V15 e proteção do Início (#36) | segurança |
| 04/12 | **V15-4** (revogação da coluna de preço) | segurança (banco) |
| 11/12 | Previsão: analisar cobertura, histórico semanal, `<p>` aninhado (#37) | correção funcional |
| 14/12 | Telas V15 + PV1 (#38), **aviso de nova versão** (#39), **grant B3** + registros (#40, #41) | segurança + aviso |
| 15/12 | **R2** (custos só com Financeiro) + registro (#42) | segurança (banco) |
| 16/12 | **D3** (auditoria imutável; motivo obrigatório na exclusão) (#43, #44) | segurança (banco + app) |
| 17/12 | Testes e lint (#45), mensagem "Acesso indisponível…" (#46), **Next 16.4.6** (#47) | técnica + segurança |

## 4. Segurança e vulnerabilidades resolvidas

| Vulnerabilidade | Situação |
|---|---|
| V01–V04 (P0): roteiro, previsão e turnos graváveis por qualquer um; apontamento apagado sem rastro | **EM PRODUÇÃO**, resolvidas (etapas 2–3, D3) |
| V05–V14 (P1/P2): RPCs sem checagem, ocorrências/ausências/apontamento diretos, autor forjável, custo/hora, views, catálogos | **EM PRODUÇÃO**, resolvidas (etapas 1–3, R2) |
| V15: preço de venda legível | **EM PRODUÇÃO**, resolvida (V15-1, V15-4, telas, PV1) |
| Custos visíveis aos operadores pela API | **EM PRODUÇÃO**, resolvida (R2) |
| Escrita direta em apontamentos e trilha alterável | **EM PRODUÇÃO**, resolvida (D3: 42501 para escrita direta; trilha só por gatilho, imutável) |
| Cadastro público de contas | **EM PRODUÇÃO**, desligado |
| Next.js crítico (16.0–16.4.4) e sharp | **EM PRODUÇÃO**, resolvidos (16.4.6) |
| Mensagem de login que revelava a situação da conta | **EM PRODUÇÃO**, mensagem única |

**Riscos residuais:**
- 3 alertas "high" em dependências transitivas (T-6);
- `service_role` em `escala_maquinas_indisponiveis_agora` (T-8);
- chave de serviço ausente nos Previews de branch (T-13);
- a rc4 depende da migration F1 em PROD (leitura por coluna, só para o servidor), a aplicar com a publicação;
- backups só neste PC (§9).

## 5. Proteção financeira, integridade e auditoria

- **Preços congelados:**
  - nunca recalculados a partir dos preços atuais;
  - hash idêntico antes e depois de cada mudança de segurança;
  - 0 alertas nos turnos de validação (04/12 a 17/12).
- **Integridade dos dados:** contagens e retratos idênticos antes e depois de cada publicação. Nenhum registro histórico foi alterado para servir à interface. Nenhum lançamento fictício em PROD.
- **Auditoria:**
  - toda alteração e exclusão de apontamento registra quem, quando, antes/depois, motivo, origem e período;
  - a trilha só é gravada pelo banco e não pode ser alterada nem apagada pela API;
  - a leitura é só para admin (view `auditoria_apontamentos`).
- **Lançamentos ausentes de 16/12** (T2/T3 e 3 do T1): sem evidência de falha do software. O aparelho que lança parou de acessar às 14:20. **PENDENTE:** a fábrica confirmar. Nada foi criado nem corrigido.

## 6. Motores e cálculos

**Motores preservados.** Escala, Previsão, capacidade/alocação, prioridade produtiva, OEE, produção acabada e rotas alternativas: 0 mudanças de lógica fora do que foi aprovado. Isso está provado por 755 hashes (Fase 0), golden 31/31 e Escala 1.479/1.479.

**Mudanças de cálculo autorizadas:**

| Mudança | Situação |
|---|---|
| Arredondamento do "Possível" | **EM PRODUÇÃO** (#34) |
| D4: receita por peça ponderada pelos preços congelados | **SÓ NA RC4**, TESTADO |
| D5: capacidade em 100 % exato = "no limite" (só na tela) | **SÓ NA RC4**, TESTADO |
| Margem só por produto (opção A) | **SÓ NA RC4**, TESTADO |
| A3: Capacidade igual ao admin (servidor devolve só quantidades) | **SÓ NA RC4**, TESTADO e homologado no Supabase real (F1 corrigido; exige a migration F1) |
| D6: desempate estável por `produto_id` em empate exato | **SÓ NA RC4**, TESTADO |

## 7. Evolução visual e técnica (Precision UI)

- **Visual:**
  - redesign completo dos 28 módulos;
  - navegação global por áreas, tema claro/escuro, tabelas e estados vazios/erro padronizados;
  - modo privado sem vazamento de valores;
  - direção visual **aprovada em definitivo** (11/12).
  - Está **SÓ NA RC4**.
- **Técnica:**
  - testes 2.292 → **2.683** na rc4 (2.682 ok, 1 pulado de propósito);
  - as 14 falhas preexistentes foram corrigidas sem afrouxar expectativas;
  - lint 46 → 35;
  - harness local isolado (Postgres WSL + gateway + Playwright) para e2e sem tocar PROD.
- **Desempenho (rc3 × produção; a rc4 não muda tela nem carga):**
  - carga total −3,4 % (CPU 1×) e −8,3 % (CPU 4×), com o mesmo número de chamadas ao banco;
  - Produtos +15 % e +29 % (backlog T-2 a T-4).
- **Funcionalidades preservadas:**
  - matriz de **187 itens**: 0 falhas finais;
  - 153 + 16 aprovados; o restante depende de tablet, negócio ou segurança, ou é duplicado ou não aplicável;
  - nenhuma funcionalidade removida.

## 8. Testes da candidata (rc4 `536a212`, 17/12)

Detalhe em `RC4-FINAL-17-12.md` (rc4) e `RC3-FINAL-17-12.md` (rc3, referência).

| Verificação | Resultado |
|---|---|
| Testes unitários | 2.682/2.683 (1 pulado de propósito, documentado) |
| Golden / Escala / Previsão / Capacidade | 31/31 / 1.479 / 110 / 148 |
| tsc / lint / build | 0 / 35 (linha de base) / 44 páginas ok; Vercel compilou a rc4 |
| Segurança SQL | F1 22/22; D3 197+197, 5, 21+21 (agora independe da data: T-12 resolvido) |
| e2e matriz / 28 módulos / permissões | 0 falhas finais / todos ok / 100 % negado a quem não tem permissão; 0 respostas 500 |
| F1 (local e Supabase hospedado) | resultado idêntico entre admin, Só Capacidade e Financeiro+Capacidade; 0 vazamento; reversão testada |
| Responsivo e temas / modo privado / PDFs (rc3; a rc4 não muda telas) | 72 capturas ok / 0 valores visíveis / 2/2 íntegros e verificáveis |
| Homologação física (tablet) | **PENDENTE DE VALIDAÇÃO** |

## 9. Backups, reversão e preservação

- **Backups PROD:** um antes de cada mudança, em `C:\dev\backups-prod\` (16 pastas).
- **Backups DEV:** `C:\dev\backups-dev\`.
- **Recesso:** `C:\dev\backups-recesso-2026\`, com o bundle final de todas as 90 branches (56 só locais) e das tags rc3/rc4 (recuperação testada) e os arquivos não versionados. Os 41 dumps de PROD/DEV foram conferidos e abrem sem erro.
- **Reversão:**
  - app: "Promote" do deployment anterior (ids em `PUBLICACOES-*.md`);
  - banco: `supabase/rollbacks/*` na ordem inversa (cada uma testada em ciclo aplicar/reverter/reaplicar);
  - dados: dump correspondente.
- **Guia de retomada:** `RECESSO-2026-PRESERVACAO.md`.
- **Recomendação:** copiar para um disco externo ou nuvem privada **criptografada** as pastas da lista em `RECESSO-2026-PRESERVACAO.md` §4.1.

## 10. GO/NO-GO por módulo (rc4)

| Situação | Módulos |
|---|---|
| **GO** (visual aprovado, funcional e segurança testados) | Início, Custos mensais, Funcionários (cadastro), Produtos*, Máquinas, Custo por hora, Faturamento mensal, Análise de faturamento, Previsão, Modo TV, Validação da previsão, Dados importados, Usuários, Importar dados, Minha conta, Intelligence, PDF/verificação, Visão geral, Produtividade, Funcionários (produção), Desvios, Paradas, **Capacidade semanal** (com a migration F1 aplicada junto) (**23**) |
| **NO-GO até o tablet físico** | Escala, Apontamento, Apontamentos realizados, Faltas e Ausências, Relatórios (**5**) |

\* Produtos: funcional, porém mais lenta (backlog).

**Mudanças:** os 5 módulos que dependiam da R2 passaram a GO em 15/12 (R2 publicada); a Capacidade passou a GO em 17/12 (F1 corrigido e homologado).

**GO/NO-GO geral:**
- **Produção atual: GO.**
- **Publicação da rc4: NO-GO** só até o tablet e a sua autorização (nenhum bloqueio técnico aberto).

## 11. Backlog estratégico 2027

Completo em `BACKLOG-2027.md`.

1. **Tablet:** teste físico (E15, D34, L08 e os 5 módulos operacionais), com o roteiro `fase9/ROTEIRO-FABRICA.md`.
2. **Publicação da rc4 com a migration F1:** depois do tablet e da sua autorização, numa janela fora do turno, seguindo `PLANO-PUBLICACAO-RC4.md` (checklist, backup, verificação, reversão).
4. **Técnico:**
   - T-1 tela de consulta da auditoria;
   - T-2 a T-5 desempenho (fonte, CSS, DOM de Produtos);
   - T-6 dependências;
   - T-9 recarga controlada da TV;
   - T-10 testes pesados da Escala;
   - T-11 apontamento fora do turno;
   - T-13 chave de serviço na homologação;
   - T-15 testes sempre com os privilégios reais do Supabase;
   - T-16 texto da "Leitura da semana" da Capacidade.
   (T-12, data fixa no teste da D3, resolvido em 17/12.)
5. **Estratégico (regras de negócio, exigem decisão):** ver §1 do backlog.

## 12. Pendências que dependem de você

| Pendência | Tipo |
|---|---|
| Teste físico no tablet | PENDENTE DE VALIDAÇÃO |
| Autorizar a migration F1 em PROD e a publicação da rc4 (mesma janela) | PENDENTE DE APROVAÇÃO |
| Confirmar com a fábrica os lançamentos ausentes de 16/12 | PENDENTE DE VALIDAÇÃO |
| T-13 e itens estratégicos do backlog | PENDENTE DE APROVAÇÃO |
| Copiar os backups para fora do PC | ação simples sua |
