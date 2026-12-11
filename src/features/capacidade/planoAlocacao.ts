// A3 (Capacidade protegida): o caminho COMPLETO "dados -> alocação da semana", igual ao que a tela sempre fez,
// num só lugar. A tela do administrador e a rota protegida do servidor chamam ESTA função; não existe um segundo motor.
// Regra preservada: prioridade por lucro/hora (getLucroHora com preço, salários e custos fixos), alocação gulosa de
// calcularAlocacaoSemanal, rotas alternativas => indicador indisponível. Nada aqui muda fórmula ou critério.
import type { FixedCost, Funcionario, Maquina, Periodo, Previsao, Produto } from "@/types/domain";
import type { AlocacaoSemanal } from "@/features/capacidade/types";
import type { ModeloCanonico } from "@/features/produto-canonico/tipos";
import { indicadorOuIndisponivel, type Indisponivel } from "@/features/produto-canonico/indicadores";
import { calcularPeriodosComDuracao, filtrarPeriodosValidos, calcularHorasPorDia, calcularDuracaoMediaPeriodo, calcularHorasPorMaquinaSemana } from "@/lib/calculations/periodos";
import { calcularCustoHoraEOperacoes, calcularMargemProduto } from "@/features/custo-hora/calculations";
import { resolverDiasProdutivos } from "@/features/capacidade/diasEEquipe";
import { selecionarSemana } from "@/features/capacidade/selectors";
import { calcularItensSemanaAgregados, calcularCapacidadeInicialPorMaquina, calcularAlocacaoSemanal } from "@/features/capacidade/calculations";
import { toNumber } from "@/lib/format";

export interface EntradaPlanoAlocacao {
  operacoes: string[];
  periodos: Periodo[];
  diasUteis: string;
  diasUteisSemana: string;
  maquinas: Maquina[];
  funcionarios: Funcionario[];
  fixedCosts: FixedCost[];
  produtos: Produto[];
  previsoes: Previsao[]; // já com a indisponibilidade efetiva (Paradas/bloqueios abertos) aplicada, como na tela
  modelosRotas: ModeloCanonico[];
}

export function calcularAlocacaoDaSemana(e: EntradaPlanoAlocacao, semana: string): AlocacaoSemanal | Indisponivel {
  const periodosComDuracao = calcularPeriodosComDuracao(e.periodos);
  const periodosValidos = filtrarPeriodosValidos(periodosComDuracao);
  const horasPorDiaCalc = calcularHorasPorDia(periodosValidos);
  const duracaoMediaPeriodo = calcularDuracaoMediaPeriodo(periodosValidos, horasPorDiaCalc);
  const { custoHoraPorOperacao, custoHoraEmpresa } = calcularCustoHoraEOperacoes(e.funcionarios, e.fixedCosts, horasPorDiaCalc, e.diasUteis);
  const getLucroHora = (produto: Produto) => calcularMargemProduto(produto, custoHoraPorOperacao, custoHoraEmpresa, periodosComDuracao).lucroHora;
  const rec = selecionarSemana(e.previsoes, semana);
  const dias = resolverDiasProdutivos(rec, toNumber(e.diasUteisSemana));
  const horasPorMaquinaSemana = calcularHorasPorMaquinaSemana(horasPorDiaCalc, dias.length);
  const agregados = calcularItensSemanaAgregados(rec.itens);
  const capIni = calcularCapacidadeInicialPorMaquina(e.maquinas, rec.maquinasIndisponiveis || [], horasPorMaquinaSemana);
  // Produto com rotas alternativas: a alocação daria números errados => indicador indisponível (sentinela), como antes.
  return indicadorOuIndisponivel(rec.itens.map((i) => i.produtoId), e.modelosRotas, () => calcularAlocacaoSemanal(
    agregados, rec.itens, e.produtos, capIni, periodosComDuracao, e.maquinas, e.operacoes, horasPorMaquinaSemana, duracaoMediaPeriodo, getLucroHora
  ));
}
