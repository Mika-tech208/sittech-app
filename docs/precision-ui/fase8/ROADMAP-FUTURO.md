# Roadmap futuro (fora do escopo da Fase 8, nada implementado)

O que o Gestão já tem hoje foi apurado por leitura do código em 04/12 (o mesmo levantamento foi passado à sessão de Marketing para o kit de qualificação técnica).

| # | Evolução | Hoje no Gestão | Base que pode ser aproveitada | Observação |
|---|---|---|---|---|
| 1 | Cadastro completo da empresa | Parcial: `configuracoes_empresa` guarda só calendário (dias úteis) | Ampliar a mesma tabela/tela | Dados fiscais exigem controle de acesso (Financeiro/admin) |
| 2 | Cadastro técnico de máquinas | Parcial: nome, operação, ativo, disponibilidade semanal, paradas, vínculo com roteiro | Tela Máquinas (Precision UI) | Novas colunas opcionais; não tocar no motor da Escala |
| 3 | Gestão de desenhos e revisões | Não existe (produto tem só foto) | Storage já usado pelas fotos de produto (bucket privado) | Exige versionamento e controle de revisão vigente |
| 4 | Inspeção dimensional | Não existe | Apontamento (vínculo por produto/etapa/período) | Definir plano de inspeção por produto |
| 5 | Rastreabilidade de matéria-prima | Não existe | — | Lote e certificado ligados ao apontamento |
| 6 | Não conformidades | Não existe (as ocorrências atuais são paradas de máquina) | Padrão de ocorrência (abrir/encerrar com motivo) | Não confundir com parada; refugo já existe na produtividade |
| 7 | Instrumentos e calibração | Não existe | — | Vencimento de calibração e alerta |
| 8 | Integração com o CNC Quote Engine | Não existe; cotação é do projeto separado | Produto canônico, roteiro e custo/hora | Projetos seguem separados; integração por API/contrato definido |

| 9 | Controle de documentos técnicos (Fase 9) | Não existe | Mesmo armazenamento do item 3 | Pode ser unificado com desenhos e revisões |
| 10 | Relatórios de qualidade (Fase 9) | Não existe (há relatórios de escala com hash e QR) | Padrão de PDF versionado com verificação | Depende dos itens 4 e 6 |
| 11 | Certificados de matéria-prima (Fase 9) | Não existe | — | Parte do item 5 |

**Escopo do Gestão (informado em 07/12 pela sessão de Marketing, como decisão do Mikael, ADR-037 do marketing-intelligence; a confirmar com ele antes de agir):** o Gestão é exclusivo da operação de terceirização da Tramontina Eletrik. A gestão industrial da usinagem CNC ficará com o Sittech CNC Quote. Com isso, o item 8 e parte dos itens 2–7 e 9–11 deixariam de ser do Gestão. Nada foi alterado no software por causa disso.

Registrado na Fase 9 (04/12): **nada disso será implementado agora.** Não serão criados cadastros paralelos sem uma arquitetura definida, nem migrações ou módulos novos. O foco é concluir o sistema existente.

Ordem sugerida, a decidir: 1 → 2 → 6 → 3 → 4 → 7 → 5 → 8. Os itens de 1 a 7 sustentam um sistema de qualidade (ISO 9001), e o 8 depende da maturidade do Quote Engine.
