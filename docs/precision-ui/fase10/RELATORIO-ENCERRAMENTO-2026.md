# Sittech Gestão: relatório executivo de encerramento de 2026

**Programa:** Sittech Precision UI e segurança, da Fase 0 (01/12) à Fase 10 (17/12/2026).

**Fechado em:** 17/12/2026, depois do encerramento das atividades da fábrica.

**Status usado neste relatório:**
- **EM PRODUÇÃO** = publicado e em uso.
- **SÓ NA RC3** = pronto na versão candidata, não publicado.
- **TESTADO** = executado e aprovado (com evidência).
- **PENDENTE DE VALIDAÇÃO** = falta um teste que não pôde ser feito aqui.
- **PENDENTE DE APROVAÇÃO** = depende da sua decisão.

## 1. Resumo para decisão

- **Produção está estável, mais segura e atualizada.** A segurança do banco foi publicada em 7 etapas, a segurança das telas em 3 publicações e o Next.js corrigido saiu em 17/12.
  - Nenhuma fórmula, motor ou regra de negócio mudou em produção.
  - Os preços congelados estão intactos.
  - A trilha de auditoria agora é imutável.
- **A rc3 é a candidata definitiva do redesign:**
  - passou em toda a bateria final;
  - foi mais rápida que a produção na carga das telas;
  - tem **um defeito a decidir (F1):** Capacidade para não administradores. Hoje há 0 contas nesse perfil.
- **GO/NO-GO geral:**
  - **Produção atual: GO.**
  - **Publicar a rc3: NO-GO**, até três condições:
    1. decidir e corrigir o F1;
    2. fazer o teste físico no tablet;
    3. receber a sua autorização final.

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
| D4: receita por peça ponderada pelos preços congelados | **SÓ NA RC3**, TESTADO |
| D5: capacidade em 100 % exato = "no limite" (só na tela) | **SÓ NA RC3**, TESTADO |
| Margem só por produto (opção A) | **SÓ NA RC3**, TESTADO |
| A3: Capacidade igual ao admin (servidor devolve só quantidades) | **SÓ NA RC3**, TESTADO, **com o defeito F1 a decidir** |
| D6: desempate estável por `produto_id` em empate exato | **SÓ NA RC3**, TESTADO |

## 7. Evolução visual e técnica (Precision UI)

- **Visual:**
  - redesign completo dos 28 módulos;
  - navegação global por áreas, tema claro/escuro, tabelas e estados vazios/erro padronizados;
  - modo privado sem vazamento de valores;
  - direção visual **aprovada em definitivo** (11/12).
  - Está **SÓ NA RC3**.
- **Técnica:**
  - testes 2.292 → **2.679** na rc3 (2.678 ok, 1 pulado de propósito);
  - as 14 falhas preexistentes foram corrigidas sem afrouxar expectativas;
  - lint 46 → 35;
  - harness local isolado (Postgres WSL + gateway + Playwright) para e2e sem tocar PROD.
- **Desempenho (rc3 × produção):**
  - carga total −3,4 % (CPU 1×) e −8,3 % (CPU 4×), com o mesmo número de chamadas ao banco;
  - Produtos +15 % e +29 % (backlog T-2 a T-4).
- **Funcionalidades preservadas:**
  - matriz de **187 itens**: 0 falhas finais;
  - 153 + 16 aprovados; o restante depende de tablet, negócio ou segurança, ou é duplicado ou não aplicável;
  - nenhuma funcionalidade removida.

## 8. Testes da candidata (rc3 `ed160b1`, 17/12)

Detalhe em `RC3-FINAL-17-12.md`.

| Verificação | Resultado |
|---|---|
| Testes unitários | 2.678/2.679 (1 pulado de propósito, documentado) |
| Golden / Escala | 31/31 / 1.479/1.479 |
| tsc / lint / build | 0 / 35 (linha de base) / 44 páginas ok |
| Segurança SQL | 197+197, 5, 21+21, 11 (D3 depende da data: T-12) |
| e2e matriz / 28 módulos / permissões | 0 falhas finais / ok exceto F1 / 100 % negado a quem não tem permissão |
| Responsivo e temas / modo privado / PDFs | 72 capturas ok / 0 valores visíveis / 2/2 íntegros e verificáveis |
| Homologação física (tablet) | **PENDENTE DE VALIDAÇÃO** |

## 9. Backups, reversão e preservação

- **Backups PROD:** um antes de cada mudança, em `C:\dev\backups-prod\` (16 pastas).
- **Backups DEV:** `C:\dev\backups-dev\`.
- **Recesso:** `C:\dev\backups-recesso-2026\`, com o bundle de todas as 88 branches (56 só locais) e os arquivos não versionados.
- **Reversão:**
  - app: "Promote" do deployment anterior (ids em `PUBLICACOES-*.md`);
  - banco: `supabase/rollbacks/*` na ordem inversa (cada uma testada em ciclo aplicar/reverter/reaplicar);
  - dados: dump correspondente.
- **Guia de retomada:** `RECESSO-2026-PRESERVACAO.md`.
- **Recomendação:** copiar as três pastas de backup para um disco externo antes do recesso.

## 10. GO/NO-GO por módulo (rc3)

| Situação | Módulos |
|---|---|
| **GO** (visual aprovado, funcional e segurança testados) | Início, Custos mensais, Funcionários (cadastro), Produtos*, Máquinas, Custo por hora, Faturamento mensal, Análise de faturamento, Previsão, Modo TV, Validação da previsão, Dados importados, Usuários, Importar dados, Minha conta, Intelligence, PDF/verificação, Visão geral, Produtividade, Funcionários (produção), Desvios, Paradas (**22**) |
| **NO-GO até decidir o F1** | Capacidade semanal (perfis não admin; o admin funciona) (**1**) |
| **NO-GO até o tablet físico** | Escala, Apontamento, Apontamentos realizados, Faltas e Ausências, Relatórios (**5**) |

\* Produtos: funcional, porém mais lenta (backlog).

**Mudança em relação a 07/12:** os 5 módulos que dependiam da R2 passaram a GO, porque a R2 foi publicada em 15/12.

**GO/NO-GO geral:**
- **Produção atual: GO.**
- **Publicação da rc3: NO-GO** até o F1, o tablet e a sua autorização.

## 11. Backlog estratégico 2027

Completo em `BACKLOG-2027.md`.

1. **Tablet:** teste físico (E15, D34, L08 e os 5 módulos operacionais), com o roteiro `fase9/ROTEIRO-FABRICA.md`.
2. **F1:** permissão de leitura da `service_role` em 4 tabelas (recomendado) e reteste da Capacidade.
3. **Publicação da rc3:** depois de 1 e 2 e da sua autorização. Numa janela fora do turno, com o mesmo protocolo (backup, verificação, reversão).
4. **Técnico:**
   - T-1 tela de consulta da auditoria;
   - T-2 a T-5 desempenho (fonte, CSS, DOM de Produtos);
   - T-6 dependências;
   - T-9 recarga controlada da TV;
   - T-10 testes pesados da Escala;
   - T-11 apontamento fora do turno;
   - T-12 data fixa no teste da D3;
   - T-13 chave de serviço na homologação.
5. **Estratégico (regras de negócio, exigem decisão):** ver §1 do backlog.

## 12. Pendências que dependem de você

| Pendência | Tipo |
|---|---|
| Teste físico no tablet | PENDENTE DE VALIDAÇÃO |
| Decidir a correção do F1 (opção (a) recomendada) | PENDENTE DE APROVAÇÃO |
| Autorizar a publicação da rc3 | PENDENTE DE APROVAÇÃO |
| Confirmar com a fábrica os lançamentos ausentes de 16/12 | PENDENTE DE VALIDAÇÃO |
| T-13 e itens estratégicos do backlog | PENDENTE DE APROVAÇÃO |
| Copiar os backups para fora do PC | ação simples sua |
