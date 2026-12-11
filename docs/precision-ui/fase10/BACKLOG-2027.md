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

## 3. Regras para quando o backlog for aberto
- Cada item vira publicação própria, com a mesma disciplina da Fase 10: teste no DEV, backup, reversão testada, fora do turno.
- Itens estratégicos (E-*) só começam depois de decisão escrita do Mikael sobre o método.
- Nenhum item altera motores, fórmulas, prioridades ou históricos sem aprovação específica.
