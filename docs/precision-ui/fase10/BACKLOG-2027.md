# Backlog estratégico e técnico 2027 — Sittech Gestão

Registrado em 11/12/2026, por decisão do Mikael ("registrar, sem implementar").
**Nada desta lista foi iniciado.** Nenhum item abre frente de desenvolvimento neste ciclo (até 18/12).

## 1. Estratégico (regras de negócio — exigem decisão antes de qualquer código)

| # | Item | Por que ficou para 2027 | Origem |
|---|---|---|---|
| E-1 | **Deterioração de margem por produto, com o processo produtivo completo.** Acompanhar a margem do produto ao longo do tempo considerando todas as etapas, não um indicador isolado. | O alerta antigo ("margem deteriorou" nos Desvios) foi retirado na opção A por atribuir margem a quem não a controla. A versão nova precisa de método aprovado. | D4-D5-CALCULOS.md (opção A) |
| E-2 | **Metodologia de contribuição econômica por operação** (custeio por atividade, valor adicionado por etapa ou outro). Só com fundamentação adequada. Reavaliar junto o rateio do "valor de produção não realizada" das paradas. | Até existir método aprovado, a margem fica só por produto. Ver também a regra "sem produtividade individual". | D4-D5-CALCULOS.md §R3.7 |
| E-3 | **Engenharia, qualidade e rastreabilidade** já documentadas: cadastro técnico de máquinas, desenhos, rastreabilidade, funcionalidades de qualidade, integrações comerciais. | Proibido iniciar novos módulos nesta fase. | Prompts da Fase 10 |

## 2. Técnico (sem mudança de regra)

| # | Item | Ganho esperado | Origem |
|---|---|---|---|
| T-1 | **Tela administrativa de consulta da auditoria histórica** (view `auditoria_apontamentos`, hoje só por consulta direta). Somente leitura, só admin. | Auditoria visível sem SQL. | D3-AUDITORIA.md |
| T-2 | **Fonte** em WOFF2 com subconjunto (português) e só os eixos usados (BT-1). | Menos dados por tela. | MATRIZ §5.5 |
| T-3 | **CSS**: juntar as folhas de estilo por tela num pacote único ou por contexto (BT-2). | Menos arquivos por navegação. | MATRIZ §5.5 |
| T-4 | **DOM de Produtos**: montar metas por período e textos de leitor de tela só ao abrir o item (BT-3). | Tela mais leve em tablet. | MATRIZ §5.5 |
| T-5 | **Efeitos de layout** em listas longas; `content-visibility` fora da tela (BT-4). Avaliar `preload: false` da fonte (BT-5). | Menos tempo de layout. | MATRIZ §5.5 |
| T-6 | **Dependências transitivas** com alerta "high" (source-map-js via postcss, undici e zod via openai), quando houver versões compatíveis — sem atualização geral. | Zerar alertas residuais. | Fase 10 (Next) |
| T-7 | **Indicador do modo privado** volta a dizer "Ocultar valores" ao navegar, embora os valores sigam ocultos (sem vazamento). | Coerência visual. | MATRIZ §1.1 |
| T-8 | **EXECUTE da `service_role` em `escala_maquinas_indisponiveis_agora()`**: avaliar junto com as próximas proteções da Escala. | Consistência de permissões. | D6-DESEMPATES.md |
| T-9 | **Atualização controlada para painéis passivos (TV)**: hoje a TV do painel mostra o aviso "O Sittech foi atualizado" no rodapé até alguém recarregá-la (decisão do usuário em 14/12: manter assim, sem recarregamento automático nesta etapa). Avaliar recarregamento controlado só na rota da TV (sem formulário, fora do turno ou entre ciclos de atualização). | TV sempre na versão atual sem intervenção. | PUBLICACOES-14-12.md |
| T-10 | **Testes pesados da Escala num pool próprio do vitest** (ex.: "20 sequências aleatórias"): isolado ~1,45 s, em paralelo 4,5–5,2 s contra limite de 5 s; intermitente também na main. Sem mudar expectativas nem limite. | Suíte completa sem intermitência. | RC3-CONSOLIDACAO.md |
| T-11 | **Apontamento fora do horário de turno** fica em "Carregando os postos programados…" porque não existe período atual (comportamento antigo, igual antes da Fase 10). Mostrar uma mensagem do tipo "Fora do horário de turno" com acesso ao histórico. Sem correção nesta semana (sem impacto operacional relevante: o turno não usa a tela fora do horário). | Tela clara fora do turno. | PUBLICACOES-15-12.md (16/12) |
| T-12 | ✅ **Resolvido em 17/12 (rc4 `34f7161`)**: o teste SQL 01 da D3 escolhia o registro de teste por `current_date - 20`. Agora usa uma data de referência fixa (`d3_data_ref`, padrão 11/12/2026); nenhuma expectativa, regra ou critério mudou. `executar.sh` com a data de 17/12: 197/197 nas duas bases, 5/5, 21/21 ×2. | Teste reproduzível em qualquer data. | RC4-FINAL-17-12.md |
| T-13 | **Previews sem `SUPABASE_SERVICE_ROLE_KEY`**: no Preview das branches com chaves do DEV, rotas de servidor (relatórios, selo de fechamento, WIP) devolvem 500. Decidir se a chave de serviço do DEV entra só nas branches de homologação necessárias (decisão do usuário; segredo). | Homologar rotas de servidor no Preview. | PUBLICACOES-17-12.md |
| T-14 | **Publicar a migration F1 junto com a rc4** (leitura por coluna do `service_role` em 4 tabelas). Corrigida e homologada em 17/12; não é item novo de desenvolvimento, só depende da autorização de publicação. | Capacidade igual para todos os perfis autorizados. | PLANO-PUBLICACAO-RC4.md |
| T-15 | **Ambiente de teste com os privilégios reais do Supabase**: o F1 passou despercebido em 11/12 porque o banco local liberava leitura de todas as tabelas (`grants-locais.sql`). Os testes de rotas de servidor devem rodar sempre com os privilégios de PROD (o teste unitário da F1 já modela a lista real). | Evitar defeitos que só aparecem no Supabase real. | RC4-FINAL-17-12.md |
| T-16 | **Texto da "Leitura da semana" da Capacidade**: num empate local, o resumo diz "travado pela capacidade de Rosquear" e na mesma tela "sobrou capacidade em Rosquear". Igual para admin e rota; motor não alterado. Revisar só o texto, se confirmado com dados reais (pode ser o mesmo nas semanas 23/11: "travado por Embalar" com sobra em Embalar). | Leitura sem contradição aparente. | RC4-FINAL-17-12.md §4 |

## 3. Regras para quando o backlog for aberto
- Cada item vira publicação própria, com a mesma disciplina da Fase 10: teste no DEV, backup, reversão testada, fora do turno.
- Itens estratégicos (E-*) só começam depois de decisão escrita do Mikael sobre o método.
- Nenhum item altera motores, fórmulas, prioridades ou históricos sem aprovação específica.
