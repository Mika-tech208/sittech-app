// Formato dos dados conforme documentado no briefing de migração
// (Parte 2 — Formato exato dos dados atuais). Não inventar propriedades
// além das já existentes no sistema em produção.

export type Prioridade = "alta" | "media" | "baixa";

export interface FixedCost {
  id: string;
  descricao: string;
  categoria: string;
  valor: number;
  ativo: boolean;
}

export interface VariableEntry {
  id: string;
  mes: string; // "AAAA-MM"
  descricao: string;
  categoria: string;
  valor: number;
}

export interface FuncionarioCusto {
  id: string;
  descricao: string;
  valor: number;
}

export interface Funcionario {
  id: string;
  nome: string;
  criadoEm?: string; // created_at do cadastro (diferencia dois funcionários de mesmo nome)
  operacao: string;
  salarioBase: number;
  ativo: boolean; // ATIVO / INATIVO (um único conceito: inativo = fora das operações futuras, histórico preservado)
  desligadoEm?: string | null; // instante efetivo do desligamento (ISO)
  custos: FuncionarioCusto[];
}

export interface Periodo {
  id: string; // "m1".."t3"
  nome: string;
  inicio: string; // "07:12"
  fim: string;
}

export interface PeriodoComDuracao extends Periodo {
  duracaoHoras: number;
}

export interface Receita {
  id: string;
  data: string;
  descricao: string;
  valor: number;
}

export interface Faturamento {
  mes: string;
  receitas: Receita[];
  numFuncionarios: string | number;
  custoFuncionariosTotal: string | number;
  custoFixoTotal: string | number;
}

export interface RoteiroEtapaMetas {
  m1: number;
  m2: number;
  m3: number;
  t1: number;
  t2: number;
  t3: number;
}

export interface RoteiroEtapa {
  id: string;
  operacao: string;
  metas: RoteiroEtapaMetas;
  maquinasIds: string[]; // referência a Maquina.id
}

export interface Produto {
  id: string;
  nome: string;
  referencia: string;
  valorUnitario: number;
  precoOculto?: true; // V15: quem não pode ver preço recebe valorUnitario 0 e esta marca (nunca gravar esse 0)
  ativo: boolean;
  prioridade: Prioridade; // ainda não usado em cálculo
  roteiro: RoteiroEtapa[];
}

export interface Maquina {
  id: string;
  nome: string;
  operacao: string;
  ativo: boolean;
}

export interface PrevisaoItem {
  id: string;
  produtoId: string;
  produtoNome: string; // cópia no momento do lançamento, não referência viva
  valorUnitario: number; // cópia no momento do lançamento
  precoOculto?: true; // V15: idem Produto.precoOculto
  quantidade: number;
  // Presente em `previsoes[].itens`. Ausente em `previsoes[].itensRealizados`
  // na prática (apesar do briefing dizer "mesmo formato de itens") — o
  // código de submitRealItem nunca preencheu esse campo. Documentado aqui
  // como opcional para refletir o dado real, não o que estava especificado.
  maquinasPorEtapa?: { [etapaId: string]: string[] };
  // Só em itens realizados: carimbo decidido pelo servidor no momento da
  // gravação (ver upsert_previsao_semana). null/ausente = lançado antes do
  // controle — nunca inferir a data de created_at, que é reescrito a cada save.
  registradoEm?: string | null;
  registradoPorNome?: string | null;
  // CARGA ADICIONAL (só em itens previstos): produção de produto acabado ACIMA do previsto, para
  // ocupar capacidade ociosa da equipe. Camada SEPARADA: `quantidade` (o previsto) nunca é alterado
  // por ela e todos os indicadores existentes (atingimento, faturamento previsto, capacidade…)
  // continuam usando só `quantidade`. Total programado = quantidade + quantidadeAdicional.
  quantidadeAdicional?: number;
  adicionalAtualizadoEm?: string | null;
  // Adicional POR ETAPA (etapaId -> peças): acabado = última etapa; o restante é estoque intermediário aguardando a
  // etapa seguinte. Só é usado quando o modo WIP está ativo; ausente = o adicional do item vale para todas as etapas.
  adicionalPorEtapa?: { [etapaId: string]: number };
  // PRODUTO ENCERRADO NA SEMANA (previsao_encerramentos): o banco mantém `quantidade` = 0 e adicional = 0 (o motor nunca programa); aqui vem a META ORIGINAL e o carimbo,
  // para a tela mostrar o que havia sido previsto sem tratar o saldo cancelado como falta. Ver features/previsao/encerramento.ts.
  encerrado?: { quantidadeOriginal: number; adicionalOriginal: number; encerradoEm: string; motivo: string | null };
}

export interface MembroEquipeSemana {
  funcionarioId: string;
  produtivo: boolean;
  // Snapshot da operação do funcionário NESTA semana (copiada do cadastro
  // quando entrou na semana; mudar o cadastro depois não altera semanas
  // antigas). null = semana gravada sem snapshot de operação.
  operacaoId: string | null;
}

export interface Previsao {
  semanaInicio: string; // "AAAA-MM-DD", sempre segunda-feira
  itens: PrevisaoItem[];
  itensRealizados: PrevisaoItem[];
  maquinasIndisponiveis?: string[]; // EFETIVAS: marcadas na semana + com Parada/bloqueio aberto (semanas já encerradas: só as marcadas)
  maquinasIndisponiveisManuais?: string[]; // só as marcadas na Previsão (o que o marcador manual da Capacidade regrava); ausente = iguais às efetivas
  // Datas ISO dos dias produtivos DESTA semana. undefined = semana sem
  // snapshot (ainda não gravada) — aí vale o padrão da empresa.
  diasProdutivos?: string[];
  // Elenco da semana com quem foi considerado produtivo. undefined/vazio =
  // sem snapshot — aí vale "todos os ativos elegíveis".
  equipeSemana?: MembroEquipeSemana[];
}

